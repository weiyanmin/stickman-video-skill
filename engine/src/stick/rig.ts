// The stick-figure RIG: a pose is a flat record of numbers (joint angles in degrees + a few body values),
// so ANY two poses can be blended, eased, sprung, lagged or layered. Forward kinematics turns a pose into
// joint positions; two-bone inverse kinematics (IK) can pin hands/feet to targets (shovel handle, ladder
// rung, the ground during a walk) so they never slide or detach.
//
// Local space: units of FIGURE HEIGHT (1 = full height), x = FORWARD (the way the figure faces),
// y = UP, origin = the ground point under the figure. Angles (degrees):
//   torso      lean of the spine from vertical, + = forward
//   head       head tilt relative to the spine, + = nod forward/down
//   fSh / bSh  front / back upper arm, from straight DOWN, + = swing forward (180 = straight up)
//   fEl / bEl  elbow bend, + = forearm folds forward/up
//   fHip/bHip  front / back thigh, from straight down, + = forward
//   fKn / bKn  knee bend, + = shin folds backward (a real knee)
//   rot        whole-body rotation around the hip, + = tip forward (falls, tumbles, lying down)
//   squash     1 = normal, 0.8 = squashed (landing), 1.15 = stretched (take-off). Volume is preserved.
// Hip height: plant=1 puts the lowest foot/knee exactly on the ground automatically (natural bob in a
// walk for free); plant=0 uses hipY (sitting, hanging, IK feet). lift = extra height (jumps).
// IK: fHandX/fHandY + fHandW (0..1 weight) etc. Targets are in local space (relative to the ground point).
// "f" limbs are the near side (drawn bright, in front); "b" limbs are the far side (drawn dimmer, behind).

import { clamp, deg, lerp, rad, type Ease, ease, progress } from "./math";

export const POSE_KEYS = [
  "hipX", "hipY", "plant", "lift", "rot", "squash",
  "torso", "head",
  "fSh", "fEl", "bSh", "bEl",
  "fHip", "fKn", "bHip", "bKn",
  "fHandX", "fHandY", "fHandW", "bHandX", "bHandY", "bHandW",
  "fFootX", "fFootY", "fFootW", "bFootX", "bFootY", "bFootW",
  "propX", "propY", "propA", "propW",
  "blink", "look",
] as const;
export type PoseKey = (typeof POSE_KEYS)[number];
export type Pose = Record<PoseKey, number>;
export type PartialPose = Partial<Pose>;

export const BASE_POSE: Pose = {
  hipX: 0, hipY: 0.43, plant: 1, lift: 0, rot: 0, squash: 1,
  torso: 2, head: 0,
  fSh: 6, fEl: 10, bSh: -4, bEl: 8,
  fHip: 3, fKn: 4, bHip: -3, bKn: 4,
  fHandX: 0, fHandY: 0, fHandW: 0, bHandX: 0, bHandY: 0, bHandW: 0,
  fFootX: 0, fFootY: 0, fFootW: 0, bFootX: 0, bFootY: 0, bFootW: 0,
  propX: 0, propY: 0, propA: 0, propW: 0,
  blink: 0, look: 0,
};

/** Fill missing keys from the base standing pose. */
export const pose = (p: PartialPose = {}): Pose => ({ ...BASE_POSE, ...p });

/** Body proportions (fractions of figure height). */
export const BODY = {
  headR: 0.085,
  neck: 0.035,
  torso: 0.29,
  upperArm: 0.155,
  forearm: 0.15,
  thigh: 0.215,
  shin: 0.215,
};

