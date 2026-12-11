// Canvas (1080x1920 vector stage) and a natural camera: push-ins, pans, handheld drift, impact shake.
import React from "react";
import { fbm, progress } from "./math";

export const W = 1080;
export const H = 1920;

/** Full-frame SVG in 1080x1920 coordinates. Put a <Camera> inside for camera moves. */
export const Canvas: React.FC<{ children: React.ReactNode; bg?: string }> = ({ children, bg = "#0b0b0d" }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, background: bg }} shapeRendering="geometricPrecision">
    {children}
  </svg>
);

export type Shake = { x: number; y: number; r: number };
/**
 * Impact shake: smooth noise that decays (not random jitter). hit = frame of impact, amp in px, dur in frames.
 * Combine several: addShake(shakeAt(f, 40), shakeAt(f, 90, 10)).
 */
export const shakeAt = (frame: number, hit: number, amp = 18, dur = 18, seed = 1): Shake => {
  const u = (frame - hit) / dur;
  if (u < 0 || u > 1) return { x: 0, y: 0, r: 0 };
  const k = Math.pow(1 - u, 2) * amp;
  const f = (frame - hit) * 0.9;
  return { x: fbm(f, seed) * k, y: fbm(f, seed + 5) * k, r: fbm(f, seed + 9) * k * 0.04 };
};
export const addShake = (...s: Shake[]): Shake => s.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y, r: a.r + b.r }), { x: 0, y: 0, r: 0 });

/** Very subtle handheld drift so static shots still breathe (amp in px). */
export const drift = (frame: number, amp = 6, seed = 3): Shake => ({
  x: fbm(frame / 70, seed) * amp,
  y: fbm(frame / 85, seed + 2) * amp,
  r: fbm(frame / 110, seed + 4) * amp * 0.03,
});

/**
 * Camera: looks at (x, y) in canvas px with zoom; everything inside moves together.
 * Defaults look at the canvas centre. Use tween()/keys() for smooth push-ins and pans:
 *   <Camera zoom={tween(frame, 0, dur, 1, 1.12, ease.inOutSine)} y={...} shake={shakeAt(frame, hit)}>
 */
export const Camera: React.FC<{ children: React.ReactNode; x?: number; y?: number; zoom?: number; rotate?: number; shake?: Shake }> = ({
  children,
  x = W / 2,
  y = H / 2,
  zoom = 1,
  rotate = 0,
  shake,
}) => {
  const sx = shake?.x ?? 0, sy = shake?.y ?? 0, sr = shake?.r ?? 0;
  return (
    <g transform={`translate(${W / 2 + sx} ${H / 2 + sy}) rotate(${rotate + sr}) scale(${zoom}) translate(${-x} ${-y})`}>{children}</g>
  );
};

/** Smooth 0..1 visibility ramp for fades (frames). */
export const fade = (frame: number, inStart: number, inLen: number, outStart = Infinity, outLen = 1) =>
  Math.min(progress(frame, inStart, inStart + inLen), 1 - progress(frame, outStart, outStart + outLen));
