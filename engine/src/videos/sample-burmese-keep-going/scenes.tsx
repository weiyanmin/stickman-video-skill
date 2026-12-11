// Burmese sample: "keep rowing" - rowing through waves (row clip + oar layering + floating boat), a storm,
// then the shore with a trophy. Captions/voice are Burmese (lang "my"); visuals are the same toolkit.
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  Canvas, Camera, StickFigure, Title, Sky, Clouds, Water, waterY, Boat, Burst, Sfx, Sweat, Sun, Trophy, Glow, Sparkles, Confetti, Vignette, Flat,
  row, rowPhase, idle, celebrate, lagged, mix, blend, POSES, solve, tween, ease, drift, shakeAt, addShake, at, C, shade,
} from "../../stick";
import type { SceneProps } from "../../stick";

const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { f, t: f / fps, fps };
};
const WY = 1180; // water line
const BOAT_W = 600;
const RS = 470; // rower size

/** Boat + rower floating on the waves at x; strokes every `period` s with a splash at each catch. */
const Rower: React.FC<{ x: number; frame: number; fps: number; amp: number; period: number; tired?: boolean; T: number }> = ({ x, frame, fps, amp, period, tired, T }) => {
  const t = frame / fps;
  const by = waterY(x, WY, frame, amp);
  const tilt = ((waterY(x + 120, WY, frame, amp) - waterY(x - 120, WY, frame, amp)) / 240) * 45;
  const p = lagged((tt) => {
    const r = row(tt, { period });
    return tired ? { ...r, head: r.head + 16, torso: r.torso + 4 } : r;
  }, t);
  const seatY = -BOAT_W * 0.17;
  const head = solve(p).headC;
  const catches: number[] = [];
  for (let k = 0; k * period < T; k++) catches.push(k * period + 0.02);
  return (
    <g>
      <Boat x={x} y={by} w={BOAT_W} tilt={tilt} front={<StickFigure pose={p} x={-50} y={seatY} size={RS} prop="oar" only="prop" />}>
        <StickFigure pose={p} x={-50} y={seatY} size={RS} prop="oar" only="body" seed={3} />
        {tired ? <Sweat frame={frame} x={-50 + head.x * RS} y={seatY - head.y * RS} every={30} /> : null}
      </Boat>
      {catches.map((c, k) => (
        <g key={k}>
          <Burst frame={frame} start={Math.round(c * fps)} x={x - 260} y={by + 10} colors={["#cfeaff", "#9fd3f7", "#ffffff"]} angle={-110} spread={60} speed={600} count={10} size={9} gravity={2200} life={0.7} seed={k} />
          <Sfx at={Math.round(c * fps)} sound="splash" volume={0.16} />
        </g>
      ))}
    </g>
  );
};

export const Waves: React.FC<SceneProps> = ({ durationInFrames }) => {
  const { f, fps } = useT();
  const zoom = tween(f, 0, durationInFrames, 1.05, 1.18, ease.inOutSine);
  return (
    <Canvas bg={C.sky}>
      <Camera zoom={zoom} y={1010} shake={drift(f, 5)}>
        <Sky horizon={1120} />
        <Sun x={830} y={420} r={80} frame={f} />
        <Clouds frame={f} y={330} speed={0.6} />
        <Water y={WY} frame={f} amp={22}>
          <Rower x={560} frame={f} fps={fps} amp={22} period={2.4} T={durationInFrames / fps} />
        </Water>
      </Camera>
    </Canvas>
  );
};

export const Storm: React.FC<SceneProps> = ({ durationInFrames }) => {
  const { f, fps } = useT();
  const zoom = tween(f, 0, durationInFrames, 1.12, 1.3, ease.inOutSine);
  const crash = 18;
  return (
    <Canvas bg="#4f6175">
      <Camera zoom={zoom} y={1020} shake={addShake(shakeAt(f, crash, 14, 20), drift(f, 7))}>
        <Flat color="#4f6175" />
        <Clouds frame={f} y={300} speed={1.6} color="#8796a8" count={6} />
        <Water y={WY} frame={f} amp={38} color={shade(C.water, 0.25)}>
          <Rower x={560} frame={f} fps={fps} amp={38} period={3.0} tired T={durationInFrames / fps} />
        </Water>
        <Burst frame={f} start={crash} x={250} y={WY - 20} colors={["#ffffff", "#cfeaff"]} angle={-75} spread={50} speed={1100} count={18} size={12} gravity={2400} life={1.0} seed={9} />
      </Camera>
      <Vignette strength={0.55} />
    </Canvas>
  );
};

export const Shore: React.FC<SceneProps> = ({ durationInFrames, words }) => {
  const { f, t, fps } = useT();
  const last = Math.round(at(words, "ဆက်လှော်", 2.6) * fps);
  const zoom = tween(f, 0, durationInFrames, 1.15, 1.0, ease.inOutSine);
  const p = lagged((tt) => mix((x) => blend(idle(x), POSES.standFront, 1), (x) => celebrate(x, { front: true }), tt, 0.5, 0.45), t);
  return (
    <Canvas bg={C.sky}>
      <Camera zoom={zoom} y={1000} shake={drift(f, 4)}>
        <Sky horizon={1120} />
        <Clouds frame={f} y={320} speed={0.4} />
        <Water y={WY + 40} frame={f} amp={14}>
          <Boat x={230} y={waterY(230, WY + 40, f, 14) - 10} w={420} tilt={-6} />
        </Water>
        {/* island: sand rising out of the water on the right */}
        <path d="M 330 1260 C 400 1215 430 1192 520 1190 L 1400 1182 L 1400 2400 L 330 2400 Z" fill="#e3c98a" />
        <path d="M 330 1260 C 400 1215 430 1192 520 1190 L 1400 1182" fill="none" stroke="#f1dca8" strokeWidth={10} />
        <path d="M 360 1290 C 420 1250 600 1262 1400 1250 L 1400 2400 L 330 2400 Z" fill="#d6b977" />
        <Glow x={840} y={1050} r={330} opacity={0.6 + 0.15 * Math.sin(f / 10)} id="trophyglow" />
        <Trophy x={840} y={1195} h={230} shine={tween(f, last, last + 24, 0, 1)} />
        <Sparkles frame={f} x={840} y={1060} radius={170} />
        <StickFigure pose={p} x={560} y={1195} size={RS} view="front" shadow />
      </Camera>
      <Confetti frame={f} start={last} />
      <Title text="ဆက်လှော်ပါ" frame={f} at={last} y={360} size={110} color={C.gold} />
    </Canvas>
  );
};