/** Blend two poses: k = 0 -> a, 1 -> b. k may overshoot (springs) - that is intended. */
export const blend = (a: Pose, b: Pose, k: number): Pose => {
  const out = {} as Pose;
  for (const key of POSE_KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
};
/** Add offsets on top of a pose (layering: breathing, looking, shaking...). */
export const add = (a: Pose, d: PartialPose, k = 1): Pose => {
  const out = { ...a };
  for (const key in d) out[key as PoseKey] += (d[key as PoseKey] ?? 0) * k;
  return out;
};
/** Override some keys. */
export const set = (a: Pose, d: PartialPose): Pose => ({ ...a, ...d });

export type PoseKeyframe = { t: number; pose: Pose | PartialPose; ease?: Ease };
/**
 * Pose track: smooth interpolation through key poses. t is in SECONDS (scene-relative).
 * Each key's `ease` shapes the move INTO that key (default inOutCubic = natural accel/decel).
 * Use ease.outBack for snappy arrivals that settle, ease.inBack for anticipation.
 */
export const track = (t: number, ks: PoseKeyframe[]): Pose => {
  const P = ks.map((k) => ({ ...k, pose: pose(k.pose as PartialPose) }));
  if (t <= P[0].t) return P[0].pose;
  for (let i = 1; i < P.length; i++) {
    if (t <= P[i].t) return blend(P[i - 1].pose, P[i].pose, (P[i].ease ?? ease.inOutCubic)(progress(t, P[i - 1].t, P[i].t)));
  }
  return P[P.length - 1].pose;
};

export type Clip = (t: number) => Pose;

/**
 * OVERLAPPING ACTION / FOLLOW-THROUGH: sample different joints slightly in the past, so the head and
 * forearms trail the body and settle after it stops (instead of everything moving rigidly at once).
 * lag values are in seconds.
 */
export const DEFAULT_LAG: Partial<Record<PoseKey, number>> = {
  head: 0.09, fSh: 0.03, bSh: 0.04, fEl: 0.08, bEl: 0.09, torso: 0.015, look: 0.12,
};
export const lagged = (clip: Clip, t: number, lag: Partial<Record<PoseKey, number>> = DEFAULT_LAG): Pose => {
  const base = clip(t);
  const cache = new Map<number, Pose>();
  for (const key in lag) {
    const d = lag[key as PoseKey] ?? 0;
    if (!d) continue;
    if (!cache.has(d)) cache.set(d, clip(Math.max(0, t - d)));
    base[key as PoseKey] = cache.get(d)![key as PoseKey];
  }
  return base;
};

/** Cross-fade from clip A to clip B starting at t0 over `dur` seconds (eased), e.g. walk -> idle. */
export const mix = (a: Clip, b: Clip, t: number, t0: number, dur = 0.5, e: Ease = ease.inOutCubic): Pose => {
  const k = e(progress(t, t0, t0 + dur));
  if (k <= 0) return a(t);
  if (k >= 1) return b(t);
  return blend(a(t), b(t), k);
};

// ---------------------------------------------------------------------------------------------
// Kinematics
export type V = { x: number; y: number };
const v = (x: number, y: number): V => ({ x, y });
/** Direction of a limb at angle a (deg from straight down, + forward). */
const down = (a: number): V => v(Math.sin(rad(a)), -Math.cos(rad(a)));
/** Direction of the spine at lean a (deg from straight up, + forward). */
const up = (a: number): V => v(Math.sin(rad(a)), Math.cos(rad(a)));
const addv = (p: V, d: V, s: number): V => v(p.x + d.x * s, p.y + d.y * s);
/** Angle (deg from straight down, + forward) of the vector p->q. */
const angleDown = (p: V, q: V) => deg(Math.atan2(q.x - p.x, -(q.y - p.y)));

/**
 * Two-bone IK. Returns [upperAngle, bendAngle] in this rig's convention.
 * knee=true: joint points forward (legs). knee=false: joint points back/down (arms).
 */
export const ik2 = (root: V, target: V, a: number, b: number, knee: boolean): [number, number] => {
  const dx = target.x - root.x, dy = target.y - root.y;
  const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const base = angleDown(root, target);
  const alpha = deg(Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)));
  const upper = knee ? base + alpha : base - alpha;
  const j = addv(root, down(upper), a);
  // aim the lower bone at the target pulled onto the reachable circle (the limb never stretches or detaches)
  const len = Math.hypot(dx, dy);
  const u = len > 1e-6 ? v(dx / len, dy / len) : v(0, -1);
  const lower = angleDown(j, v(root.x + u.x * d, root.y + u.y * d));
  return knee ? [upper, upper - lower] : [upper, lower - upper];
};

export type Skeleton = {
  hip: V; neck: V; headC: V; headAngle: number;
  fElbow: V; fHand: V; bElbow: V; bHand: V;
  fKnee: V; fFoot: V; bKnee: V; bFoot: V;
  prop: { x: number; y: number; a: number; w: number };
  blink: number; look: number;
};

