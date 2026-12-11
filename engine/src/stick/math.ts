// Small, dependency-free motion math: easing curves, damped springs, smooth noise, deterministic random.
// Everything is a pure function of time, so Remotion can render any frame in any order.

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 progress of `v` between a and b (clamped). */
export const progress = (v: number, a: number, b: number) => (b === a ? (v >= b ? 1 : 0) : clamp((v - a) / (b - a)));

export type Ease = (t: number) => number;
export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  outSine: (t: number) => Math.sin((t * Math.PI) / 2),
  inSine: (t: number) => 1 - Math.cos((t * Math.PI) / 2),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  /** Overshoots a little then settles: good for "pop" and arrivals. */
  outBack: (t: number) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  /** Pulls back first (anticipation), then goes. */
  inBack: (t: number) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return c3 * t * t * t - c1 * t * t;
  },
  inOutBack: (t: number) => {
    const c2 = 1.70158 * 1.525;
    return t < 0.5 ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2 : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
  },
};

/**
 * Damped spring from 0 to 1 started at `start` (frames). Overshoots a little and settles, like a real
 * muscle/object. stiffness ~ how fast, damping ~ how much wobble (12 = natural, 8 = bouncy, 20 = no overshoot).
 * Closed-form (no state), so it is safe for Remotion.
 */
export const springAt = (frame: number, start: number, fps = 30, stiffness = 120, damping = 14, mass = 1) => {
  const t = (frame - start) / fps;
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
};

/** Deterministic pseudo-random 0..1 from any number (never use Math.random in Remotion). */
export const rand = (seed: number) => {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Smooth 1D value noise in -1..1 (for organic secondary motion: sway, micro head moves, camera drift). */
export const noise1 = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = rand(i + seed * 101.7) * 2 - 1;
  const b = rand(i + 1 + seed * 101.7) * 2 - 1;
  return lerp(a, b, u);
};
/** Two octaves of noise: a bit richer, still smooth. */
export const fbm = (x: number, seed = 0) => noise1(x, seed) * 0.7 + noise1(x * 2.13, seed + 7) * 0.3;

/** Key-framed number: keys = [[frame, value, ease?], ...] (frames increasing). Ease applies to the segment ending at that key. */
export const keys = (frame: number, ks: [number, number, Ease?][]) => {
  if (!ks.length) return 0;
  if (frame <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    const [f1, v1, e] = ks[i];
    const [f0, v0] = ks[i - 1];
    if (frame <= f1) return lerp(v0, v1, (e ?? ease.inOutCubic)(progress(frame, f0, f1)));
  }
  return ks[ks.length - 1][1];
};

/** Eased value from a to b between frames f0..f1 (clamped). */
export const tween = (frame: number, f0: number, f1: number, a: number, b: number, e: Ease = ease.inOutCubic) => lerp(a, b, e(progress(frame, f0, f1)));

/** Gentle sine (period in frames). */
export const wave = (frame: number, period: number, amp = 1, phase = 0) => Math.sin((frame / period) * Math.PI * 2 + phase) * amp;

export const deg = (r: number) => (r * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;
