// Flat vector backgrounds in the "Simply Animated" look. All take canvas px; most animate from `frame`.
// Shapes extend well beyond the 1080x1920 frame so camera pans/zooms never show an edge.
import React from "react";
import { fbm, noise1, rand } from "./math";
import { C, shade, tint } from "./palette";

const X0 = -1600, X1 = 2700; // horizontal overscan

/** Solid colour everywhere (also behind camera moves). */
export const Flat: React.FC<{ color?: string }> = ({ color = C.black }) => <rect x={X0} y={-4000} width={X1 - X0} height={12000} fill={color} />;

/** Flat sky with two soft horizontal bands (no gradients needed). */
export const Sky: React.FC<{ color?: string; horizon?: number }> = ({ color = C.sky, horizon = 1100 }) => (
  <g>
    <rect x={X0} y={-4000} width={X1 - X0} height={4000 + horizon} fill={color} />
    <rect x={X0} y={horizon - 420} width={X1 - X0} height={420} fill={tint(color, 0.12)} />
    <rect x={X0} y={horizon - 180} width={X1 - X0} height={180} fill={tint(color, 0.24)} />
  </g>
);

const wavyPath = (y: number, amp: number, seed: number, bottom: number, step = 40, scale = 260) => {
  let d = `M ${X0} ${bottom} L ${X0} ${y}`;
  for (let x = X0; x <= X1; x += step) d += ` L ${x} ${(y + fbm(x / scale, seed) * amp).toFixed(1)}`;
  return d + ` L ${X1} ${bottom} Z`;
};

/** Plain ground from y down, with a slightly lighter top edge. */
export const Ground: React.FC<{ y: number; color?: string; edge?: string; bumpy?: number; seed?: number }> = ({ y, color = C.soil1, edge, bumpy = 0, seed = 1 }) => (
  <g>
    <path d={wavyPath(y, bumpy, seed, 9000)} fill={color} />
    <path d={wavyPath(y, bumpy, seed, 9000)} fill="none" stroke={edge ?? tint(color, 0.18)} strokeWidth={10} transform="translate(0 4)" />
  </g>
);

export type Shaft = { x: number; w: number; bottom: number };
/**
 * Earth cross-section: grass strip on top, then soil layers that get darker with depth, wavy boundaries,
 * pebbles and embedded rocks. Optional vertical shaft (the dug hole) shows a darker back wall.
 */
