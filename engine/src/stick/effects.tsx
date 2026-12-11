// Particles and screen effects (all deterministic, frame-driven).
import React from "react";
import { Audio, Sequence, staticFile } from "remotion";
import { clamp, ease, progress, rand } from "./math";
import { Sparkle } from "./props";

/**
 * Particle burst with gravity (dirt clods, sparks, splashes, coins). Particles spawn at `start` (frame).
 * angle = main direction in degrees (0 = right, -90 = up), spread = cone width in degrees.
 */
export const Burst: React.FC<{
  frame: number; start: number; x: number; y: number;
  count?: number; colors?: string[]; speed?: number; angle?: number; spread?: number; gravity?: number;
  size?: number; life?: number; seed?: number; shape?: "circle" | "rock" | "spark";
}> = ({ frame, start, x, y, count = 14, colors = ["#8a5a36", "#714829", "#5b3a20"], speed = 900, angle = -90, spread = 70, gravity = 2600, size = 14, life = 0.9, seed = 1, shape = "circle" }) => {
  const t = (frame - start) / 30;
  if (t < 0 || t > life) return null;
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const r1 = rand(i * 1.7 + seed), r2 = rand(i * 3.9 + seed * 2), r3 = rand(i * 5.3 + seed * 3);
        const a = ((angle + (r1 - 0.5) * spread) * Math.PI) / 180;
        const v = speed * (0.45 + 0.55 * r2);
        const px = x + Math.cos(a) * v * t;
        const py = y + Math.sin(a) * v * t + 0.5 * gravity * t * t;
        const k = 1 - progress(t, life * 0.6, life);
        const s = size * (0.5 + r3) * k;
        const c = colors[i % colors.length];
        if (shape === "spark") return <Sparkle key={i} x={px} y={py} r={s * 1.4} color={c} rot={t * 300 * (r1 - 0.5)} />;
        if (shape === "rock") return <rect key={i} x={px - s} y={py - s * 0.7} width={s * 2} height={s * 1.4} rx={s * 0.4} fill={c} transform={`rotate(${t * 400 * (r2 - 0.5)} ${px} ${py})`} />;
        return <circle key={i} cx={px} cy={py} r={s} fill={c} />;
      })}
    </g>
  );
};

/** Gentle twinkling sparkles scattered in a circle (treasure, magic, success). */
export const Sparkles: React.FC<{ frame: number; x: number; y: number; radius?: number; count?: number; color?: string; seed?: number; opacity?: number }> = ({
  frame, x, y, radius = 220, count = 10, color = "#fff6d0", seed = 4, opacity = 1,
}) => (
  <g opacity={opacity}>
    {Array.from({ length: count }, (_, i) => {
      const period = 26 + rand(i + seed) * 30;
      const ph = ((frame + rand(i * 2.1 + seed) * period) % period) / period;
      const k = Math.sin(Math.PI * ph);
      const a = rand(i * 4.3 + seed) * Math.PI * 2;
      const d = radius * (0.3 + 0.7 * rand(i * 6.1 + seed));
      return <Sparkle key={i} x={x + Math.cos(a) * d} y={y + Math.sin(a) * d - ph * 30} r={(10 + rand(i) * 16) * k} color={color} rot={ph * 90} />;
    })}
  </g>
);

/** Falling gold/colour confetti from the top (celebrations). */
export const Confetti: React.FC<{ frame: number; start?: number; count?: number; colors?: string[]; seed?: number }> = ({ frame, start = 0, count = 60, colors = ["#f7c948", "#ffe08a", "#ffffff", "#3ecf6e", "#e8463c"], seed = 2 }) => {
  const t = (frame - start) / 30;
  if (t < 0) return null;
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const delay = rand(i * 2.2 + seed) * 1.2;
        const tt = t - delay;
        if (tt < 0) return null;
        const x = rand(i * 1.3 + seed) * 1080 + Math.sin(tt * 3 + i) * 40;
        const y = -60 + tt * (300 + rand(i * 3.3) * 250);
        if (y > 2000) return null;
        const flip = Math.cos(tt * 8 + i);
        return <rect key={i} x={x - 9} y={y - 5} width={18 * Math.abs(flip) + 2} height={10} fill={colors[i % colors.length]} transform={`rotate(${tt * 200 + i * 30} ${x} ${y})`} />;
      })}
    </g>
  );
};

