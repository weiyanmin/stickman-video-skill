// "Keep digging" - a Simply-Animated style mindset short. One continuous earth cross-section (world px);
// every scene films a different depth with a camera that follows the digger.
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  Canvas, Camera, StickFigure, Title, Flat, GroundLayers, Chest, Glow, Sparkles, Burst, Confetti, Dust, Vignette, Flash, Ring, Sfx, Sweat, Arrow,
  idle, dig, digPhase, shovelTip, holdShovel, leanOnShovel, giveUp, celebrate, lagged, mix, track, blend, add, pose, solve, POSES,
  tween, keys, ease, progress, clamp, springAt, drift, shakeAt, addShake, at, C, SHOVEL,
  type Pose,
} from "../../stick";
import type { SceneProps } from "../../stick";

// ---------- world layout (canvas px) ----------
const SURF = 700; // ground surface
const S = 400; // figure height
const SHAFT_X = 540, SHAFT_W = 400;
const FX = 470; // digger's ground point x
const FLOOR = 2050; // depth where he gives up
const CHEST = { x: 560, w: 250, top: 2088 }; // buried just under that floor
const chestBottom = CHEST.top + CHEST.w * 0.8;
const SCREEN_FEET = 1220; // where the feet sit on screen (captions are below)

const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { f, t: f / fps, fps };
};
/** Camera y so a point at world y appears at screen y `screen` for this zoom. */
const camY = (worldY: number, zoom: number, screen = SCREEN_FEET) => worldY - (screen - 960) / zoom;

/** Times (s) of a repeating event inside a cycle: clip started at t0, period P, event at phase ph. */
const events = (t0: number, P: number, ph: number, until: number) => {
  const out: number[] = [];
  for (let k = 0; t0 + (k + ph) * P < until; k++) out.push(t0 + (k + ph) * P);
  return out;
};

const World: React.FC<{ bottom: number; frame: number; glow?: number; chestOpen?: number; chestY?: number; showChest?: boolean }> = ({ bottom, frame, glow = 0.15, chestOpen = 0, chestY, showChest = true }) => {
  const pulse = 0.75 + 0.25 * Math.sin(frame / 14);
  const cb = chestY ?? chestBottom;
  return (
    <g>
      <Flat color={C.black} />
      <GroundLayers top={SURF} shaft={bottom > SURF + 2 ? { x: SHAFT_X, w: SHAFT_W, bottom } : undefined} seed={6} />
      {showChest ? <Glow x={CHEST.x} y={cb - CHEST.w * 0.4} r={CHEST.w * 1.6} opacity={glow * pulse} id="chestglow" /> : null}
      {showChest ? <Chest x={CHEST.x} y={cb} w={CHEST.w} open={chestOpen} glow={chestOpen} frame={frame} /> : null}
    </g>
  );
};

/** Draws the digger with dirt particles + impact sounds for a dig clip that started at t0 (s). */
const Digger: React.FC<{ p: Pose; feetY: number; t0: number; P: number; until: number; frame: number; fps: number; vol?: number; seed?: number }> = ({ p, feetY, t0, P, until, frame, fps, vol = 0.45, seed = 1 }) => {
  const releases = events(t0, P, 0.69, until);
  const impacts = events(t0, P, 0.24, until);
  return (
    <g>
      <StickFigure pose={p} x={FX} y={feetY} size={S} prop="shovel" load={(() => { const u = digPhase(frame / fps - t0, P); return frame / fps > t0 && u > 0.36 && u < 0.69 ? 1 : 0; })()} seed={seed} />
      {releases.map((rt, k) => {
        const tip = shovelTip(dig(rt - t0, { period: P }));
        return <Burst key={k} frame={frame} start={Math.round(rt * fps)} x={FX + tip.x * S} y={feetY - tip.y * S} angle={-72} spread={36} speed={1250} count={12} size={11} seed={k + seed * 10} />;
      })}
      {impacts.map((it, k) => {
        const tip = shovelTip(dig(it - t0, { period: P }));
        return (
          <g key={`i${k}`}>
            <Burst frame={frame} start={Math.round(it * fps)} x={FX + tip.x * S} y={feetY} angle={-90} spread={120} speed={380} count={7} size={7} gravity={1800} life={0.5} seed={k + 50} />
            <Sfx at={Math.round(it * fps)} sound="dig" volume={vol} />
          </g>
        );
      })}
    </g>
  );
};

