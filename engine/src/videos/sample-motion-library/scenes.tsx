// Motion library: one scene per action clip. A quick visual reference for the rig (see README "Motion system").
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  Canvas, Camera, StickFigure, Title, Flat, Ground, Water, waterY, Boat, Ladder, Rock, Chest, Trophy, Sparkles, Burst, Confetti, Grass,
  idle, locomote, run, jump, dig, digPhase, shovelTip, row, climb, push, giveUp, pointAt, openLid, celebrate, lagged, mix, drift, shakeAt,
  tween, ease, C, CLIMB, RUN, Sky, Clouds, Hills, Glow, blend, POSES,
} from "../../stick";
import type { SceneProps } from "../../stick";

const SIZE = 520;
const GY = 1150; // ground line
const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { f, t: f / fps };
};
const Label: React.FC<{ text: string; f: number }> = ({ text, f }) => <Title text={text} frame={f} at={3} y={300} size={96} />;

export const Idle: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  return (
    <Canvas bg={C.black}>
      <Camera zoom={tween(f, 0, 96, 1, 1.06, ease.inOutSine)} y={900} shake={drift(f)}>
        <Ground y={GY} color="#1b1c20" />
        <StickFigure pose={lagged((tt) => idle(tt), t)} x={540} y={GY} size={SIZE} shadow />
      </Camera>
      <Label text="IDLE" f={f} />
    </Canvas>
  );
};

export const Walk: React.FC<SceneProps> = ({ durationInFrames }) => {
  const { f, t } = useT();
  const T = durationInFrames / 30;
  const m = (tt: number) => locomote(tt, { t0: 0.3, t1: T - 0.4, dist: 1.25 });
  const { dx } = m(t);
  return (
    <Canvas bg={C.sky}>
      <Sky />
      <Clouds frame={f} />
      <Hills y={1000} color="#7cc35a" />
      <Ground y={GY} color={C.grass} />
      <Grass y={GY} frame={f} />
      <StickFigure pose={lagged((tt) => m(tt).pose, t)} x={300 + dx * SIZE} y={GY} size={SIZE} shadow />
      <Label text="WALK" f={f} />
    </Canvas>
  );
};

export const Run: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  const d = t * 1.45; // world scrolls instead of the figure (camera follows)
  const scroll = d * SIZE;
  return (
    <Canvas bg={C.sky}>
      <Sky />
      <g transform={`translate(${-(scroll * 0.2) % 2000} 0)`}><Hills y={1000} color="#7cc35a" /></g>
      <Ground y={GY} color={C.grass} />
      <g transform={`translate(${-(scroll % 1080)} 0)`}>
        <Grass y={GY} frame={f} x0={0} x1={2400} />
      </g>
      <StickFigure pose={lagged((tt) => run(tt * 1.45), t)} x={480} y={GY} size={SIZE} shadow />
      <Label text="RUN" f={f} />
    </Canvas>
  );
};

export const Jump: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  const j = (tt: number) => jump(tt, { t0: 0.35, dur: 1.4, height: 0.4 });
  const land = Math.round((0.35 + 1.4 * 0.72) * 30);
  return (
    <Canvas bg={C.black}>
      <Camera shake={shakeAt(f, land, 14)}>
        <Ground y={GY} color="#1b1c20" />
        <StickFigure pose={lagged((tt) => j(tt).pose, t)} x={540} y={GY} size={SIZE} shadow />
      </Camera>
      <Label text="JUMP" f={f} />
    </Canvas>
  );
};

export const Dig: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  const p = lagged((tt) => dig(tt), t);
  const u = digPhase(t);
  const cycle = Math.floor(t / 1.9);
  const tip = shovelTip(dig(t));
  return (
    <Canvas bg={C.black}>
      <Camera shake={shakeAt(f, Math.round((cycle * 1.9 + 0.24 * 1.9) * 30), 6, 10)}>
        <Ground y={GY} color={C.soil2} />
        <StickFigure pose={p} x={440} y={GY} size={SIZE} prop="shovel" load={u > 0.36 && u < 0.71 ? 1 : 0} />
        <Burst frame={f} start={Math.round((cycle * 1.9 + 0.71 * 1.9) * 30)} x={440 + tip.x * SIZE} y={GY - tip.y * SIZE} angle={-60} spread={50} speed={1100} seed={cycle} />
      </Camera>
      <Label text="DIG" f={f} />
    </Canvas>
  );
};

