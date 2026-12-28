import * as THREE from 'three';
import { DOOR, type Point } from '../data/kitchen.ts';

type Panel = readonly [color: number, power: number, at: readonly [number, number, number], size: readonly [number, number, number]];
/** What shines back from steel and copper: warm lamps, the stove, and a cool window. */
const PANELS: readonly Panel[] = [
  [0xffe4c4, 9, [0, 3.6, 0], [2.2, 0.1, 2.2]],
  [0xffa050, 9, [-4, 2.6, -2], [0.2, 1, 1]],
  [0xff7a28, 7, [-2, 0.6, -5], [2, 0.9, 0.2]],
  [0x7fa8ff, 5, [5, 2.4, 3], [0.2, 1.8, 1.6]],
  [0xeaf1ff, 6, [0, 3.2, 5], [4, 0.5, 0.2]],
  [0x2a2624, 1, [0, -2, 0], [12, 0.1, 12]],
];

function reflections(renderer: THREE.WebGLRenderer): THREE.Texture {
  const box = new THREE.Scene();
  box.background = new THREE.Color(0x0c0c0e);
  for (const [color, power, at, size] of PANELS) {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    panel.position.set(...at);
    box.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(box, 0.03, 0.1, 50);
  generator.dispose();
  return texture;
}

const KEY_POWER = 2.3;
const DIMMED = 1.5;

/** One light with shadows covers the whole room. */
function createKeyLight(): THREE.DirectionalLight {
  const key = new THREE.DirectionalLight(0xfff6ea, KEY_POWER);
  key.position.set(-2.6, 7, 3.4);
  key.target.position.set(0, 0, -0.1);
  key.castShadow = true;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -5.8, right: 5.8, top: 4.6, bottom: -4.6, near: 1, far: 14 });
  return key;
}

export interface Lights {
  readonly setShadowSize: (size: number) => void;
  /** Fire flickers over the stoves in use. Null when nothing cooks. */
  readonly flicker: (time: number, fire: Point | null) => void;
  /** A red light turns while zombies attack. */
  readonly alarm: (time: number, on: boolean) => void;
}

export function createLights(scene: THREE.Scene, renderer: THREE.WebGLRenderer): Lights {
  scene.background = new THREE.Color(0x060504);
  scene.environment = reflections(renderer);
  scene.environmentIntensity = 0.45;
  const key = createKeyLight();
  const fire = new THREE.PointLight(0xff8a3a, 0, 2.6, 1.7);
  fire.position.y = 1.35;
  const lamps = new THREE.PointLight(0xffc48c, 4, 6.5, 1.3);
  lamps.position.set(-0.7, 1.75, -1.6);
  const siren = new THREE.PointLight(0xff1a08, 0, 9, 1);
  siren.position.set(DOOR.x - 0.6, 2.4, DOOR.z + 1.2);
  scene.add(siren, new THREE.HemisphereLight(0xdce8ff, 0x24201e, 1), key, key.target, fire, lamps);
  return {
    setShadowSize(size) {
      if (key.shadow.mapSize.x === size) return;
      key.shadow.mapSize.set(size, size);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    },
    alarm(time, on) {
      siren.intensity = on ? 7 + 6 * Math.sin(time * 7) : 0;
      key.intensity = on ? DIMMED : KEY_POWER;
    },
    flicker(time, at) {
      if (at) fire.position.set(at.x, fire.position.y, at.z + 0.1);
      const wave = 0.8 + 0.13 * Math.sin(time * 23) + 0.07 * Math.sin(time * 41 + 1);
      fire.intensity = at ? 1.8 * wave : 0;
    },
  };
}
