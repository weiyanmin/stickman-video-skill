// Renders a Pose as a clean vector stick figure (round head, line limbs with round joints).
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { BODY, solve, type Pose, type V } from "./rig";
import { SHOVEL } from "./clips";
import { clamp, rand } from "./math";

export type HeldProp = "none" | "shovel" | "oar" | "stick";

export type StickFigureProps = {
  pose: Pose;
  /** Screen position (px) of the ground point under the figure. */
  x: number;
  y: number;
  /** Figure height in px (head top to feet when standing). Default 520. */
  size?: number;
  /** 1 = faces right, -1 = faces left. Values in between squeeze the figure (use for a natural turn-around). */
  dir?: number;
  color?: string;
  /** Far-side limbs colour (slightly dimmer = depth). */
  backColor?: string;
  /** Line width in px (default size * 0.034). */
  width?: number;
  prop?: HeldProp;
  /** Dirt on the shovel blade (0..1). */
  load?: number;
  /** Draw a profile eye that blinks naturally. */
  eye?: boolean;
  eyeColor?: string;
  /** Seed for the automatic blink timing (give each figure a different one). */
  seed?: number;
  /** Soft contact shadow on the ground. */
  shadow?: boolean;
  shadowColor?: string;
  opacity?: number;
  /** "side" (profile, default) or "front" (facing the camera: far-side limbs are mirrored, two eyes). */
  view?: "side" | "front";
  /** Draw only part of the figure, for layering inside props (e.g. body behind a boat hull, oar in front). */
  only?: "all" | "body" | "prop";
};

const P2 = (a: V) => `${a.x.toFixed(2)},${a.y.toFixed(2)}`;

/** Natural blinking: every ~2.5-5.5 s, 0.15 s long, sometimes a double blink. 0 = open, 1 = closed. */
export const autoBlink = (t: number, seed = 1) => {
  const seg = 3.4;
  const i = Math.floor(t / seg);
  let v = 0;
  for (const k of [i - 1, i]) {
    const b = k * seg + 0.4 + rand(k * 7.13 + seed) * 2.4;
    const dbl = rand(k * 3.7 + seed * 2) > 0.8;
    for (const at of dbl ? [b, b + 0.28] : [b]) {
      const u = (t - at) / 0.15;
      if (u > 0 && u < 1) v = Math.max(v, Math.sin(Math.PI * u));
    }
  }
  return v;
};