// 1 ------------------------------------------------------------------------------------------------
export const Hook: React.FC<SceneProps> = ({ durationInFrames }) => {
  const { f, t } = useT();
  const z = 1.35;
  // hold on the man, then a slow pan down through the earth to the treasure he can't see
  const cy = keys(f, [[0, camY(SURF, z)], [22, camY(SURF, z)], [durationInFrames, camY(chestBottom, 0.9, 1100), ease.inOutSine]]);
  const zoom = keys(f, [[0, z], [22, z], [durationInFrames, 0.9, ease.inOutSine]]);
  const p = lagged((tt) => add(holdShovel(tt), { head: 16, look: 0.4 }), t);
  return (
    <Canvas bg={C.black}>
      <Camera y={cy} zoom={zoom} shake={drift(f, 4)}>
        <World bottom={SURF} frame={f} glow={tween(f, 30, durationInFrames, 0.15, 0.7)} />
        <StickFigure pose={p} x={FX} y={SURF} size={S} prop="shovel" shadow={false} />
        <Sparkles frame={f} x={CHEST.x} y={chestBottom - 120} radius={180} count={8} opacity={progress(f, 40, 80)} />
      </Camera>
      <Vignette strength={0.5} />
    </Canvas>
  );
};

// 2 ------------------------------------------------------------------------------------------------
export const StartDigging: React.FC<SceneProps> = ({ durationInFrames }) => {
  const { f, t, fps } = useT();
  const T = durationInFrames / fps;
  const t0 = 0.35, P = 1.9;
  const impacts = events(t0, P, 0.24, T + 1);
  const n = impacts.filter((x) => x <= t).length;
  const last = impacts[n - 1] ?? 0;
  // the hole deepens a bit with every bite of the shovel (eased, not linear)
  const bottom = SURF + 34 * Math.max(0, n - 1) + 34 * (n > 0 ? ease.outCubic(progress(t, last, last + 0.5)) : 0);
  const clip = (tt: number) => mix((x) => holdShovel(x), (x) => dig(x - t0, { period: P }), tt, t0 - 0.3, 0.35);
  const p = lagged(clip, t);
  const z = 1.4;
  const shake = addShake(...impacts.map((it) => shakeAt(f, Math.round(it * fps), 5, 9)), drift(f, 4));
  return (
    <Canvas bg={C.black}>
      <Camera y={camY(SURF + 60, z)} zoom={z} shake={shake}>
        <World bottom={bottom} frame={f} showChest={false} />
        <Digger p={p} feetY={bottom} t0={t0} P={P} until={T} frame={f} fps={fps} />
      </Camera>
      <Vignette strength={0.45} />
    </Canvas>
  );
};

// 3 ------------------------------------------------------------------------------------------------
export const TimeLapse: React.FC<SceneProps> = ({ durationInFrames, words }) => {
  const { f, t, fps } = useT();
  const T = durationInFrames / fps;
  const P = 1.05; // faster cycles = time passing
  const b0 = SURF + 120, b1 = 1760;
  const bottom = b0 + (b1 - b0) * ease.inOutSine(progress(t, 0, T));
  const rockT = at(words, "rocks", T * 0.8);
  const hitRock = events(0, P, 0.24, T).find((x) => x >= rockT - 0.3) ?? rockT;
  const p = lagged((tt) => dig(tt, { period: P }), t);
  const z = 1.2;
  const day = Math.round(2 + 47 * ease.inQuad(progress(t, 0.2, T - 0.3)));
  const hitF = Math.round(hitRock * fps);
  const tip = shovelTip(dig(hitRock, { period: P }));
  return (
    <Canvas bg={C.black}>
      <Camera y={camY(bottom, z)} zoom={z} shake={addShake(shakeAt(f, hitF, 16, 14), drift(f, 3))}>
        <World bottom={bottom} frame={f} showChest={false} />
        <Digger p={p} feetY={bottom} t0={0} P={P} until={T} frame={f} fps={fps} vol={0.25} seed={3} />
        <Burst frame={f} start={hitF} x={FX + tip.x * S} y={bottom - 4} shape="spark" colors={["#fff6c0", "#ffffff"]} count={9} speed={700} spread={140} gravity={1200} life={0.45} seed={8} />
      </Camera>
      <Sfx at={hitF} sound="thud" volume={0.5} />
      <Sfx at={hitF} sound="tick" volume={0.35} />
      <Title text={`DAY ${day}`} frame={f} at={4} x={540} y={330} size={84} color="#ffffff" />
      <Vignette strength={0.45} />
    </Canvas>
  );
};