/** Pose -> joint positions in local space (y up, units of figure height). */
export const solve = (p: Pose): Skeleton => {
  const B = BODY;
  // 1) hip height: auto-ground from the leg angles (lowest foot or knee touches y=0), or explicit hipY
  const leg = (hipA: number, kn: number) => {
    const k = addv(v(0, 0), down(hipA), B.thigh);
    const f = addv(k, down(hipA - kn), B.shin);
    return Math.min(k.y, f.y);
  };
  const groundH = -Math.min(leg(p.fHip, p.fKn), leg(p.bHip, p.bKn));
  const hip = v(p.hipX, lerp(p.hipY, groundH, clamp(p.plant)) + p.lift);
  const neck = addv(hip, up(p.torso), B.torso);
  const headAngle = p.torso + p.head;
  const headBase = addv(neck, up(headAngle), B.neck);
  const headC = addv(headBase, up(headAngle), B.headR);

  // 2) arms (FK, then blend toward IK targets)
  const arm = (sh: number, el: number, tx: number, ty: number, w: number) => {
    let s = sh, e = el;
    if (w > 0) {
      const [is, ie] = ik2(neck, v(tx, ty), B.upperArm, B.forearm, false);
      s = lerp(sh, unwrapNear(is, sh), clamp(w));
      e = lerp(el, unwrapNear(ie, el), clamp(w));
    }
    const elbow = addv(neck, down(s), B.upperArm);
    const hand = addv(elbow, down(s + e), B.forearm);
    return { elbow, hand };
  };
  const legs = (h: number, k: number, tx: number, ty: number, w: number) => {
    let a = h, b = k;
    if (w > 0) {
      const [ia, ib] = ik2(hip, v(tx, ty), B.thigh, B.shin, true);
      a = lerp(h, unwrapNear(ia, h), clamp(w));
      b = lerp(k, unwrapNear(ib, k), clamp(w));
    }
    const knee = addv(hip, down(a), B.thigh);
    const foot = addv(knee, down(a - b), B.shin);
    return { knee, foot };
  };
  const fa = arm(p.fSh, p.fEl, p.fHandX, p.fHandY, p.fHandW);
  const ba = arm(p.bSh, p.bEl, p.bHandX, p.bHandY, p.bHandW);
  const fl = legs(p.fHip, p.fKn, p.fFootX, p.fFootY, p.fFootW);
  const bl = legs(p.bHip, p.bKn, p.bFootX, p.bFootY, p.bFootW);

  let sk: Skeleton = {
    hip, neck, headC, headAngle,
    fElbow: fa.elbow, fHand: fa.hand, bElbow: ba.elbow, bHand: ba.hand,
    fKnee: fl.knee, fFoot: fl.foot, bKnee: bl.knee, bFoot: bl.foot,
    prop: { x: p.propX, y: p.propY, a: p.propA, w: p.propW },
    blink: p.blink, look: p.look,
  };
  // 3) whole-body rotation around the hip (props rotate with the body)
  if (p.rot) {
    const r = rad(-p.rot); // + rot tips forward = clockwise when facing right (y up)
    const c = Math.cos(r), s = Math.sin(r);
    const R = (q: V): V => v(hip.x + (q.x - hip.x) * c - (q.y - hip.y) * s, hip.y + (q.x - hip.x) * s + (q.y - hip.y) * c);
    const pr = R(v(p.propX, p.propY));
    sk = {
      ...sk, neck: R(sk.neck), headC: R(sk.headC), headAngle: sk.headAngle + p.rot,
      fElbow: R(sk.fElbow), fHand: R(sk.fHand), bElbow: R(sk.bElbow), bHand: R(sk.bHand),
      fKnee: R(sk.fKnee), fFoot: R(sk.fFoot), bKnee: R(sk.bKnee), bFoot: R(sk.bFoot),
      prop: { ...sk.prop, x: pr.x, y: pr.y, a: sk.prop.a + p.rot },
    };
  }
  // 4) squash & stretch about the ground point (volume preserving)
  if (p.squash !== 1) {
    const sy = p.squash, sx = 1 / Math.sqrt(Math.max(0.2, p.squash));
    const S = (q: V): V => v(q.x * sx, q.y * sy);
    sk = {
      ...sk, hip: S(sk.hip), neck: S(sk.neck), headC: S(sk.headC),
      fElbow: S(sk.fElbow), fHand: S(sk.fHand), bElbow: S(sk.bElbow), bHand: S(sk.bHand),
      fKnee: S(sk.fKnee), fFoot: S(sk.fFoot), bKnee: S(sk.bKnee), bFoot: S(sk.bFoot),
      prop: { ...sk.prop, ...S(v(sk.prop.x, sk.prop.y)) },
    };
  }
  return sk;
};

/** Pick the equivalent of angle a (±360) closest to ref, so blending never spins the long way round. */
const unwrapNear = (a: number, ref: number) => {
  let x = a;
  while (x - ref > 180) x -= 360;
  while (x - ref < -180) x += 360;
  return x;
};

/** Point along a held prop (shovel/oar/stick): grip at (propX, propY), pointing at propA (deg from down, + forward), s = distance from grip. */
export const alongProp = (p: Pose, s: number): V => addv(v(p.propX, p.propY), down(p.propA), s);

/** Shoulder (neck base) position of a pose before IK, useful to place props within reach. */
export const shoulderOf = (p: Pose): V => solve({ ...p, rot: 0, squash: 1 }).neck;
export const hipOf = (p: Pose): V => solve({ ...p, rot: 0, squash: 1 }).hip;