/** Floating dust motes (adds life to still shots). */
export const Dust: React.FC<{ frame: number; count?: number; color?: string; seed?: number; area?: [number, number, number, number] }> = ({ frame, count = 24, color = "#ffffff", seed = 7, area = [0, 0, 1080, 1920] }) => (
  <g>
    {Array.from({ length: count }, (_, i) => {
      const [ax, ay, aw, ah] = area;
      const x = ax + ((rand(i + seed) * aw + frame * (0.2 + rand(i * 2) * 0.5)) % aw);
      const y = ay + ((rand(i * 3 + seed) * ah - frame * (0.3 + rand(i * 5) * 0.6) + ah * 10) % ah);
      return <circle key={i} cx={x} cy={y} r={2 + rand(i * 7) * 3} fill={color} opacity={0.12 + 0.2 * Math.sin(frame / 20 + i) ** 2} />;
    })}
  </g>
);

/** Full-frame flash overlay (white by default) peaking at `at`, fading over `len` frames. Put it outside the Camera. */
export const Flash: React.FC<{ frame: number; at: number; len?: number; color?: string; max?: number }> = ({ frame, at, len = 12, color = "#fff", max = 0.8 }) => {
  const u = (frame - at) / len;
  if (u < 0 || u > 1) return null;
  return <rect x={0} y={0} width={1080} height={1920} fill={color} opacity={max * (1 - ease.outQuad(u))} />;
};

/** Expanding ring (impact, ping, reveal). */
export const Ring: React.FC<{ frame: number; start: number; x: number; y: number; r?: number; color?: string; len?: number; width?: number }> = ({ frame, start, x, y, r = 200, color = "#fff", len = 18, width = 10 }) => {
  const u = (frame - start) / len;
  if (u < 0 || u > 1) return null;
  return <circle cx={x} cy={y} r={r * ease.outCubic(u)} fill="none" stroke={color} strokeWidth={width * (1 - u)} opacity={1 - u} />;
};

/** Motion lines behind a moving figure. dir = -1 lines trail to the left. */
export const SpeedLines: React.FC<{ frame: number; x: number; y: number; h?: number; dir?: number; color?: string; opacity?: number }> = ({ frame, x, y, h = 400, dir = -1, color = "#fff", opacity = 0.5 }) => (
  <g opacity={opacity}>
    {Array.from({ length: 6 }, (_, i) => {
      const yy = y - h / 2 + (i + 0.5) * (h / 6);
      const len = 80 + rand(i) * 120;
      const off = ((frame * 18 + rand(i * 3) * 200) % 220);
      const x0 = x + dir * (60 + off);
      return <line key={i} x1={x0} x2={x0 + dir * len * clamp(1 - off / 220)} y1={yy} y2={yy} stroke={color} strokeWidth={6} strokeLinecap="round" />;
    })}
  </g>
);

/**
 * Sound effect played at a frame of THIS scene (use for sounds tied to motion: shovel impacts, footsteps,
 * landings). sound = a file in public/sfx without ".wav": whoosh pop chime sparkle coin dig thud impact
 * splash step swell tick success creak.
 */
export const Sfx: React.FC<{ at: number; sound: string; volume?: number }> = ({ at, sound, volume = 0.4 }) =>
  at < 0 ? null : (
    <Sequence from={Math.round(at)} layout="none">
      <Audio src={staticFile(`sfx/${sound}.wav`)} volume={volume} />
    </Sequence>
  );

/** Little sweat drops flying off a tired head (head position in canvas px). */
export const Sweat: React.FC<{ frame: number; x: number; y: number; every?: number; color?: string; dir?: number }> = ({ frame, x, y, every = 40, color = "#7fd0ff", dir = 1 }) => (
  <g>
    {[0, 1].map((k) => {
      const f0 = Math.floor((frame - k * every * 0.5) / every) * every + k * every * 0.5;
      const t = (frame - f0) / 30;
      if (t < 0 || t > 0.8) return null;
      const px = x + dir * (-30 - 140 * t) * (k ? 0.7 : 1);
      const py = y - 40 - 240 * t + 600 * t * t;
      const o = 1 - progress(t, 0.5, 0.8);
      return <path key={k} d={`M ${px} ${py - 22} Q ${px + 12} ${py} ${px} ${py + 8} Q ${px - 12} ${py} ${px} ${py - 22} Z`} fill={color} opacity={o} />;
    })}
  </g>
);