// 4 ------------------------------------------------------------------------------------------------
export const Tired: React.FC<SceneProps> = ({ durationInFrames }) => {
  const { f, t, fps } = useT();
  const T = durationInFrames / fps;
  const t0 = 1.7, P = 2.6;
  const bottom = 1850 + 70 * ease.inOutSine(progress(t, t0, T));
  const clip = (tt: number) => mix((x) => leanOnShovel(x), (x) => dig(x - t0, { period: P, tired: 1 }), tt, t0 - 0.5, 0.5);
  const p = lagged(clip, t);
  const zoom = tween(f, 0, durationInFrames, 1.3, 1.5, ease.inOutSine);
  const head = solve(p).headC;
  return (
    <Canvas bg={C.black}>
      <Camera y={camY(1880, zoom)} zoom={zoom} shake={drift(f, 4)}>
        <World bottom={bottom} frame={f} showChest={false} />
        <Digger p={p} feetY={bottom} t0={t0} P={P} until={T} frame={f} fps={fps} vol={0.3} seed={5} />
        <Sweat frame={f} x={FX + head.x * S} y={bottom - head.y * S} every={34} />
      </Camera>
      <Vignette strength={0.6} />
    </Canvas>
  );
};

// 5 ------------------------------------------------------------------------------------------------
/** Sitting pose with the shovel left planted in the ground in front of him. */
const sitWithShovel = (tt: number): Pose => ({ ...giveUp(tt), propX: 0.3, propY: SHOVEL.length - 0.02, propA: 8, propW: 1 });

export const GiveUp: React.FC<SceneProps> = ({ durationInFrames }) => {
  const { f, t } = useT();
  // stand (leaning on the shovel) -> lower down through a crouch -> sit, head drops last (overlap)
  const clip = (tt: number): Pose => {
    if (tt < 0.5) return leanOnShovel(tt);
    const crouchMid = pose({ ...POSES.crouch, plant: 0, hipY: 0.24, hipX: -0.12, torso: 34, head: 30, fFootX: 0.02, fFootY: 0, fFootW: 1, bFootX: -0.05, bFootY: 0, bFootW: 1, propX: 0.28, propY: SHOVEL.length - 0.02, propA: 7, propW: 1, fSh: 20, bSh: 10 });
    if (tt >= 2.0) return sitWithShovel(tt);
    return track(tt, [
      { t: 0.5, pose: leanOnShovel(0.5) },
      { t: 1.25, pose: crouchMid, ease: ease.inOutSine },
      { t: 2.0, pose: sitWithShovel(2.0), ease: ease.outCubic },
    ]);
  };
  const p = lagged(clip, t, { head: 0.22, torso: 0.04, fEl: 0.1, bEl: 0.12 });
  const zoom = tween(f, 0, durationInFrames, 1.4, 1.65, ease.inOutSine);
  return (
    <Canvas bg={C.black}>
      <Camera y={camY(FLOOR, zoom, 1180)} x={tween(f, 0, durationInFrames, 540, 500)} zoom={zoom} shake={drift(f, 3)}>
        <World bottom={FLOOR} frame={f} showChest={false} />
        <StickFigure pose={p} x={FX} y={FLOOR} size={S} prop="shovel" />
        <Dust frame={f} count={14} area={[300, FLOOR - 600, 500, 600]} />
      </Camera>
      <Vignette strength={0.75} />
    </Canvas>
  );
};

