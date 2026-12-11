// Flat vector props: rewards (trophy, coins, chest, gem), scenery objects (boat, rock, ladder, mountain,
// flag, sun) and sparkles. Positions are canvas px; most take a `frame` for idle motion.
import React from "react";
import { C, shade, tint } from "./palette";
import { clamp, rand } from "./math";

/** Gold trophy cup. (x, y) = bottom centre; h = height. */
export const Trophy: React.FC<{ x: number; y: number; h?: number; shine?: number }> = ({ x, y, h = 260, shine = 0 }) => {
  const s = h / 260;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-80} y={-36} width={160} height={36} rx={8} fill={C.goldDark} />
      <rect x={-56} y={-62} width={112} height={30} rx={6} fill={C.gold} />
      <rect x={-14} y={-118} width={28} height={60} fill={C.goldDark} />
      <path d="M -62 -118 Q -36 -150 0 -150 Q 36 -150 62 -118 Z" fill={C.goldDark} />
      <path d="M -92 -255 L 92 -255 Q 92 -150 0 -128 Q -92 -150 -92 -255 Z" fill={C.gold} />
      <path d="M -92 -235 Q -150 -235 -140 -185 Q -130 -150 -78 -160" fill="none" stroke={C.gold} strokeWidth={16} strokeLinecap="round" />
      <path d="M 92 -235 Q 150 -235 140 -185 Q 130 -150 78 -160" fill="none" stroke={C.gold} strokeWidth={16} strokeLinecap="round" />
      <path d="M -60 -240 Q -62 -175 -20 -148" fill="none" stroke={C.goldLight} strokeWidth={14} strokeLinecap="round" opacity={0.85} />
      <rect x={-96} y={-262} width={192} height={16} rx={8} fill={C.goldLight} />
      {shine > 0 ? <path d={`M ${-70 + shine * 140} -250 l 26 0 l -40 110 l -26 0 Z`} fill="#fff" opacity={0.55 * Math.sin(Math.PI * clamp(shine))} /> : null}
    </g>
  );
};

/** A gold coin; spin = angle in degrees (rotates around its vertical axis). */
export const Coin: React.FC<{ x: number; y: number; r?: number; spin?: number }> = ({ x, y, r = 40, spin = 0 }) => {
  const sx = Math.cos((spin * Math.PI) / 180);
  const edge = Math.abs(sx) < 0.25;
  return (
    <g transform={`translate(${x} ${y}) scale(${Math.max(0.08, Math.abs(sx))} 1)`}>
      <circle r={r} fill={edge ? C.goldDark : C.goldDark} />
      <circle r={r * 0.86} fill={C.gold} />
      <circle r={r * 0.62} fill="none" stroke={C.goldDark} strokeWidth={r * 0.09} />
      <path d={`M ${-r * 0.5} ${-r * 0.35} Q ${-r * 0.2} ${-r * 0.7} ${r * 0.2} ${-r * 0.68}`} stroke={C.goldLight} strokeWidth={r * 0.12} fill="none" strokeLinecap="round" />
    </g>
  );
};

/** Heap of coins (flat side view). (x, y) = bottom centre. */
export const CoinPile: React.FC<{ x: number; y: number; w?: number; seed?: number }> = ({ x, y, w = 300, seed = 3 }) => {
  const coins: React.ReactNode[] = [];
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const n = rows - r + 2;
    for (let i = 0; i < n; i++) {
      const cx = x - (w / 2) * ((n - 1) / (rows + 1)) + (i * w) / (rows + 1) + (rand(r * 9 + i + seed) - 0.5) * 16;
      const cy = y - 14 - r * 24;
      coins.push(<ellipse key={`${r}-${i}`} cx={cx} cy={cy} rx={w * 0.09} ry={w * 0.035} fill={(i + r) % 2 ? C.gold : C.goldLight} stroke={C.goldDark} strokeWidth={4} />);
    }
  }
  return <g>{coins}</g>;
};

