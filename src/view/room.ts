import * as THREE from 'three';
import { DOOR, STATIONS, type Point } from '../data/kitchen.ts';
import { meshesOf, partsOf, type Models } from './models.ts';
import { clamp, follow, mix, type Moment } from './motion.ts';
import { createCoat, createPainted } from './surface.ts';

export interface Room {
  readonly root: THREE.Object3D;
  /** Height of the spot where food lies on a station. */
  readonly heightOf: (stationId: string) => number;
  /** The door opens for whoever is near it. */
  readonly swing: (people: readonly Point[], now: Moment) => void;
}

/** Where food lies that was dropped. */
export const FLOOR_HEIGHT = 0.02;

const DOOR_REACH = 0.9;
const WIDE_OPEN = 1.35;

export function createRoom(models: Models): Room {
  const root = models('kitchen');
  const spots = STATIONS.map(({ id }) => `station:${id}`);
  const part = partsOf('kitchen', root, [...spots, 'door:left', 'door:right']);
  const coat = createCoat('skin');
  for (const mesh of meshesOf(root)) {
    mesh.receiveShadow = true;
    const { material } = mesh;
    if (Array.isArray(material)) continue;
    mesh.castShadow = !['floor', 'slate', 'glass', 'sign'].includes(material.name);
    if (material.name === 'solid' || material.name === 'glass') mesh.material = createPainted(material, coat);
    if (material instanceof THREE.MeshStandardMaterial) sharpen(material);
  }
  let open = 0;
  return {
    root,
    heightOf: (stationId) => part(`station:${stationId}`).position.y,
    swing(people, now) {
      const near = Math.max(0, ...people.map(({ x, z }) => 1 - Math.hypot(x - DOOR.x, z - DOOR.z) / DOOR_REACH));
      const goal = clamp(near * 2.5);
      open = mix(open, goal, follow(goal > open ? 14 : 2.2, now)); // falls shut slowly behind them
      part('door:left').rotation.y = open * WIDE_OPEN;
      part('door:right').rotation.y = -open * WIDE_OPEN;
    },
  };
}

function sharpen({ map, normalMap, roughnessMap }: THREE.MeshStandardMaterial): void {
  for (const texture of [map, normalMap, roughnessMap]) if (texture) texture.anisotropy = 4;
}