export const GroundLayers: React.FC<{
  top: number;
  layers?: { h: number; color: string }[];
  shaft?: Shaft;
  grass?: boolean;
  seed?: number;
  pebbles?: boolean;
}> = ({ top, layers, shaft, grass = true, seed = 4, pebbles = true }) => {
  const L = layers ?? [
    { h: 260, color: C.soil1 },
    { h: 360, color: C.soil2 },
    { h: 420, color: C.soil3 },
    { h: 520, color: C.soil4 },
    { h: 4000, color: C.soil5 },
  ];
  let y = top;
  const bands: React.ReactNode[] = [];
  const stones: React.ReactNode[] = [];
  L.forEach((l, i) => {
    bands.push(<path key={`b${i}`} d={wavyPath(i === 0 ? y : y, i === 0 ? 6 : 26, seed + i * 3, 9000)} fill={l.color} />);
    if (pebbles) {
      const n = Math.min(40, Math.round(l.h / 22));
      for (let k = 0; k < n; k++) {
        const r = rand(seed * 31 + i * 97 + k);
        const px = X0 + 300 + rand(seed + i * 13 + k * 7.7) * (X1 - X0 - 600);
        const py = y + 40 + rand(seed + i * 5 + k * 3.1) * Math.max(10, Math.min(l.h, 900) - 80);
        const big = r > 0.86;
        const rx = big ? 34 + r * 30 : 6 + r * 9;
        stones.push(
          <ellipse key={`s${i}-${k}`} cx={px} cy={py} rx={rx} ry={rx * (0.55 + 0.2 * r)} fill={big ? shade(C.rock, 0.15 + i * 0.08) : shade(l.color, 0.22)} transform={`rotate(${(r - 0.5) * 40} ${px} ${py})`} />,
        );
      }
    }
    y += l.h;
  });
  let wall: React.ReactNode = null;
  if (shaft && shaft.bottom > top) {
    // back wall of the hole: each layer darker inside the shaft
    let yy = top;
    const pieces: React.ReactNode[] = [];
    L.forEach((l, i) => {
      const y0 = Math.max(yy, top), y1 = Math.min(yy + l.h, shaft.bottom);
      if (y1 > y0) pieces.push(<rect key={i} x={shaft.x - shaft.w / 2} y={y0} width={shaft.w} height={y1 - y0} fill={shade(l.color, 0.5)} />);
      yy += l.h;
    });
    // jagged dug edges
    const edge = (side: number) => {
      let d = "";
      for (let yy2 = top; yy2 <= shaft.bottom; yy2 += 30) d += `${d ? " L" : "M"} ${shaft.x + side * (shaft.w / 2 + noise1(yy2 / 60, seed + side) * 6)} ${yy2}`;
      return d;
    };
    wall = (
      <g>
        {pieces}
        <rect x={shaft.x - shaft.w / 2} y={top} width={shaft.w} height={shaft.bottom - top} fill="none" />
        <path d={edge(-1)} stroke={shade(C.soil5, 0.3)} strokeWidth={8} fill="none" strokeLinecap="round" />
        <path d={edge(1)} stroke={shade(C.soil5, 0.3)} strokeWidth={8} fill="none" strokeLinecap="round" />
        <ellipse cx={shaft.x} cy={shaft.bottom} rx={shaft.w / 2} ry={14} fill={shade(C.soil5, 0.35)} />
      </g>
    );
  }
  return (
    <g>
      {bands}
      {stones}
      {grass ? <rect x={X0} y={top - 16} width={X1 - X0} height={28} fill={C.grass} /> : null}
      {grass ? <rect x={X0} y={top + 8} width={X1 - X0} height={8} fill={C.grassDark} /> : null}
      {wall}
    </g>
  );
};

/** Animated water: three wave layers moving at different speeds (parallax). Draw objects between layers via `children`. */
export const Water: React.FC<{ y: number; frame: number; color?: string; amp?: number; children?: React.ReactNode; front?: boolean }> = ({
  y,
  frame,
  color = C.water,
  amp = 18,
  children,
  front = true,
}) => {
  const wave = (yy: number, a: number, len: number, speed: number, ph: number) => {
    let d = `M ${X0} 9000 L ${X0} ${yy}`;
    for (let x = X0; x <= X1; x += 24) d += ` L ${x} ${(yy + Math.sin((x / len) * Math.PI * 2 + frame * speed + ph) * a + Math.sin((x / (len * 0.47)) * Math.PI * 2 - frame * speed * 0.6) * a * 0.35).toFixed(1)}`;
    return d + ` L ${X1} 9000 Z`;
  };
  return (
    <g>
      <path d={wave(y - 20, amp * 0.8, 520, 0.035, 1)} fill={tint(color, 0.25)} />
      <path d={wave(y, amp, 640, 0.05, 0)} fill={color} />
      {children}
      {front ? <path d={wave(y + 46, amp * 0.9, 430, 0.07, 2)} fill={shade(color, 0.2)} /> : null}
    </g>
  );
};
/** Water surface height at x (matches the middle wave layer of <Water>): for floating objects. */
export const waterY = (x: number, y: number, frame: number, amp = 18) =>
  y + Math.sin((x / 640) * Math.PI * 2 + frame * 0.05) * amp + Math.sin((x / (640 * 0.47)) * Math.PI * 2 - frame * 0.05 * 0.6) * amp * 0.35;

