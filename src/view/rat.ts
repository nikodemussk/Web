import { Vector3, type Object3D } from 'three';
import type { ChefRig, Gait } from './gait.ts';
import { blinks, follow, turn, type Moment } from './motion.ts';
import { SIDES } from './rig.ts';

const UP = new Vector3(0, 1, 0);
/** Where the rat stands in the hair, in head space, and how large it is there. */
const PLACE = new Vector3(0, 0.25, 0.01);
const SIZE = 0.5;
const ARM_THICKNESS = 0.13;

/** Lays a part of length 1 between two points. */
function stretch(part: Object3D, { from, to, thickness }: { from: Vector3; to: Vector3; thickness: number }): void {
  const along = to.clone().sub(from);
  const length = Math.max(0.001, along.length());
  part.position.copy(from).addScaledVector(along, 0.5);
  part.scale.set(thickness, length, thickness);
  part.quaternion.setFromUnitVectors(UP, along.divideScalar(length));
}

/** The paw on the side of the turn pulls its tuft up and out. */
function pullHair({ joint }: ChefRig, { pull, yank, pace, phase }: Gait): void {
  const rat = joint('rat');
  for (const { at, sign } of SIDES) {
    const effort = Math.max(0, sign * pull.right) + 0.5 * Math.max(0, pull.ahead) + yank + 0.25 * Math.abs(Math.sin(phase + (sign > 0 ? 0 : 1.57))) * pace;
    const paw = new Vector3(sign * (0.088 + effort * 0.014), 0.37 + effort * 0.055, 0.085 - effort * 0.02);
    const shoulder = new Vector3(sign * 0.1, 0.47, 0.045).multiplyScalar(SIZE).applyEuler(rat.rotation).add(rat.position);
    stretch(joint(`ratArm${at}`), { from: shoulder, to: paw, thickness: ARM_THICKNESS });
    stretch(joint(`tuft${at}`), { from: new Vector3(sign * 0.062, 0.235, 0.06), to: paw, thickness: 1.4 });
    joint(`ratPaw${at}`).position.copy(paw);
    joint(`ratPaw${at}`).rotation.set(0.5, -sign * 0.7, -sign * 0.5);
    joint(`ratPaw${at}`).scale.setScalar(1.3);
  }
}

/** The rat leans into the turn, looks where it wants to go, and hauls on the hair. */
export function createRat(rig: ChefRig): (gait: Gait, now: Moment) => void {
  const { joint } = rig;
  joint('rat').position.copy(PLACE);
  joint('rat').scale.setScalar(SIZE);
  return (gait, now) => {
    const { pull, yank, pace, phase } = gait;
    const { time } = now;
    const calm = 1 - Math.min(1, pace * 2);
    joint('rat').rotation.set(pull.ahead * 0.13 - yank * 0.36, 0, -pull.right * 0.3 - Math.sin(phase) * 0.04 * pace);
    joint('ratBody').scale.set(1, 1, 1).multiplyScalar(1 + Math.sin(time * 2.6) * 0.012);
    joint('ratHead').rotation.set(Math.sin(time * 1.7) * 0.03 - pull.ahead * 0.1 + 0.06, pull.right * 0.6 + Math.sin(time * 0.55) * 0.22 * calm, Math.sin(time * 0.8) * 0.05);
    joint('ratTail').rotation.set(Math.sin(time * 1.3) * 0.07, Math.sin(time * 0.9) * 0.18 - pull.right * 0.5, Math.sin(phase) * 0.1 * pace);
    for (const { at, sign } of SIDES) turn(joint(`ratLid${at}`), [blinks(time, 2.4) ? 1.25 : -0.12, 0, -sign * 0.22], follow(40, now));
    pullHair(rig, gait);
  };
}