export const StickFigure: React.FC<StickFigureProps> = ({
  pose,
  x,
  y,
  size = 520,
  dir = 1,
  color = "#ffffff",
  backColor,
  width,
  prop = "none",
  load = 0,
  eye = true,
  eyeColor = "#111111",
  seed = 1,
  shadow = false,
  shadowColor = "rgba(0,0,0,0.28)",
  opacity = 1,
  view = "side",
  only = "all",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sk = solve(pose);
  if (view === "front") {
    // facing the camera: mirror the far-side limbs across the body line so they spread to the other side
    const mx = (q: V, c: V): V => ({ x: 2 * c.x - q.x, y: q.y });
    sk.bElbow = mx(sk.bElbow, sk.neck);
    sk.bHand = mx(sk.bHand, sk.neck);
    sk.bKnee = mx(sk.bKnee, sk.hip);
    sk.bFoot = mx(sk.bFoot, sk.hip);
  }
  const sx = dir * size;
  const S = (q: V): V => ({ x: x + q.x * sx, y: y - q.y * size });
  const lw = width ?? size * 0.034;
  const back = backColor ?? color;
  const line = (pts: V[], c: string, w = lw) => (
    <polyline points={pts.map((q) => P2(S(q))).join(" ")} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
  );
  const headR = BODY.headR * size * Math.sqrt(Math.max(0.6, pose.squash));
  const hc = S(sk.headC);
  const blink = clamp(autoBlink(frame / fps, seed) + pose.blink);

  // ---- held prop (always drawn THROUGH the hands so it can never float away from them) ----
  let propEl: React.ReactNode = null;
  if (prop === "shovel" || prop === "stick") {
    // The prop pose (propX/propY = top grip, propA = angle) places the tool; clips IK the hands onto it.
    // With propW = 0 the tool is drawn through the two hands instead (back hand = top grip).
    let g: V, ux: number, uy: number;
    if (pose.propW >= 0.5) {
      g = { x: sk.prop.x, y: sk.prop.y };
      const a = (sk.prop.a * Math.PI) / 180;
      ux = Math.sin(a); uy = -Math.cos(a);
    } else {
      g = sk.bHand;
      const h = sk.fHand;
      ux = h.x - g.x; uy = h.y - g.y;
      const l = Math.hypot(ux, uy) || 1;
      ux /= l; uy /= l;
    }
    const L = prop === "shovel" ? SHOVEL.length : 0.6;
    const handleEnd = { x: g.x + ux * (L - 0.13), y: g.y + uy * (L - 0.13) };
    const tip = { x: g.x + ux * L, y: g.y + uy * L };
    const nx = -uy, ny = ux; // normal
    const gripA = { x: g.x - ux * 0.035 + nx * 0.03, y: g.y - uy * 0.035 + ny * 0.03 };
    const gripB = { x: g.x - ux * 0.035 - nx * 0.03, y: g.y - uy * 0.035 - ny * 0.03 };
    if (prop === "shovel") {
      const bw = 0.042;
      const b0 = { x: handleEnd.x + nx * bw, y: handleEnd.y + ny * bw };
      const b1 = { x: handleEnd.x - nx * bw, y: handleEnd.y - ny * bw };
      const tipS = S(tip);
      const blade = [b0, { x: tip.x + nx * bw * 0.75 - ux * 0.02, y: tip.y + ny * bw * 0.75 - uy * 0.02 }, tip, { x: tip.x - nx * bw * 0.75 - ux * 0.02, y: tip.y - ny * bw * 0.75 - uy * 0.02 }, b1].map(S);
      const dirtR = size * 0.03 * load;
      propEl = (
        <g>
          {line([{ x: g.x - ux * 0.035, y: g.y - uy * 0.035 }, handleEnd], "#d8b07a", lw * 0.8)}
          {line([gripA, gripB], "#d8b07a", lw * 0.8)}
          <polygon points={blade.map(P2).join(" ")} fill="#c9d1d9" stroke="#8d99a6" strokeWidth={lw * 0.25} strokeLinejoin="round" />
          {load > 0.02 ? (
            <g>
              <circle cx={tipS.x - nx * sx * 0.0} cy={tipS.y} r={dirtR * 1.3} fill="#7a5235" />
              <circle cx={(blade[0].x + tipS.x) / 2} cy={(blade[0].y + tipS.y) / 2 - dirtR * 0.6} r={dirtR} fill="#8b5e3c" />
              <circle cx={(blade[4].x + tipS.x) / 2} cy={(blade[4].y + tipS.y) / 2 - dirtR * 0.5} r={dirtR * 1.1} fill="#6b452b" />
            </g>
          ) : null}
        </g>
      );
    } else propEl = line([{ x: g.x - ux * 0.05, y: g.y - uy * 0.05 }, tip], "#d8b07a", lw * 0.8);
  } else if (prop === "oar") {
    const h = sk.fHand, piv = { x: sk.prop.x, y: sk.prop.y };
    let ux = piv.x - h.x, uy = piv.y - h.y;
    const l = Math.hypot(ux, uy) || 1;
    ux /= l; uy /= l;
    const start = { x: h.x - ux * 0.05, y: h.y - uy * 0.05 };
    const shaftEnd = { x: piv.x + ux * 0.4, y: piv.y + uy * 0.4 };
    const bladeEnd = { x: piv.x + ux * 0.56, y: piv.y + uy * 0.56 };
    const a = (Math.atan2(S(bladeEnd).y - S(shaftEnd).y, S(bladeEnd).x - S(shaftEnd).x) * 180) / Math.PI;
    const mid = S({ x: (shaftEnd.x + bladeEnd.x) / 2, y: (shaftEnd.y + bladeEnd.y) / 2 });
    propEl = (
      <g>
        {line([start, shaftEnd], "#d8b07a", lw * 0.75)}
        <ellipse cx={mid.x} cy={mid.y} rx={size * 0.085} ry={size * 0.026} transform={`rotate(${a} ${mid.x} ${mid.y})`} fill="#d8b07a" />
      </g>
    );
  }

  // ---- eye: on the facing side of the head, follows head tilt, blinks ----
  let eyeEl: React.ReactNode = null;
  if (eye && view === "front") {
    const a = (sk.headAngle * Math.PI) / 180;
    const r = headR * 0.12;
    eyeEl = (
      <g>
        {[-0.36, 0.36].map((side) => {
          const ex = sk.headC.x + (Math.cos(a) * (side + 0.08 * clamp(pose.look, -1, 1)) + Math.sin(a) * 0.12) * BODY.headR;
          const ey = sk.headC.y + (-Math.sin(a) * side + Math.cos(a) * 0.12) * BODY.headR;
          const e = S({ x: ex, y: ey });
          return <ellipse key={side} cx={e.x} cy={e.y} rx={r} ry={Math.max(r * 0.12, r * (1 - blink))} fill={eyeColor} />;
        })}
      </g>
    );
  } else if (eye && Math.abs(dir) > 0.25) {
    const a = (sk.headAngle * Math.PI) / 180;
    const fwd = 0.42 + 0.12 * clamp(pose.look, -1, 1);
    const upv = 0.12;
    // forward/up axes of the head (local), rotated by head angle
    const ex = sk.headC.x + (Math.cos(a) * fwd + Math.sin(a) * upv) * BODY.headR;
    const ey = sk.headC.y + (-Math.sin(a) * fwd + Math.cos(a) * upv) * BODY.headR;
    const e = S({ x: ex, y: ey });
    const r = headR * 0.13;
    eyeEl = <ellipse cx={e.x} cy={e.y} rx={r} ry={Math.max(r * 0.12, r * (1 - blink))} fill={eyeColor} />;
  }

  const shadowEl = shadow ? (
    <ellipse cx={x + sk.hip.x * sx * 0.6} cy={y} rx={(size * 0.19) / (1 + pose.lift * 4)} ry={size * 0.022} fill={shadowColor} />
  ) : null;

  if (only === "prop") return <g opacity={opacity}>{propEl}</g>;
  const showProp = only === "all";
  return (
    <g opacity={opacity}>
      {shadowEl}
      {line([sk.neck, sk.bElbow, sk.bHand], back)}
      {line([sk.hip, sk.bKnee, sk.bFoot], back)}
      {line([sk.hip, sk.neck, sk.headC], color)}
      {line([sk.hip, sk.fKnee, sk.fFoot], color)}
      {showProp && prop !== "none" && prop !== "oar" ? propEl : null}
      <circle cx={hc.x} cy={hc.y} r={headR} fill={color} />
      {eyeEl}
      {showProp && prop === "oar" ? propEl : null}
      {line([sk.neck, sk.fElbow, sk.fHand], color)}
    </g>
  );
};
