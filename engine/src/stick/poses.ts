// Pose library: static key poses to blend between with track()/blend()/mix(). All are partial poses
// (missing keys come from the standing pose). Angles follow the rig convention in rig.ts.
import { pose, type Pose } from "./rig";

export const POSES = {
  /** Relaxed standing. */
  stand: pose({}),
  /** Standing tall, chest up, arms slightly out (confident). */
  proud: pose({ torso: -3, head: -6, fSh: 14, fEl: 6, bSh: -12, bEl: 6 }),
  /** Anticipation crouch before a jump or effort. */
  crouch: pose({ torso: 28, head: -10, fHip: 62, fKn: 105, bHip: 50, bKn: 100, fSh: -45, fEl: 20, bSh: -55, bEl: 20, squash: 0.95 }),
  /** Both arms thrown up in a V (victory). */
  armsUp: pose({ torso: -4, head: -14, fSh: 165, fEl: 8, bSh: 150, bEl: 12, fHip: 6, bHip: -6 }),
  /** Front view (use view="front"): arms spread in a V, feet apart, head up. */
  victoryFront: pose({ torso: 0, head: -10, fSh: 145, fEl: 10, bSh: 145, bEl: 10, fHip: 9, fKn: 3, bHip: 9, bKn: 3 }),
  /** Front view: standing, arms relaxed at the sides. */
  standFront: pose({ torso: 0, head: 0, fSh: 8, fEl: 6, bSh: 8, bEl: 6, fHip: 5, fKn: 2, bHip: 5, bKn: 2 }),
  /** Fists up, elbows bent (yes!). */
  fistPump: pose({ torso: -2, head: -10, fSh: 120, fEl: 95, bSh: -10, bEl: 30 }),
  /** Pointing forward and a little up. */
  point: pose({ torso: 0, head: -4, fSh: 100, fEl: 2, bSh: -6, bEl: 12 }),
  /** Shrug: elbows bent out, palms up. */
  shrug: pose({ torso: -2, head: 8, fSh: 20, fEl: 95, bSh: 15, bEl: 95 }),
  /** Hand on chin, thinking. */
  think: pose({ torso: 2, head: -8, fSh: 30, fEl: 150, bSh: 25, bEl: 75 }),
  /** Looking up at something high. */
  lookUp: pose({ torso: -6, head: -32, fSh: 2, bSh: -6 }),
  /** Tired: slumped shoulders, head down, arms hanging. */
  tired: pose({ torso: 18, head: 30, fSh: 2, fEl: 4, bSh: 0, bEl: 4, fKn: 10, bKn: 10 }),
  /** Sitting on the ground, knees up, forearms on the knees, head bowed (giving up). */
  sitDejected: pose({
    // the ground point (anchor) is under the FEET, the hip sits 0.24 behind it: standing up from here
    // just moves the hip forward over the feet (no sliding)
    plant: 0, hipY: 0.05, hipX: -0.24, torso: 14, head: 58,
    fFootX: 0.01, fFootY: 0.0, fFootW: 1, bFootX: -0.03, bFootY: 0.0, bFootW: 1,
    fHandX: 0.03, fHandY: 0.15, fHandW: 1, bHandX: 0.0, bHandY: 0.16, bHandW: 1,
  }),
  /** Sitting upright on the ground, hands behind. */
  sit: pose({
    plant: 0, hipY: 0.06, torso: -8, head: -4, fHip: 100, fKn: 70, bHip: 95, bKn: 60,
    fFootX: 0.34, fFootY: 0.0, fFootW: 1, bFootX: 0.3, bFootY: 0.0, bFootW: 1,
    fSh: -28, fEl: 0, bSh: -35, bEl: 0,
  }),
  /** On one knee (front foot planted, back knee on the ground). */
  kneel: pose({ torso: 10, head: 6, fHip: 85, fKn: 90, bHip: -10, bKn: 100, fSh: 10, fEl: 20, bSh: -5, bEl: 15 }),
  /** Both knees on the ground, sitting back on heels. */
  kneelBoth: pose({ torso: 8, head: 10, fHip: 30, fKn: 155, bHip: 26, bKn: 155, fSh: 8, bSh: 2 }),
  /** Head in hands (despair), standing bent. */
  headInHands: pose({ torso: 22, head: 30, fSh: 120, fEl: 135, bSh: 112, bEl: 140, fKn: 12, bKn: 12 }),
  /** Leaning into a push. */
  push: pose({ torso: 38, head: -18, fSh: 85, fEl: 25, bSh: 78, bEl: 30, fHip: 25, fKn: 30, bHip: -30, bKn: 8 }),
  /** Reaching forward (to grab / open). */
  reach: pose({ torso: 22, head: -6, fSh: 82, fEl: 6, bSh: 70, bEl: 10, fHip: 18, fKn: 16, bHip: -12, bKn: 10 }),
  /** Lying flat on the back (exhausted). */
  lieBack: pose({ plant: 0, hipY: 0.03, rot: -90, torso: 0, head: -6, fSh: 160, fEl: 20, bSh: 175, bEl: 30, fHip: 4, fKn: 10, bHip: -2, bKn: 25 }),
} satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;
