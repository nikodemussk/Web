import type * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { isSkinned, meshesOf, partsOf, type FileName, type Models, type Parts } from './models.ts';
import { createPainted, type Coat } from './surface.ts';

export interface Rig<Joint extends string> {
  readonly root: THREE.Object3D;
  readonly joint: Parts<Joint>;
  readonly meshes: readonly THREE.Mesh[];
}

/** Joints come in pairs: A is on the side of -x, B on the side of +x. */
export const SIDES = [{ at: 'A', sign: -1 }, { at: 'B', sign: 1 }] as const;

const PAINTED = ['solid', 'glass', 'face-calm', 'face-open', 'face-sick'];

export const surfaceOf = (mesh: THREE.Mesh): unknown => mesh.userData.surface;

/** Own copy of a jointed model. Shapes are shared, joints and coat are not. */
export function createRig<Joint extends string>(file: FileName, models: Models, setup: { joints: readonly Joint[]; coat: Coat }): Rig<Joint> {
  const root = clone(models(file));
  const meshes = meshesOf(root);
  const painted = new Map<THREE.Material, THREE.Material>();
  for (const mesh of meshes) {
    mesh.castShadow = surfaceOf(mesh) !== 'glass';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // joints move the mesh out of its box at rest
    const { material } = mesh;
    if (Array.isArray(material) || !PAINTED.some((name) => name === surfaceOf(mesh))) continue;
    const own = painted.get(material) ?? createPainted(material, setup.coat);
    painted.set(material, own);
    mesh.material = own;
  }
  return { root, joint: partsOf(file, root, setup.joints), meshes };
}

/** Frees what belongs to one copy. The shapes stay for the next one. */
export function disposeRig({ meshes }: Pick<Rig<string>, 'meshes'>): void {
  for (const mesh of meshes) {
    [mesh.material].flat().forEach((material) => material.dispose());
    if (isSkinned(mesh)) mesh.skeleton.dispose();
  }
}
