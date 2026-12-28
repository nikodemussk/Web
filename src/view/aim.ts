import { Plane, Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three';
import { tileAt, type Tile } from '../data/kitchen.ts';

/** A spot of the browser window. */
interface Pixel { readonly x: number; readonly y: number }
/** The tiles under a pixel: at the height of a table top, and on the floor. */
export type Aim = (pixel: Pixel) => { readonly top: Tile; readonly floor: Tile };

const UP = new Vector3(0, 1, 0);

export function createAim(canvas: HTMLCanvasElement, camera: PerspectiveCamera, tableHeight: number): Aim {
  const caster = new Raycaster();
  const hit = (height: number): Tile =>
    tileAt(caster.ray.intersectPlane(new Plane(UP, -height), new Vector3()) ?? { x: Infinity, z: Infinity });
  return ({ x, y }) => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    caster.setFromCamera(new Vector2(((x - left) / width) * 2 - 1, 1 - ((y - top) / height) * 2), camera);
    return { top: hit(tableHeight), floor: hit(0) };
  };
}
