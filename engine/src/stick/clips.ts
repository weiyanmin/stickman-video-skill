// ACTION CLIPS: procedural, time-driven motions built on the rig. Every clip returns a full Pose for a time
// t in SECONDS (scene-relative). Wrap any clip in lagged(...) for overlapping action, cross-fade clips with
// mix(...), and layer offsets with add(...). Locomotion clips (walk/run/climb/push) are driven by DISTANCE
// travelled, so planted feet/hands never slide: move the figure by the returned dx/dy.
import { clamp, ease, fbm, lerp, noise1, progress, type Ease } from "./math";
import { BODY, blend, pose, track, add, type Pose, type PartialPose, alongProp } from "./rig";
import { POSES } from "./poses";

const TAU = Math.PI * 2;
const frac = (x: number) => x - Math.floor(x);

// ------------------------------------------------------------------------------------------------
/** Breathing + weight shift + micro head motion + feet pinned to the ground. The base of every calm moment. */
export const idle = (t: number, o: { seed?: number; energy?: number; base?: Pose } = {}): Pose => {
  const seed = o.seed ?? 1;
  const e = o.energy ?? 1;
  const b = Math.sin((t / 3.6) * TAU + seed); // breath (~17 breaths/min)
  const w = fbm(t * 0.22, seed + 11); // slow weight shift -1..1
  const base = o.base ?? POSES.stand;
  return add(
    {
      ...base,
      plant: 0,
      hipY: 0.422 + 0.004 * b * e - 0.006 * Math.abs(w) * e,
      fFootX: 0.045, fFootY: 0, fFootW: 1,
      bFootX: -0.035, bFootY: 0, bFootW: 1,
    },
    {
      hipX: 0.018 * w * e,
      torso: 0.9 * b * e - 1.2 * w * e,
      squash: 0.006 * b * e,
      head: 1.6 * fbm(t * 0.45, seed + 3) * e - 0.8 * b * e,
      fSh: 1.4 * b * e + 2 * fbm(t * 0.3, seed + 5) * e,
      bSh: 1.2 * b * e + 2 * fbm(t * 0.3, seed + 6) * e,
      fEl: 2 * fbm(t * 0.35, seed + 8) * e,
      bEl: 2 * fbm(t * 0.35, seed + 9) * e,
      look: 0.35 * noise1(t * 0.3, seed + 13),
    },
  );
};

// ------------------------------------------------------------------------------------------------
type GaitOpts = { stride?: number; duty?: number; lift?: number; hipH?: number; bob?: number; lean?: number; armSwing?: number; elbow?: number };

/** Foot target relative to the hip for a leg at phase q (0..1): stance (planted) then swing (arc). */
const footPath = (q: number, L: number, duty: number, lift: number, curl = 0) => {
  if (q < duty) {
    const s = q / duty;
    return { x: L / 2 - L * s, y: 0 };
  }
  const s = (q - duty) / (1 - duty);
  const es = ease.inOutSine(s);
  return { x: -L / 2 + L * es - curl * Math.sin(Math.PI * s) * (1 - s), y: lift * Math.pow(Math.sin(Math.PI * s), 0.9) * (1 + curl * (1 - s)) };
};

/**
 * Generic gait from distance travelled d (units of figure height). Feet are IK-pinned while in stance,
 * so they stick to the ground exactly; the hip bobs (low at contact, high at mid-stance) and the arms
 * counter-swing. Used by walk/run/push.
 */