// 6 ------------------------------------------------------------------------------------------------
export const Reveal: React.FC<SceneProps> = ({ durationInFrames, words }) => {
  const { f, t } = useT();
  const zoom = tween(f, 0, 70, 1.6, 1.12, ease.inOutCubic);
  const cy = tween(f, 0, 70, camY(FLOOR, 1.6, 1180), camY(chestBottom, 1.12, 1250), ease.inOutCubic);
  const glow = tween(f, 10, 60, 0.15, 0.95);
  const oneF = Math.round(at(words, "one", 1.8) * 30);
  const arrowP = ease.outCubic(progress(f, oneF - 6, oneF + 10));
  return (
    <Canvas bg={C.black}>
      <Camera y={cy} zoom={zoom} shake={drift(f, 3)}>
        <World bottom={FLOOR} frame={f} glow={glow} />
        <StickFigure pose={lagged((tt) => sitWithShovel(tt + 3), t)} x={FX} y={FLOOR} size={S} prop="shovel" />
        <Sparkles frame={f} x={CHEST.x} y={CHEST.top + 80} radius={170} count={10} opacity={progress(f, 20, 50)} />
        <Arrow x1={760} y1={FLOOR - 170} x2={660} y2={CHEST.top + 10} color={C.gold} width={12} progress={arrowP} />
        <Ring frame={f} start={oneF} x={CHEST.x} y={CHEST.top + 90} r={260} color={C.goldLight} len={22} />
      </Camera>
      <Vignette strength={0.5} />
      <Sfx at={oneF} sound="chime" volume={0.35} />
    </Canvas>
  );
};

// 7 ------------------------------------------------------------------------------------------------
export const OneMoreSwing: React.FC<SceneProps> = ({ durationInFrames, words }) => {
  const { f, t, fps } = useT();
  const T = durationInFrames / fps;
  const P = 2.0;
  const impactT = Math.min(T - 0.5, Math.max(2.9, at(words, "time", 3.2) + 0.08));
  const digT0 = impactT - 0.24 * P;
  const standT = 0.35;
  const breathT = 1.55;
  const hold = (tt: number) => holdShovel(tt, { gripX: 0.3, gripY: SHOVEL.length - 0.02, angle: 8 });
  const breath = (tt: number) => add(hold(tt), { torso: -4, head: -10, squash: 0.025 }, Math.sin(Math.PI * clamp((tt - breathT) / 0.9)));
  const clip = (tt: number): Pose => {
    if (tt < standT) return sitWithShovel(tt + 6);
    if (tt < breathT) {
      const mid = pose({ plant: 0, hipY: 0.22, hipX: -0.09, torso: 40, head: 18, fFootX: 0.02, fFootY: 0, fFootW: 1, bFootX: -0.04, bFootY: 0, bFootW: 1, propX: 0.3, propY: SHOVEL.length - 0.02, propA: 8, propW: 1, fHandX: 0.3, fHandY: SHOVEL.length - 0.03, fHandW: 1, bSh: 20, bEl: 30 });
      return track(tt, [
        { t: standT, pose: sitWithShovel(standT + 6) },
        { t: 0.95, pose: mid, ease: ease.inOutSine },
        { t: breathT, pose: hold(breathT), ease: ease.outBack },
      ]);
    }
    if (tt < digT0 - 0.35) return breath(tt);
    const swing = (x: number) => dig(Math.min(x, impactT + 0.12) - digT0, { period: P }); // blade stays in the ground
    if (tt < impactT) return mix(breath, swing, tt, digT0 - 0.35, 0.35);
    // after the hit: tiny recoil, then he leans back and looks down in surprise (springy, settles)
    const k = springAt(tt * fps, impactT * fps + 6, fps, 90, 11);
    return add(swing(tt), { torso: -10, head: 30, look: 0.6, squash: 0.02 }, k);
  };
  const p = lagged(clip, t);
  const hitF = Math.round(impactT * fps);
  const after = f >= hitF;
  const tip = shovelTip(dig(impactT - digT0, { period: P }));
  // slow push-in, then a punch-in on the impact that springs back
  const zoom = tween(f, 0, hitF, 1.3, 1.45, ease.inOutSine) + (after ? 0.07 * (1 - springAt(f, hitF, fps, 140, 9)) : 0);
  const glow = after ? tween(f, hitF, hitF + 20, 0.2, 1.2, ease.outCubic) : 0.12;
  return (
    <Canvas bg={C.black}>
      <Camera y={camY(FLOOR, zoom, 1150)} zoom={zoom} shake={addShake(shakeAt(f, hitF, 34, 26), drift(f, 3))}>
        <World bottom={FLOOR} frame={f} glow={glow} />
        {after ? (
          <g opacity={tween(f, hitF, hitF + 10, 0, 1)}>
            {/* golden light cracking through the floor */}
            {[-60, -25, 10, 45, 80].map((dx, k) => (
              <polygon key={k} points={`${FX + tip.x * S + dx * 0.4},${FLOOR} ${FX + tip.x * S + dx * 1.6 - 30},${FLOOR - 700} ${FX + tip.x * S + dx * 1.6 + 30},${FLOOR - 700}`} fill={C.goldLight} opacity={0.22} />
            ))}
          </g>
        ) : null}
        <StickFigure pose={p} x={FX} y={FLOOR} size={S} prop="shovel" />
        <Burst frame={f} start={hitF} x={FX + tip.x * S} y={FLOOR} angle={-90} spread={110} speed={900} count={18} size={12} seed={21} />
        <Burst frame={f} start={hitF} x={FX + tip.x * S} y={FLOOR} shape="spark" colors={[C.goldLight, "#fff"]} angle={-90} spread={150} speed={1100} count={14} gravity={900} life={0.9} seed={4} />
        <Ring frame={f} start={hitF} x={FX + tip.x * S} y={FLOOR} r={420} color={C.goldLight} len={24} width={14} />
      </Camera>
      <Flash frame={f} at={hitF} color="#fff3c4" len={14} max={0.85} />
      <Vignette strength={0.5} />
      <Sfx at={hitF} sound="impact" volume={0.55} />
      <Sfx at={hitF + 2} sound="chime" volume={0.35} />
      <Sfx at={Math.round((digT0 - 0.2) * fps)} sound="whoosh" volume={0.2} />
    </Canvas>
  );
};

