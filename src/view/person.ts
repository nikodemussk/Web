import type { Object3D } from 'three';
import type { Models } from './models.ts';
import { blinks, clamp, follow, mix, turn, type Moment } from './motion.ts';
import { STANCES, type Pose } from './pose.ts';
import { createRig, SIDES, surfaceOf, type Rig } from './rig.ts';
import type { Coat } from './surface.ts';

const BODY = [
  'all', 'hip', 'body', 'head', 'legUpperA', 'legUpperB', 'legLowerA', 'legLowerB',
  'armUpperA', 'armUpperB', 'armLowerA', 'armLowerB', 'handA', 'handB', 'eyeA', 'eyeB',
] as const;
export const GUEST_JOINTS = [...BODY, 'lidA', 'lidB', 'browA', 'browB', 'prop'] as const;
export const ZOMBIE_JOINTS = [...BODY, 'jaw'] as const;

const GUEST_LOOKS = ['influencer', 'tycoon', 'date'] as const;
const ZOMBIE_LOOKS = ['critic', 'madame', 'glutton'] as const;

/** Which of the three looks someone has follows from the id. */
export const lookOf = (kind: 'human' | 'zombie', id: number): (typeof GUEST_LOOKS)[number] | (typeof ZOMBIE_LOOKS)[number] =>
  (kind === 'human' ? GUEST_LOOKS[id % GUEST_LOOKS.length] : ZOMBIE_LOOKS[id % ZOMBIE_LOOKS.length]) ?? 'critic';

interface Act {
  readonly pose: Pose;
  /** 0 stands still, 1 walks. */
  readonly pace: number;
  /** Where in the step cycle the legs are, in radians. */
  readonly phase: number;
  /** 0 calm, 1 out of patience. */
  readonly unrest: number;
}
/** Moves the joints of one body. */
type Animate = (act: Act, now: Moment) => void;
type BodyRig = Rig<(typeof BODY)[number]>;

const STAND = 0.82;
const SIT = 0.8;

function moveLegs({ joint }: BodyRig, { pose, pace, phase }: Act, share: number): void {
  const seated = STANCES[pose].legs === 'stool';
  joint('hip').position.y = mix(joint('hip').position.y, seated ? SIT : STAND - 0.015 * pace * Math.abs(Math.sin(phase)), share);
  for (const { at, sign } of SIDES) {
    const swing = Math.sin(phase) * sign;
    const knee = Math.max(0, Math.cos(phase) * sign) * 0.8 * pace;
    turn(joint(`legUpper${at}`), seated ? [-1.4, 0, sign * 0.12] : [-swing * 0.5 * pace, 0, sign * 0.03], share);
    turn(joint(`legLower${at}`), [seated ? 1.35 : knee, 0, 0], share);
  }
}

function moveArms({ joint }: BodyRig, { pose, pace, phase, unrest }: Act, now: Moment): void {
  const { arm, shake } = STANCES[pose];
  const share = follow(8, now);
  for (const { at, sign } of SIDES) {
    const wave = Math.sin(now.time * shake.speed * (1 + unrest) + (sign > 0 ? Math.PI : 0)) * shake.by * (1 + 2 * unrest);
    const swing = Math.sin(phase) * sign * 0.3 * pace;
    turn(joint(`armUpper${at}`), [arm.lift + swing + wave * 0.6, 0, sign * arm.out], share);
    turn(joint(`armLower${at}`), [arm.bend + wave, 0, -sign * arm.inward], share);
    turn(joint(`hand${at}`), [arm.wrist, 0, 0], share);
  }
}

function moveTrunk({ joint }: BodyRig, { pose, pace, phase, unrest }: Act, now: Moment): void {
  const { lean, nod, shake } = STANCES[pose];
  const { time } = now;
  const share = follow(7, now);
  const wave = Math.sin(time * shake.speed) * shake.by;
  const sway = Math.sin(phase) * pace;
  turn(joint('hip'), [lean + wave * 0.2, 0.1 * sway, 0.05 * sway], share);
  turn(joint('head'), [nod + wave * 0.4, Math.sin(time * 0.6) * 0.15 + wave * (0.6 + unrest), Math.sin(time * 0.7) * 0.04 + 0.05 * sway], share);
}

