import * as THREE from 'three';
import { FURNITURE, ROOM, STATIONS, type Station } from '../data/kitchen.ts';

export type Box = THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
type Size = readonly [width: number, height: number, depth: number];

export const TABLE_TOP = 0.92;
const FLOOR_THICKNESS = 0.1;
const STATION_COLOR: Readonly<Record<Station['kind'], number>> = {
  crate: 0x8b5a3c, stove: 0x222222, board: 0xd9a066, counter: 0xc9cfd4, bin: 0x2e3236,
};

export const box = (size: Size, color: number): Box =>
  new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color }));

/** The still parts of the scene: floor, furniture, stations and light. */
export function buildRoom(): THREE.Object3D[] {
  const lamp = new THREE.DirectionalLight(0xfff0dd, 2);
  lamp.position.set(2, 6, 3);
  const floor = box([ROOM.x1 - ROOM.x0, FLOOR_THICKNESS, ROOM.z1 - ROOM.z0], 0x8a5634);
  floor.position.y = -FLOOR_THICKNESS / 2;
  const blocks = FURNITURE.map(({ x0, x1, z0, z1 }) => {
    const block = box([x1 - x0, TABLE_TOP, z1 - z0], 0x9aa3ad);
    block.position.set((x0 + x1) / 2, TABLE_TOP / 2, (z0 + z1) / 2);
    return block;
  });
  const tops = STATIONS.map(({ kind, at }) => {
    const top = box([0.45, 0.05, 0.4], STATION_COLOR[kind]);
    top.position.set(at.x, TABLE_TOP, at.z);
    return top;
  });
  return [lamp, new THREE.HemisphereLight(0xfff2e0, 0x302020, 1.5), floor, ...blocks, ...tops];
}