/** Faceted gem. */
export const Gem: React.FC<{ x: number; y: number; r?: number; color?: string }> = ({ x, y, r = 40, color = "#39c6f4" }) => (
  <g transform={`translate(${x} ${y})`}>
    <polygon points={`${-r},${-r * 0.3} ${-r * 0.5},${-r * 0.8} ${r * 0.5},${-r * 0.8} ${r},${-r * 0.3} 0,${r}`} fill={color} />
    <polygon points={`${-r},${-r * 0.3} ${r},${-r * 0.3} 0,${r}`} fill={shade(color, 0.2)} />
    <polygon points={`${-r * 0.5},${-r * 0.8} ${-r * 0.1},${-r * 0.3} ${-r},${-r * 0.3}`} fill={tint(color, 0.35)} />
  </g>
);

/**
 * Treasure chest. (x, y) = bottom centre, w = width. open 0..1 swings the lid back on its hinge (default on the
 * right, so a figure standing on the left can open it);
 * glow 0..1 adds golden light and coins inside.
 */
export const Chest: React.FC<{ x: number; y: number; w?: number; open?: number; glow?: number; frame?: number; hinge?: "left" | "right" }> = ({ x, y, w = 300, open = 0, glow = 0, frame = 0, hinge = "right" }) => {
  const h = w * 0.5, lidH = w * 0.3;
  const hingeX = hinge === "right" ? w / 2 : -w / 2, hingeY = -h;
  const ang = (hinge === "right" ? 118 : -118) * clamp(open);
  return (
    <g transform={`translate(${x} ${y})`}>
      {glow > 0 ? (
        <g opacity={clamp(glow)}>
          {Array.from({ length: 7 }, (_, i) => {
            const a = -90 + (i - 3) * 16 + Math.sin(frame / 20 + i) * 3;
            const L = w * (1.6 + 0.3 * Math.sin(frame / 15 + i * 2));
            const r1 = (a - 4) * (Math.PI / 180), r2 = (a + 4) * (Math.PI / 180);
            return <polygon key={i} points={`0,${-h} ${Math.cos(r1) * L},${-h + Math.sin(r1) * L} ${Math.cos(r2) * L},${-h + Math.sin(r2) * L}`} fill={C.goldLight} opacity={0.28} />;
          })}
          <ellipse cx={0} cy={-h} rx={w * 0.55} ry={w * 0.14} fill={C.goldLight} opacity={0.55} />
        </g>
      ) : null}
      {/* coins peeking out */}
      {open > 0.3 ? (
        <g>
          {Array.from({ length: 6 }, (_, i) => (
            <ellipse key={i} cx={-w * 0.36 + i * w * 0.145} cy={-h - 8 - (i % 2) * 12} rx={w * 0.085} ry={w * 0.04} fill={i % 2 ? C.goldLight : C.gold} stroke={C.goldDark} strokeWidth={4} />
          ))}
        </g>
      ) : null}
      <rect x={-w / 2} y={-h} width={w} height={h} rx={10} fill={C.wood} />
      <rect x={-w / 2} y={-h} width={w} height={h} rx={10} fill="none" stroke={C.woodDark} strokeWidth={8} />
      <rect x={-w / 2 + w * 0.12} y={-h} width={w * 0.07} height={h} fill={C.goldDark} />
      <rect x={w / 2 - w * 0.19} y={-h} width={w * 0.07} height={h} fill={C.goldDark} />
      <g transform={`rotate(${ang} ${hingeX} ${hingeY})`}>
        <path d={`M ${-w / 2} ${-h} L ${-w / 2} ${-h - lidH * 0.45} Q ${-w / 2} ${-h - lidH} 0 ${-h - lidH} Q ${w / 2} ${-h - lidH} ${w / 2} ${-h - lidH * 0.45} L ${w / 2} ${-h} Z`} fill={tint(C.wood, 0.08)} stroke={C.woodDark} strokeWidth={8} />
        <rect x={-w / 2 + w * 0.12} y={-h - lidH * 0.95} width={w * 0.07} height={lidH * 0.95} fill={C.goldDark} />
        <rect x={w / 2 - w * 0.19} y={-h - lidH * 0.95} width={w * 0.07} height={lidH * 0.95} fill={C.goldDark} />
        <rect x={-w * 0.07} y={-h - lidH * 0.25} width={w * 0.14} height={lidH * 0.5} rx={6} fill={C.gold} />
      </g>
    </g>
  );
};