function moveEyes({ joint }: BodyRig, now: Moment): void {
  const glance = Math.sin(Math.floor(now.time * 0.8) * 12.9) * 0.22;
  for (const { at, sign } of SIDES) turn(joint(`eye${at}`), [0.12, glance - sign * 0.05, 0], follow(14, now));
}

const moveBody = (rig: BodyRig, act: Act, now: Moment): void => {
  moveLegs(rig, act, follow(12, now));
  moveArms(rig, act, now);
  moveTrunk(rig, act, now);
  moveEyes(rig, now);
};

const BROW_REST = 0.192;
const ALARMED = 0.75;

function faceOf({ pose, unrest }: Act, { time }: Moment): 'calm' | 'open' | 'sick' {
  const { face } = STANCES[pose];
  if (face === 'chewing') return Math.sin(time * 13) > 0 ? 'open' : 'calm';
  return face === 'calm' && unrest > ALARMED ? 'open' : face;
}

function animateGuest(rig: Rig<(typeof GUEST_JOINTS)[number]>, id: number): Animate {
  const faces = { calm: 'face-calm', open: 'face-open', sick: 'face-sick' } as const;
  const switchable = Object.values(faces);
  return (act, now) => {
    moveBody(rig, act, now);
    const { lids, brows } = STANCES[act.pose];
    const shown = faces[faceOf(act, now)];
    for (const mesh of rig.meshes) mesh.visible = surfaceOf(mesh) === shown || !switchable.some((name) => name === surfaceOf(mesh));
    const share = follow(12, now);
    const frown = brows.tilt + 0.3 * act.unrest;
    for (const { at, sign } of SIDES) {
      turn(rig.joint(`lid${at}`), [blinks(now.time, id) ? 1.2 : lids, 0, 0], follow(30, now));
      turn(rig.joint(`brow${at}`), [0, 0, sign * frown], share);
      rig.joint(`brow${at}`).position.y = mix(rig.joint(`brow${at}`).position.y, BROW_REST + brows.up, share);
    }
    rig.joint('prop').scale.setScalar(act.pose === 'walk' || act.pose === 'sit' ? 1 : 0.001);
  };
}

const animateZombie = (rig: Rig<(typeof ZOMBIE_JOINTS)[number]>): Animate => (act, now) => {
  moveBody(rig, act, now);
  const rage = act.pose === 'hunt' ? 1 : act.unrest * 0.6;
  const bite = act.pose === 'eat' ? 0.18 + 0.2 * Math.sin(now.time * 20) : rage * (0.2 + 0.12 * Math.sin(now.time * 3.1));
  turn(rig.joint('jaw'), [0.16 + 0.1 * Math.sin(now.time * 1.3) + bite, 0, 0], follow(20, now));
};

export interface Person { readonly root: Object3D; readonly meshes: Rig<string>['meshes']; readonly animate: Animate }

export function createPerson(models: Models, { kind, id }: { kind: 'human' | 'zombie'; id: number }, coat: Coat): Person {
  const file = lookOf(kind, id);
  if (kind === 'human') {
    const rig = createRig(file, models, { joints: GUEST_JOINTS, coat });
    return { root: rig.root, meshes: rig.meshes, animate: animateGuest(rig, id) };
  }
  const rig = createRig(file, models, { joints: ZOMBIE_JOINTS, coat });
  return { root: rig.root, meshes: rig.meshes, animate: animateZombie(rig) };
}

/** Green skin, yellow eyes and a red stare. `share` 0 is a healthy human, 1 is a zombie. */
export function sicken({ tint, amount, glow }: Coat, share: number, rage: number): void {
  tint.value.setRGB(0.2, 0.3, 0.09);
  amount.value = clamp(share);
  glow.value.setRGB(2.6, 0.35, 0.05).multiplyScalar(rage);
}
