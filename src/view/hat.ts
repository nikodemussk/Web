import * as THREE from 'three';
import { HEAD_SIZE, type ChefRig, type Gait } from './gait.ts';
import { NOISE } from './noise.ts';
import { clamp, type Moment } from './motion.ts';
import { surfaceOf } from './rig.ts';
import { patchMaterial } from './surface.ts';

/** Where the hat sits on the head. */
const REST = 0.09;

/** Room for the rat. */
const WIDTH = 1.26;
/** Height of the band above the head, and the radius of the cloth, before it is widened. */
const BAND = 0.235;
const RADIUS = 0.118;

/** How far each point is from the middle of the hat, as the camera sees it. */
const AWAY = `
vec4 middle = vec4(0., position.y, 0., 1.);
vAway = mvPosition.xyz - (modelViewMatrix * bindMatrixInverse * (boneMatX * bindMatrix * middle)).xyz;`;

/** The cloth is torn open on the side of the camera, so the rat shows against the inside of the hat. */
const TEAR = `
float ragged = (noise(vRest * 60.) - .5) * .3 + (noise(vRest * 170.) - .5) * .12;
float side = abs(vAway.x) / uRadius + ragged;
float torn = min(min((.8 - side) * uRadius, vAway.z - uRadius * (.05 + .45 * side * side)), vHeight - uBand + ragged * .03);
if (torn > 0.) discard;
diffuseColor.rgb *= mix(vec3(1.), vec3(.5, .24, .16), smoothstep(-.012, -.004, torn));
if (!gl_FrontFacing) diffuseColor.rgb *= mix(vec3(.95, .8, .66), vec3(1.3, 1.2, 1.1), smoothstep(.2, .5, vHeight));`;

function createCloth(source: THREE.Material, headHeight: number): THREE.Material {
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, side: THREE.DoubleSide });
  cloth.name = source.name;
  const shared = 'varying vec3 vRest, vAway; varying float vHeight;\n';
  return patchMaterial(cloth, 'hat', {
    uniforms: { uHead: { value: headHeight }, uBand: { value: BAND }, uRadius: { value: RADIUS * WIDTH * HEAD_SIZE } },
    head: { vertex: `uniform float uHead;\n${shared}`, fragment: `${shared}uniform float uBand, uRadius;\n${NOISE}` },
    vertex: { begin_vertex: 'vRest = position; vHeight = position.y - uHead;', project_vertex: AWAY },
    fragment: { color_fragment: TEAR },
  });
}

/** The hat lags behind the head and squashes when the rat yanks. */
export function createHat({ joint, meshes }: ChefRig): (gait: Gait, now: Moment) => void {
  for (const mesh of meshes) if (surfaceOf(mesh) === 'hat' && !Array.isArray(mesh.material)) mesh.material = createCloth(mesh.material, joint('head').position.y);
  const hat = joint('hat');
  let height = 0;
  let speed = 0;
  return ({ pull, pace, phase, yank }, { seconds }) => {
    const jump = yank * 0.03;
    speed += (jump - height) * seconds * 150 - speed * seconds * 13;
    height = clamp(height + speed * seconds, 0, 0.12);
    const squash = 1 - yank * 0.07 + clamp(speed * 0.05, -0.06, 0.1);
    hat.position.set(0, REST + height, 0);
    hat.rotation.set(-pace * 0.05 - speed * 0.03, 0, pull.right * 0.1 + Math.sin(phase) * 0.03 * pace);
    hat.scale.set(WIDTH / Math.sqrt(squash), squash, WIDTH / Math.sqrt(squash));
  };
}