export const gait = (d: number, o: GaitOpts = {}): Pose => {
  const L = o.stride ?? 0.3;
  const duty = o.duty ?? 0.6;
  const lift = o.lift ?? 0.06;
  const H = o.hipH ?? 0.4;
  const bob = o.bob ?? 0.01;
  const cycle = L / duty; // distance per full cycle
  const p = frac(d / cycle);
  const run = duty < 0.5;
  const ff = footPath(p, L, duty, lift, run ? 0.12 : 0);
  const bf = footPath(frac(p + 0.5), L, duty, lift, run ? 0.12 : 0);
  // walk: hip highest at mid-stance; run: lowest at mid-stance (compression), highest in flight
  const midStance = duty / 2;
  const hipY = run ? H - bob * Math.cos(2 * TAU * (p - midStance)) : H + bob * Math.cos(2 * TAU * (p - midStance));
  const swing = Math.cos(TAU * p); // +1 when the front leg is forward (contact)
  const A = o.armSwing ?? 20;
  const el = o.elbow ?? 12;
  return pose({
    plant: 0,
    hipY,
    torso: (o.lean ?? 5) + 1.2 * Math.cos(2 * TAU * p),
    head: -(o.lean ?? 5) * 0.5 - 1 * Math.cos(2 * TAU * p),
    fFootX: ff.x, fFootY: ff.y, fFootW: 1,
    bFootX: bf.x, bFootY: bf.y, bFootW: 1,
    fSh: 3 - A * swing,
    bSh: 3 + A * swing,
    fEl: el + (run ? 0 : 14 * Math.max(0, -swing)),
    bEl: el + (run ? 0 : 14 * Math.max(0, swing)),
  });
};

export const WALK: GaitOpts = { stride: 0.3, duty: 0.6, lift: 0.06, hipH: 0.4, bob: 0.01, lean: 5, armSwing: 20, elbow: 12 };
export const SLOW_WALK: GaitOpts = { stride: 0.22, duty: 0.65, lift: 0.04, hipH: 0.405, bob: 0.007, lean: 12, armSwing: 9, elbow: 8 };
export const RUN: GaitOpts = { stride: 0.36, duty: 0.36, lift: 0.15, hipH: 0.37, bob: 0.022, lean: 13, armSwing: 38, elbow: 88 };

export const walk = (d: number, o: GaitOpts = {}) => gait(d, { ...WALK, ...o });
export const run = (d: number, o: GaitOpts = {}) => gait(d, { ...RUN, ...o });

/**
 * Distance profile for a move from t0 to t1 covering `dist` (trapezoid speed: ease in, cruise, ease out).
 * Returns d (distance so far) and k (0..1 current speed / cruise speed).
 */
export const travel = (t: number, t0: number, t1: number, dist: number, accel = 0.4) => {
  const T = Math.max(1e-3, t1 - t0);
  const ta = Math.min(accel, T / 2);
  const vmax = dist / (T - ta);
  const u = clamp(t - t0, 0, T);
  let d: number, vel: number;
  if (u < ta) { d = (vmax * u * u) / (2 * ta); vel = (vmax * u) / ta; }
  else if (u > T - ta) { const r = T - u; d = dist - (vmax * r * r) / (2 * ta); vel = (vmax * r) / ta; }
  else { d = vmax * (ta / 2) + vmax * (u - ta); vel = vmax; }
  return { d, k: vmax ? vel / vmax : 0 };
};

/**
 * Walk (or run) from standing to standing: idle before t0, accelerate, cruise, decelerate, idle after t1.
 * Returns { pose, dx } where dx is the distance moved (figure-height units: multiply by size * dir).
 */
export const locomote = (
  t: number,
  o: { t0: number; t1: number; dist: number; gait?: GaitOpts; seed?: number; rest?: (t: number) => Pose },
): { pose: Pose; dx: number } => {
  const g = o.gait ?? WALK;
  const { d, k } = travel(t, o.t0, o.t1, o.dist, g.duty && g.duty < 0.5 ? 0.3 : 0.45);
  const rest = o.rest ?? ((tt: number) => idle(tt, { seed: o.seed }));
  const moving = t > o.t0 && t < o.t1;
  if (!moving) return { pose: rest(t), dx: d };
  const w = ease.inOutSine(clamp(k * 1.6));
  return { pose: blend(rest(t), gait(d, g), w), dx: d };
};

// ------------------------------------------------------------------------------------------------
/** Shovel length (grip to blade tip) in figure units; hands hold it at s=0 (top, back hand) and s=HAND2 (front hand). */
export const SHOVEL = { length: 0.56, hand2: 0.13 };