export const Row: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  const WY = 1180;
  const by = waterY(540, WY, f);
  const tilt = (waterY(640, WY, f) - waterY(440, WY, f)) / 200 * 40;
  const p = lagged((tt) => row(tt), t);
  return (
    <Canvas bg={C.sky}>
      <Sky horizon={1150} />
      <Clouds frame={f} />
      <Water y={WY} frame={f}>
        <Boat x={540} y={by} w={560} tilt={tilt} front={<StickFigure pose={p} x={-40} y={-72} size={460} prop="oar" only="prop" />}>
          <StickFigure pose={p} x={-40} y={-72} size={460} prop="oar" only="body" />
        </Boat>
      </Water>
      <Label text="ROW" f={f} />
    </Canvas>
  );
};

export const Climb: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  const d = Math.max(0, t - 0.3) * 0.32;
  const S = 480;
  const camY = 1000 - d * S * 0.8;
  const ladderX = 540 + CLIMB.wallX * S + 0;
  return (
    <Canvas bg={C.black}>
      <Camera y={camY}>
        <Ladder x={ladderX + 24} y0={GY} y1={-1200} w={70} gap={CLIMB.rung * S} offset={GY - (GY - CLIMB.footHigh * S)} />
        <StickFigure pose={lagged((tt) => climb(Math.max(0, tt - 0.3) * 0.32), t)} x={540} y={GY - d * S} size={S} />
      </Camera>
      <Label text="CLIMB" f={f} />
    </Canvas>
  );
};

export const Push: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  const d = t * 0.22;
  const x = 260 + d * SIZE;
  return (
    <Canvas bg={C.black}>
      <Ground y={GY} color="#1b1c20" />
      <Rock x={x + 0.42 * SIZE + 200} y={GY + 8} w={600} />
      <StickFigure pose={lagged((tt) => push(tt * 0.22), t)} x={x} y={GY} size={SIZE} shadow />
      <Label text="PUSH" f={f} />
    </Canvas>
  );
};

export const GiveUp: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  return (
    <Canvas bg={C.black}>
      <Camera zoom={tween(f, 0, 100, 1, 1.1, ease.inOutSine)} y={980}>
        <Ground y={GY} color="#1b1c20" />
        <StickFigure pose={lagged((tt) => mix((x) => idle(x), (x) => giveUp(x), tt, 0.2, 1.2), t)} x={480} y={GY} size={SIZE} shadow />
      </Camera>
      <Label text="GIVE UP" f={f} />
    </Canvas>
  );
};

export const Point: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  return (
    <Canvas bg={C.black}>
      <Ground y={GY} color="#1b1c20" />
      <Trophy x={900} y={760} h={200} />
      <StickFigure pose={lagged((tt) => pointAt(tt, { t0: 0.5, angle: 115 }), t)} x={380} y={GY} size={SIZE} shadow />
      <Label text="POINT" f={f} />
    </Canvas>
  );
};

export const OpenChest: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  const open = tween(f, 42, 70, 0, 1, ease.outBack);
  return (
    <Canvas bg={C.black}>
      <Ground y={GY} color={C.soil3} />
      <Glow x={700} y={1050} r={420} opacity={0.5 * open} />
      <Chest x={720} y={GY} w={280} open={open} glow={open} frame={f} />
      <Sparkles frame={f} x={720} y={950} opacity={open} />
      <StickFigure pose={lagged((tt) => openLid(tt, { t0: 0.3, lidX: 0.42, lidY: 0.27 }), t)} x={460} y={GY} size={SIZE} />
      <Label text="OPEN" f={f} />
    </Canvas>
  );
};

export const Celebrate: React.FC<SceneProps> = () => {
  const { f, t } = useT();
  return (
    <Canvas bg={C.black}>
      <Ground y={GY} color="#1b1c20" />
      <StickFigure pose={lagged((tt) => mix((x) => blend(idle(x), POSES.standFront, 1), (x) => celebrate(x, { front: true }), tt, 0.1, 0.4), t)} x={540} y={GY} size={SIZE} shadow view="front" />
      <Confetti frame={f} start={6} />
      <Label text="YES!" f={f} />
    </Canvas>
  );
};