/**
 * Small row boat (side view). (x, y) = waterline centre, w = length, tilt in degrees. `children` are drawn
 * behind the hull (the rower's body), `front` in front of it (the oar: <StickFigure only="prop" .../>).
 * Seat (figure anchor) is about (0, -w*0.13) in boat coordinates.
 */
export const Boat: React.FC<{ x: number; y: number; w?: number; tilt?: number; color?: string; children?: React.ReactNode; front?: React.ReactNode }> = ({ x, y, w = 520, tilt = 0, color = C.wood, children, front }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
    {children}
    <path d={`M ${-w / 2} ${-w * 0.16} L ${w / 2} ${-w * 0.16} Q ${w * 0.42} ${w * 0.1} ${w * 0.2} ${w * 0.1} L ${-w * 0.25} ${w * 0.1} Q ${-w * 0.45} ${w * 0.08} ${-w / 2} ${-w * 0.16} Z`} fill={color} />
    <path d={`M ${-w / 2} ${-w * 0.16} L ${w / 2} ${-w * 0.16}`} stroke={shade(color, 0.3)} strokeWidth={w * 0.03} strokeLinecap="round" />
    <path d={`M ${-w * 0.42} ${-w * 0.02} L ${w * 0.42} ${-w * 0.02}`} stroke={shade(color, 0.18)} strokeWidth={w * 0.015} />
    {front}
  </g>
);

/** A rock / boulder. (x, y) = bottom centre. */
export const Rock: React.FC<{ x: number; y: number; w?: number; seed?: number; color?: string }> = ({ x, y, w = 260, seed = 1, color = C.rock }) => {
  const pts: string[] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / n) * Math.PI;
    const r = 0.5 + rand(i + seed * 13) * 0.12;
    pts.push(`${(Math.cos(a) * w * r).toFixed(1)},${(Math.sin(a) * w * r * 0.85).toFixed(1)}`);
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points={pts.join(" ")} fill={color} />
      <polygon points={pts.slice(5).join(" ") + ` ${w * 0.1},0`} fill={shade(color, 0.18)} />
      <path d={`M ${-w * 0.25} ${-w * 0.28} Q ${-w * 0.1} ${-w * 0.36} ${w * 0.05} ${-w * 0.33}`} stroke={tint(color, 0.3)} strokeWidth={w * 0.03} fill="none" strokeLinecap="round" />
    </g>
  );
};

/** Wooden ladder from y0 (bottom) up to y1 (top). Rungs every `gap` px starting `offset` px above y0. */
export const Ladder: React.FC<{ x: number; y0: number; y1: number; w?: number; gap?: number; offset?: number; color?: string }> = ({
  x, y0, y1, w = 120, gap = 62, offset = 30, color = C.wood,
}) => {
  const rungs: React.ReactNode[] = [];
  for (let y = y0 - offset; y > y1; y -= gap) rungs.push(<line key={y} x1={x - w / 2} x2={x + w / 2} y1={y} y2={y} stroke={shade(color, 0.12)} strokeWidth={12} strokeLinecap="round" />);
  return (
    <g>
      {rungs}
      <line x1={x - w / 2} x2={x - w / 2} y1={y0} y2={y1} stroke={color} strokeWidth={16} strokeLinecap="round" />
      <line x1={x + w / 2} x2={x + w / 2} y1={y0} y2={y1} stroke={color} strokeWidth={16} strokeLinecap="round" />
    </g>
  );
};