/**
 * Digging cycle: anticipation (lift) -> thrust down (blade bites, impact at phase 0.24) -> lever ->
 * lift with the legs -> flick the dirt out (release at phase 0.70) -> recover. Hands are IK-locked to the
 * handle. Use digPhase(t) to sync dirt particles / sfx: impact at 0.24, release at 0.70.
 */
export const DIG_PERIOD = 1.9;
export const digPhase = (t: number, period = DIG_PERIOD, offset = 0) => frac((t + offset) / period);
export const dig = (t: number, o: { period?: number; offset?: number; tired?: number } = {}): Pose => {
  const P = o.period ?? DIG_PERIOD;
  const u = digPhase(t, P, o.offset ?? 0);
  const tired = o.tired ?? 0; // 0..1: slower, heavier, head lower
  const K = (torso: number, head: number, gx: number, gy: number, a: number, kn: number, fHip: number, bHip: number): PartialPose => ({
    torso, head, propX: gx, propY: gy, propA: a, propW: 1,
    fHip, fKn: kn, bHip, bKn: kn * 0.8,
    // feet stay pinned; bending the knees lowers the hip and the hip shifts back to balance the lean
    plant: 0, hipY: 0.425 - kn * 0.0017, hipX: -torso * 0.0011,
    fFootX: 0.11, fFootY: 0, fFootW: 1, bFootX: -0.1, bFootY: 0, bFootW: 1,
  });
  const keysU: { t: number; pose: PartialPose; ease?: Ease }[] = [
    { t: 0.0, pose: K(14, -4, 0.2, 0.62, 30, 12, 16, -10) },
    { t: 0.12, pose: K(10, -6, 0.17, 0.68, 26, 8, 15, -10), ease: ease.outSine }, // anticipation: rise
    { t: 0.24, pose: K(38, 6, 0.22, 0.5, 14, 30, 26, -14), ease: ease.inCubic }, // THRUST (impact)
    { t: 0.4, pose: K(44, 10, 0.15, 0.45, 34, 38, 24, -16), ease: ease.inOutQuad }, // lever
    { t: 0.62, pose: K(18, -4, 0.12, 0.6, 62, 14, 18, -10), ease: ease.inOutCubic }, // lift with legs
    { t: 0.72, pose: K(8, -14, 0.13, 0.72, 108, 8, 14, -8), ease: ease.outCubic }, // FLICK (release)
    { t: 1.0, pose: K(14, -4, 0.2, 0.62, 30, 12, 16, -10), ease: ease.inOutSine },
  ];
  let p = track(u, keysU.map((k) => ({ ...k, pose: { ...k.pose } })));
  // hands on the handle (IK); the renderer draws the shovel through the hands so it can never detach
  const top = alongProp(p, 0), low = alongProp(p, SHOVEL.hand2);
  p = { ...p, bHandX: top.x, bHandY: top.y, bHandW: 1, fHandX: low.x, fHandY: low.y, fHandW: 1 };
  if (tired) p = add(p, { head: 14 * tired, torso: 6 * tired });
  return p;
};

/** Where the shovel blade tip is (local units) for a dig pose: for dirt particles. */
export const shovelTip = (p: Pose) => alongProp(p, SHOVEL.length);

// ------------------------------------------------------------------------------------------------
/**
 * Rowing (sitting in a boat, facing forward = the figure's facing direction). One stroke per `period`.
 * The oar pivots on the gunwale (propX/propY) and passes through the hands; blade dips on the drive.
 * The seat is the ground point (anchor) so put the anchor on the boat seat.
 */