// 8 ------------------------------------------------------------------------------------------------
export const KeepDigging: React.FC<SceneProps> = ({ durationInFrames, words }) => {
  const { f, t } = useT();
  const floor2 = chestBottom; // the floor is cleared down to the chest
  const keepF = Math.round(at(words, "keep", 0.1) * 30);
  const open = ease.outBack(progress(f, 4, 22));
  const zoom = tween(f, 10, durationInFrames, 1.32, 0.86, ease.inOutSine);
  const cy = tween(f, 10, durationInFrames, camY(floor2, 1.32, 1200), camY(floor2, 0.86, 1250), ease.inOutSine);
  const p = lagged((tt) => mix((x) => blend(idle(x), POSES.standFront, 1), (x) => celebrate(x, { front: true }), tt, 0.25, 0.45), t);
  const chestX = 700;
  return (
    <Canvas bg={C.black}>
      <Camera y={cy} x={tween(f, 10, durationInFrames, 600, 560)} zoom={zoom} shake={drift(f, 3)}>
        <Flat color={C.black} />
        <GroundLayers top={SURF} shaft={{ x: SHAFT_X + 60, w: SHAFT_W + 120, bottom: floor2 }} seed={6} />
        <Glow x={chestX} y={floor2 - 150} r={520} opacity={0.75 + 0.15 * Math.sin(f / 12)} id="endglow" />
        <Chest x={chestX} y={floor2} w={CHEST.w} open={open} glow={open} frame={f} />
        <Burst frame={f} start={10} x={chestX} y={floor2 - CHEST.w * 0.55} shape="circle" colors={[C.gold, C.goldLight, C.goldDark]} angle={-90} spread={70} speed={1300} count={16} size={16} gravity={2400} life={1.3} seed={2} />
        <Sparkles frame={f} x={chestX} y={floor2 - 220} radius={260} count={14} />
        <StickFigure pose={p} x={440} y={floor2} size={S} view="front" />
      </Camera>
      <Confetti frame={f} start={keepF + 4} count={70} />
      <Title text={"KEEP\nDIGGING"} frame={f} at={keepF} x={540} y={300} size={128} accentWords={["digging"]} lineDelay={6} />
    </Canvas>
  );
};