/** Grass blades that sway in a gusty wind. */
export const Grass: React.FC<{ y: number; frame: number; x0?: number; x1?: number; color?: string; density?: number; height?: number; seed?: number }> = ({
  y, frame, x0 = -200, x1 = 1280, color = C.grass, density = 0.09, height = 46, seed = 2,
}) => {
  const n = Math.round((x1 - x0) * density);
  const blades: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + rand(i + seed) * 0.8)) / n;
    const h = height * (0.5 + rand(i * 3.3 + seed));
    const gust = fbm(frame / 40 - x / 500, seed) * 0.6 + 0.25;
    const bend = (gust + Math.sin(frame / 9 + i) * 0.08) * h * 0.5;
    blades.push(<path key={i} d={`M ${x - 5} ${y + 4} Q ${x + bend * 0.3} ${y - h * 0.5} ${x + bend} ${y - h} Q ${x + bend * 0.2 + 2} ${y - h * 0.45} ${x + 5} ${y + 4} Z`} fill={i % 3 ? color : shade(color, 0.18)} />);
  }
  return <g>{blades}</g>;
};

/** Layered hills silhouette. */
export const Hills: React.FC<{ y: number; color?: string; seed?: number; amp?: number }> = ({ y, color = C.grassDark, seed = 5, amp = 120 }) => (
  <path d={wavyPath(y, amp, seed, 9000, 30, 420)} fill={color} />
);

/** Drifting flat clouds. */
export const Clouds: React.FC<{ frame: number; y?: number; count?: number; speed?: number; color?: string; seed?: number }> = ({
  frame, y = 260, count = 4, speed = 0.4, color = "#ffffff", seed = 9,
}) => (
  <g>
    {Array.from({ length: count }, (_, i) => {
      const w = 160 + rand(i + seed) * 180;
      const span = 1080 + 800;
      const x = ((rand(i * 7 + seed) * span + frame * speed * (0.6 + rand(i * 3 + seed))) % span) - 400;
      const yy = y + (rand(i * 11 + seed) - 0.5) * 360;
      return (
        <g key={i} opacity={0.92}>
          <ellipse cx={x} cy={yy} rx={w * 0.5} ry={w * 0.16} fill={color} />
          <circle cx={x - w * 0.15} cy={yy - w * 0.1} r={w * 0.17} fill={color} />
          <circle cx={x + w * 0.1} cy={yy - w * 0.14} r={w * 0.21} fill={color} />
        </g>
      );
    })}
  </g>
);

/** Twinkling stars on a night sky. */
export const Stars: React.FC<{ frame: number; count?: number; seed?: number; h?: number }> = ({ frame, count = 70, seed = 3, h = 1300 }) => (
  <g>
    {Array.from({ length: count }, (_, i) => {
      const tw = 0.5 + 0.5 * Math.sin(frame / (12 + rand(i + seed) * 20) + i);
      return <circle key={i} cx={rand(i * 3.1 + seed) * 1200 - 60} cy={rand(i * 7.7 + seed) * h} r={1.5 + rand(i * 1.3) * 3} fill="#fff" opacity={0.35 + 0.65 * tw} />;
    })}
  </g>
);

/** Soft dark edges that focus the eye (subtle). */
export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.55 }) => (
  <g>
    <defs>
      <radialGradient id="stk-vig" cx="50%" cy="45%" r="75%">
        <stop offset="55%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={strength} />
      </radialGradient>
    </defs>
    <rect x={0} y={0} width={1080} height={1920} fill="url(#stk-vig)" />
  </g>
);

/** A soft spotlight glow (for treasure, ideas, focus). */
export const Glow: React.FC<{ x: number; y: number; r: number; color?: string; opacity?: number; id?: string }> = ({ x, y, r, color = C.gold, opacity = 0.6, id = "stk-glow" }) => (
  <g>
    <defs>
      <radialGradient id={id}>
        <stop offset="0%" stopColor={color} stopOpacity={opacity} />
        <stop offset="100%" stopColor={color} stopOpacity={0} />
      </radialGradient>
    </defs>
    <circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
  </g>
);