export const ROW_PERIOD = 2.4;
export const rowPhase = (t: number, period = ROW_PERIOD) => frac(t / period);
export const row = (t: number, o: { period?: number } = {}): Pose => {
  const u = rowPhase(t, o.period ?? ROW_PERIOD);
  // drive 0..0.42 (pull, blade in water), recovery 0.42..1 (reach forward, blade in air)
  const drive = u < 0.42;
  const s = drive ? ease.inOutSine(u / 0.42) : ease.inOutSine((u - 0.42) / 0.58);
  const lean = drive ? lerp(30, -14, s) : lerp(-14, 30, s);
  const hx = drive ? lerp(0.4, 0.13, s) : lerp(0.13, 0.4, s);
  const hy = drive ? 0.42 + 0.03 * Math.sin(Math.PI * s) : 0.37 + 0.02 * Math.sin(Math.PI * s);
  return pose({
    plant: 0, hipY: 0.02,
    torso: lean, head: -lean * 0.55 - 4,
    fHip: 78, fKn: 70, bHip: 74, bKn: 66,
    fFootX: 0.34, fFootY: -0.06, fFootW: 1, bFootX: 0.3, bFootY: -0.06, bFootW: 1,
    fHandX: hx, fHandY: hy, fHandW: 1, bHandX: hx - 0.03, bHandY: hy + 0.01, bHandW: 1,
    propX: 0.08, propY: 0.2, propA: 0, propW: 1, // oar pivot (oarlock)
  });
};

// ------------------------------------------------------------------------------------------------
/**
 * Climbing a ladder / rock wall in front of the figure (x = +0.16). Driven by the height climbed d:
 * hands and feet hold fixed rungs (spacing CLIMB.rung) while the body rises past them, then reach up.
 * Returns the pose; move the figure UP by d * size. Rungs sit at y = CLIMB.handHigh + k * CLIMB.rung (local, at d=0).
 */
export const CLIMB = { rung: 0.12, handHigh: 0.78, footHigh: 0.18, wallX: 0.16, duty: 0.62 };
export const climb = (d: number): Pose => {
  const { rung, handHigh, footHigh, wallX, duty } = CLIMB;
  const cyc = rung * 2; // body rises two rungs per cycle
  const p = frac(d / cyc);
  const limb = (q: number, high: number, x: number) => {
    const span = cyc * duty;
    if (q < duty) return { x, y: high - span * (q / duty) };
    const s = (q - duty) / (1 - duty);
    const es = ease.inOutCubic(s);
    return { x: x - 0.06 * Math.sin(Math.PI * s), y: high - span + (span) * es + 0.02 * Math.sin(Math.PI * s) };
  };
  // hold heights cycle every two rungs: front hand phase 0, back hand phase 0.5; feet opposite to hands
  const fh = limb(p, handHigh, wallX), bh = limb(frac(p + 0.5), handHigh, wallX - 0.01);
  const ff = limb(frac(p + 0.5), footHigh, wallX - 0.02), bf = limb(p, footHigh, wallX - 0.03);
  return pose({
    plant: 0, hipY: 0.42 + 0.012 * Math.sin(2 * TAU * p),
    torso: 4 + 2 * Math.sin(TAU * p), head: -12,
    fHandX: fh.x, fHandY: fh.y, fHandW: 1, bHandX: bh.x, bHandY: bh.y, bHandW: 1,
    fFootX: ff.x, fFootY: ff.y, fFootW: 1, bFootX: bf.x, bFootY: bf.y, bFootW: 1,
  });
};

// ------------------------------------------------------------------------------------------------
/**
 * Jump with anticipation, stretch on take-off, tuck in the air, squash on landing and recovery.
 * t0 = when the jump starts (crouch begins); dur = total seconds; height in figure units.
 * Returns { pose, air } where air (0..1) is the airborne progress (for shadows, sfx).
 */
