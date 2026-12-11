// Scene components for this video. Each export is referenced by "component" in video.json.
// Rules: frame-based animation only (useCurrentFrame), no useState/useEffect/Math.random, draw inside
// <Canvas> in 1080x1920 px. Subject/feet around y 1150-1250, titles y 250-450, captions sit below ~1390.
// Natural motion: ALWAYS wrap clips in lagged(...), move walkers with locomote(...).dx, sync hits with at(words, "word").
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Canvas, Camera, StickFigure, Title, Flat, Ground, Trophy, Sparkles, Confetti, Vignette, idle, locomote, celebrate, lagged, mix, blend, POSES, tween, ease, drift, at, C } from "../../stick";
import type { SceneProps } from "../../stick";

const GY = 1200; // ground line (px)
const S = 520; // figure height (px)

export const Hook: React.FC<SceneProps> = ({ durationInFrames }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const walk = (tt: number) => locomote(tt, { t0: 0.3, t1: durationInFrames / fps - 0.3, dist: 0.9 });
  return (
    <Canvas bg={C.black}>
      <Camera zoom={tween(f, 0, durationInFrames, 1, 1.08, ease.inOutSine)} y={980} shake={drift(f)}>
        <Ground y={GY} color="#1b1c20" />
        <StickFigure pose={lagged((tt) => walk(tt).pose, t)} x={300 + walk(t).dx * S} y={GY} size={S} shadow />
      </Camera>
      <Vignette />
    </Canvas>
  );
};

export const Payoff: React.FC<SceneProps> = ({ words }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const win = Math.round(at(words, "lesson", 0.4) * fps);
  return (
    <Canvas bg={C.black}>
      <Ground y={GY} color="#1b1c20" />
      <Trophy x={780} y={GY} h={240} shine={tween(f, win, win + 20, 0, 1)} />
      <Sparkles frame={f} x={780} y={GY - 140} radius={160} />
      <StickFigure pose={lagged((tt) => mix((x) => blend(idle(x), POSES.standFront, 1), (x) => celebrate(x, { front: true }), tt, win / fps, 0.4), t)} x={420} y={GY} size={S} view="front" shadow />
      <Confetti frame={f} start={win} />
      <Title text="YOU GOT THIS" frame={f} at={win} y={380} accentWords={["this"]} />
    </Canvas>
  );
};
