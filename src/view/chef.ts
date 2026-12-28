import * as THREE from 'three';
import type { Point } from '../data/kitchen.ts';
import { growFur } from './fur.ts';
import { CHEF_JOINTS, createGait, HEAD_SIZE, type ChefRig, type Gait, type Performance } from './gait.ts';
import { createHat } from './hat.ts';
import { isSkinned, type Models } from './models.ts';
import { between, blinks, follow, mix, turn, type Moment } from './motion.ts';
import { createRat } from './rat.ts';
import { createRig, SIDES, surfaceOf } from './rig.ts';
import { createCoat } from './surface.ts';

const HOLD = { y: 1.17, z: 0.44 };

function moveBody({ joint }: ChefRig, { pace, phase, yank, wobble, load }: Gait): void {
  const swing = Math.sin(phase);
  const stagger = Math.sin(phase * 0.5 + 1) * 0.13 * wobble * pace;
  joint('all').position.y = Math.abs(Math.cos(phase)) * 0.022 * pace;
  joint('body').rotation.set(pace * 0.1 - yank * 0.05 - load * 0.17, 0, swing * (0.05 + load * 0.05) * pace + stagger);
  joint('apron').rotation.x = -Math.abs(swing) * 0.27 * pace;
  for (const { at, sign } of SIDES) {
    joint(`legUpper${at}`).rotation.x = -sign * swing * 0.62 * pace;
    joint(`legLower${at}`).rotation.x = Math.max(0, Math.cos(phase) * sign) * 0.95 * pace;
  }
}

function moveArms({ joint }: ChefRig, { pace, phase, yank, holding, wobble, load }: Gait, now: Moment): void {
  const share = follow(18, now);
  const flail = 0.35 * wobble * pace * Math.abs(Math.sin(phase));
  for (const { at, sign } of SIDES) {
    const swing = Math.sin(phase) * sign * 0.45 * pace;
    if (load > 0.1) {
      turn(joint(`armUpper${at}`), [-0.95, 0, sign * 0.3], share);
      turn(joint(`armLower${at}`), [-0.5, 0, 0], share);
      continue;
    }
    const upper = holding ? -0.62 - yank * 0.5 : swing - 0.08 - yank * 1.1;
    const lower = holding ? -1.02 : -0.28 - pace * 0.3 - yank * 0.5;
    turn(joint(`armUpper${at}`), [upper, 0, sign * (holding ? 0.02 : 0.13 + flail)], share);
    turn(joint(`armLower${at}`), [lower, 0, holding ? -sign * 0.38 : 0], share);
  }
}

function moveHead({ joint }: ChefRig, { pull, yank, pace }: Gait, now: Moment): void {
  const { time } = now;
  joint('head').rotation.set(-pull.ahead * 0.05 - yank * 0.28 + Math.sin(time * 1.1) * 0.012, pull.right * 0.28, -pull.right * 0.16);
  const alarm = Math.max(yank, pace * 0.4);
  const glance = Math.sin(Math.floor(time * 0.7) * 12.9) * 0.2 + pull.right * 0.35;
  joint('brows').position.y = mix(joint('brows').position.y, alarm * 0.008, follow(20, now));
  for (const { at, sign } of SIDES) {
    turn(joint(`lid${at}`), [blinks(time, 1.1) ? 1.2 : -0.62 - alarm * 0.25, 0, 0], follow(40, now));
    turn(joint(`eye${at}`), [0.1 - yank * 0.5, glance - sign * 0.05, 0], follow(14, now));
  }
}

export interface Chef {
  readonly root: THREE.Object3D;
  /** Where the hands hold a dish. */
  readonly hands: THREE.Object3D;
  readonly setShells: (count: number) => void;
  readonly update: (frame: Performance & { readonly alpha: number }, now: Moment) => void;
}

function dress(rig: ChefRig): { shells: (count: number) => void } {
  const setters: ((count: number) => void)[] = [];
  for (const mesh of rig.meshes) {
    if (surfaceOf(mesh) !== 'fur' || !isSkinned(mesh)) continue;
    const fur = growFur(mesh);
    mesh.visible = false;
    mesh.parent?.add(fur.mesh);
    setters.push(fur.setShells);
  }
  return { shells: (count) => setters.forEach((set) => set(count)) };
}

/** The head chef with the rat in his hat. */
export function createChef(models: Models): Chef {
  const rig = createRig('chef', models, { joints: CHEF_JOINTS, coat: createCoat('skin') });
  const { root, joint } = rig;
  const { shells } = dress(rig);
  const moveHat = createHat(rig);
  const moveRat = createRat(rig);
  const measure = createGait(root);
  const hands = new THREE.Object3D();
  hands.position.set(0, HOLD.y, HOLD.z);
  joint('body').add(hands);
  joint('head').scale.setScalar(HEAD_SIZE);
  return {
    root, hands, setShells: shells,
    update(frame, now) {
      const at: Point = between(frame.prev.chef.at, frame.next.chef.at, frame.alpha);
      root.position.set(at.x, 0, at.z);
      const gait = measure(frame, now);
      moveBody(rig, gait);
      moveArms(rig, gait, now);
      moveHead(rig, gait, now);
      moveHat(gait, now);
      moveRat(gait, now);
      const hurt = frame.next.chef.safeFor;
      root.visible = hurt <= 0 || Math.sin(now.time * 38) > -0.35;
    },
  };
}