export const jump = (t: number, o: { t0?: number; dur?: number; height?: number; forward?: number; rest?: (t: number) => Pose } = {}) => {
  const t0 = o.t0 ?? 0, D = o.dur ?? 1.3, h = o.height ?? 0.35;
  const rest = o.rest ?? ((tt: number) => idle(tt));
  const u = (t - t0) / D;
  if (u <= 0 || u >= 1) return { pose: rest(t), air: 0, dx: u >= 1 ? (o.forward ?? 0) : 0 };
  const crouch = POSES.crouch;
  const stretch = pose({ torso: -2, head: -12, fSh: 165, fEl: 6, bSh: 155, bEl: 8, fHip: 2, fKn: 0, bHip: -4, bKn: 2, squash: 1.12 });
  const tuck = pose({ torso: 6, head: -6, fSh: 140, fEl: 30, bSh: 130, bEl: 30, fHip: 55, fKn: 90, bHip: 35, bKn: 80 });
  const land = pose({ torso: 30, head: 4, fSh: 40, fEl: 20, bSh: 30, bEl: 20, fHip: 58, fKn: 100, bHip: 48, bKn: 95, squash: 0.86 });
  const A0 = 0.26, A1 = 0.72; // airborne window
  let p = track(u, [
    { t: 0, pose: rest(t0) },
    { t: 0.2, pose: crouch, ease: ease.inOutSine },
    { t: A0, pose: stretch, ease: ease.inQuad },
    { t: 0.5, pose: tuck, ease: ease.outQuad },
    { t: A1, pose: blend(stretch, POSES.stand, 0.6), ease: ease.inOutSine },
    { t: 0.8, pose: land, ease: ease.outQuad },
    { t: 1.0, pose: rest(t0 + D), ease: ease.outBack },
  ]);
  const air = progress(u, A0, A1);
  const inAir = u > A0 && u < A1;
  if (inAir) p = { ...p, lift: h * 4 * air * (1 - air) };
  const fwd = (o.forward ?? 0) * ease.inOutSine(progress(u, A0 - 0.04, A1 + 0.02));
  return { pose: p, air: inAir ? air : 0, dx: fwd };
};

// ------------------------------------------------------------------------------------------------
/** Sitting with head down, slow heavy breathing and an occasional sigh/head shake (giving up). */
export const giveUp = (t: number, o: { seed?: number } = {}): Pose => {
  const seed = o.seed ?? 2;
  const b = Math.sin((t / 4.4) * TAU + seed);
  const sigh = Math.max(0, Math.sin((t / 6) * TAU)) ** 6; // rare deep breath
  return add(POSES.sitDejected, {
    torso: 2 * b - 5 * sigh,
    head: 3 * b + 4 * fbm(t * 0.3, seed) - 8 * sigh,
    squash: 0.006 * b + 0.012 * sigh,
    fHandY: 0.01 * b, bHandY: 0.01 * b,
  });
};

/**
 * Standing relaxed (idle) with one hand resting on a shovel planted upright in the ground at (gripX, gripY)
 * (top of the handle). The shovel is drawn from the prop pose, so blending into dig() moves it smoothly.
 */
export const holdShovel = (t: number, o: { gripX?: number; gripY?: number; angle?: number; seed?: number } = {}): Pose => {
  const p = idle(t, { seed: o.seed });
  const gx = o.gripX ?? 0.24, gy = o.gripY ?? SHOVEL.length;
  return { ...p, propX: gx, propY: gy, propA: o.angle ?? -3, propW: 1, fHandX: gx, fHandY: gy - 0.01, fHandW: 1 };
};

/** Standing, exhausted: leaning on the shovel planted in the ground (front hand on top), heavy breathing. */
export const leanOnShovel = (t: number): Pose => {
  const b = Math.sin((t / 2.2) * TAU);
  const p = pose({
    torso: 20 + 3 * b, head: 26 + 4 * b, fHip: 12, fKn: 16, bHip: -8, bKn: 10,
    propX: 0.24, propY: 0.5, propA: 6, propW: 1,
    squash: 1 + 0.01 * b,
  });
  const top = alongProp(p, 0);
  return { ...p, fHandX: top.x, fHandY: top.y, fHandW: 1, bHandX: top.x - 0.02, bHandY: top.y + 0.03, bHandW: 1 };
};

/**
 * Victory: arms up, little bouncy hops with squash & stretch, head back. front=true gives the iconic
 * facing-camera V (render the figure with view="front").
 */
