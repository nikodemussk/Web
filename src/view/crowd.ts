import type { Scene } from 'three';
import type { Box } from './shapes.ts';

/** Keeps one box per id: made when the id appears, removed when it is gone. */
export function createCrowd<T extends { readonly id: number }>(scene: Scene, make: () => Box) {
  const boxes = new Map<number, Box>();
  const add = (id: number): Box => {
    const mesh = make();
    boxes.set(id, mesh);
    scene.add(mesh);
    return mesh;
  };
  const remove = (id: number, mesh: Box): void => {
    mesh.geometry.dispose();
    mesh.material.dispose();
    scene.remove(mesh);
    boxes.delete(id);
  };
  return (items: readonly T[], place: (mesh: Box, item: T) => void): void => {
    for (const [id, mesh] of boxes) if (!items.some((item) => item.id === id)) remove(id, mesh);
    for (const item of items) place(boxes.get(item.id) ?? add(item.id), item);
  };
}