/** Mountain with a snow cap. (x, y) = bottom centre. */
export const Mountain: React.FC<{ x: number; y: number; w?: number; h?: number; color?: string; snow?: boolean }> = ({ x, y, w = 900, h = 800, color = "#6d7a8a", snow = true }) => (
  <g transform={`translate(${x} ${y})`}>
    <polygon points={`${-w / 2},0 0,${-h} ${w / 2},0`} fill={color} />
    <polygon points={`0,${-h} ${w / 2},0 ${w * 0.08},0`} fill={shade(color, 0.15)} />
    {snow ? <polygon points={`0,${-h} ${-w * 0.12},${-h * 0.76} ${-w * 0.04},${-h * 0.8} ${w * 0.02},${-h * 0.72} ${w * 0.12},${-h * 0.76}`} fill="#fff" /> : null}
  </g>
);

/** Flag on a pole, waving. (x, y) = pole bottom. */
export const Flag: React.FC<{ x: number; y: number; h?: number; frame: number; color?: string }> = ({ x, y, h = 300, frame, color = C.red }) => {
  const w = h * 0.45;
  let d = `M ${x} ${y - h}`;
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    d += ` L ${x + u * w} ${y - h + Math.sin(frame / 6 - u * 4) * 10 * u}`;
  }
  for (let i = 8; i >= 0; i--) {
    const u = i / 8;
    d += ` L ${x + u * w} ${y - h + h * 0.28 + Math.sin(frame / 6 - u * 4) * 10 * u}`;
  }
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y - h - 10} stroke="#ddd" strokeWidth={10} strokeLinecap="round" />
      <path d={d + " Z"} fill={color} />
    </g>
  );
};

/** Sun with slowly turning rays. */
export const Sun: React.FC<{ x: number; y: number; r?: number; frame?: number; color?: string }> = ({ x, y, r = 90, frame = 0, color = C.sun }) => (
  <g transform={`translate(${x} ${y})`}>
    <g transform={`rotate(${frame * 0.3})`}>
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={-6} y={-r * 1.7} width={12} height={r * 0.42} rx={6} fill={color} transform={`rotate(${i * 30})`} opacity={0.85} />
      ))}
    </g>
    <circle r={r} fill={color} />
  </g>
);

/** Four-point sparkle star. */
export const Sparkle: React.FC<{ x: number; y: number; r?: number; color?: string; rot?: number; opacity?: number }> = ({ x, y, r = 20, color = "#fff", rot = 0, opacity = 1 }) => (
  <path
    transform={`translate(${x} ${y}) rotate(${rot})`}
    d={`M 0 ${-r} Q ${r * 0.18} ${-r * 0.18} ${r} 0 Q ${r * 0.18} ${r * 0.18} 0 ${r} Q ${-r * 0.18} ${r * 0.18} ${-r} 0 Q ${-r * 0.18} ${-r * 0.18} 0 ${-r} Z`}
    fill={color}
    opacity={opacity}
  />
);

/** Simple arrow from (x1,y1) to (x2,y2). */
export const Arrow: React.FC<{ x1: number; y1: number; x2: number; y2: number; color?: string; width?: number; progress?: number }> = ({ x1, y1, x2, y2, color = "#fff", width = 14, progress = 1 }) => {
  const ex = x1 + (x2 - x1) * clamp(progress), ey = y1 + (y2 - y1) * clamp(progress);
  const a = Math.atan2(ey - y1, ex - x1);
  const hs = width * 3;
  return (
    <g>
      <line x1={x1} y1={y1} x2={ex} y2={ey} stroke={color} strokeWidth={width} strokeLinecap="round" />
      {progress > 0.05 ? (
        <polyline points={`${ex - Math.cos(a - 0.5) * hs},${ey - Math.sin(a - 0.5) * hs} ${ex},${ey} ${ex - Math.cos(a + 0.5) * hs},${ey - Math.sin(a + 0.5) * hs}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
    </g>
  );
};