export const celebrate = (t: number, o: { hop?: number; period?: number; front?: boolean } = {}): Pose => {
  const P = o.period ?? 0.62;
  const u = frac(t / P);
  const hop = o.hop ?? 0.06;
  const air = u < 0.55 ? Math.sin((u / 0.55) * Math.PI) : 0;
  const squash = u >= 0.55 ? 1 - 0.09 * Math.sin(((u - 0.55) / 0.45) * Math.PI) : 1 + 0.05 * air;
  const arms = Math.sin(u * TAU);
  const front = !!o.front;
  return pose({
    ...(front ? POSES.victoryFront : POSES.armsUp),
    lift: hop * air,
    squash,
    fSh: (front ? 142 : 160) + 8 * arms, bSh: (front ? 142 : 148) + (front ? 8 : -8) * arms,
    fEl: 10 + 14 * (1 - air), bEl: 12 + 14 * (1 - air),
    fHip: (front ? 9 : 4) + (front ? 4 : 10) * air, fKn: 3 + (front ? 10 : 30) * air,
    bHip: (front ? 9 : -4) + (front ? 4 : 6) * air, bKn: 3 + (front ? 10 : 26) * air,
    head: -14 + 4 * Math.sin(u * TAU + 1),
  });
};

/** Pushing something heavy: leaning in, hands pinned on the surface at wallX, slow planted steps. */
export const push = (d: number, o: { wallX?: number; handY?: number } = {}): Pose => {
  const g = gait(d, { stride: 0.2, duty: 0.7, lift: 0.035, hipH: 0.375, bob: 0.006, lean: 42, armSwing: 0, elbow: 20 });
  const strain = Math.sin(d * 18) * 0.004;
  return {
    ...g,
    head: -16,
    fHandX: (o.wallX ?? 0.42) + strain, fHandY: o.handY ?? 0.48, fHandW: 1,
    bHandX: (o.wallX ?? 0.42) - 0.015, bHandY: (o.handY ?? 0.48) + 0.05, bHandW: 1,
  };
};

/** Point at something: arm rises with a springy overshoot at t0, then holds with a tiny settle. */
export const pointAt = (t: number, o: { t0?: number; angle?: number; rest?: (t: number) => Pose } = {}): Pose => {
  const rest = o.rest ?? ((tt: number) => idle(tt));
  const base = rest(t);
  const t0 = o.t0 ?? 0;
  const u = Math.max(0, t - t0);
  // damped spring (overshoot ~8%) for the shoulder, elbow straightens a bit later (follow-through)
  const k = u <= 0 ? 0 : 1 - Math.exp(-6 * u) * Math.cos(9 * u);
  const k2 = u <= 0.08 ? 0 : 1 - Math.exp(-6 * (u - 0.08)) * Math.cos(9 * (u - 0.08));
  return { ...base, fSh: lerp(base.fSh, o.angle ?? 100, k), fEl: lerp(base.fEl, 2, k2), torso: base.torso - 3 * k, head: base.head - 5 * k };
};

/** Kneel down in front of something and lift/open it (treasure chest lid at local x lidX, height lidY). */
export const openLid = (t: number, o: { t0?: number; lidX?: number; lidY?: number; rise?: number } = {}): Pose => {
  const t0 = o.t0 ?? 0;
  const k = ease.inOutCubic(progress(t, t0, t0 + 0.9));
  const lidX = o.lidX ?? 0.38, lidY = o.lidY ?? 0.24;
  const rise = (o.rise ?? 0.22) * ease.inOutCubic(progress(t, t0 + 0.9, t0 + 1.7));
  const b = Math.sin((t / 3) * TAU);
  const p = blend(idle(t), POSES.kneel, k);
  return { ...p, torso: lerp(p.torso, 45, k) - 20 * ease.inOutCubic(progress(t, t0 + 0.9, t0 + 1.7)) + b, head: lerp(p.head, -6, k), fHandX: lidX, fHandY: lidY + rise, fHandW: k, bHandX: lidX - 0.04, bHandY: lidY + rise, bHandW: k };
};

export { BODY };
