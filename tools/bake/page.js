/* Runs in the browser that bake.mjs opens. Each entry builds one file and answers with its GLB bytes. */
import * as THREE from 'three';
import { countOf, packRigged, packStill, ready, toGlb } from './pack.js';
import { reseed } from './shapes.js';

const marker = ({ name, at }) => { const o = new THREE.Object3D(); o.name = name; o.position.set(...at); return o; };

const MAKERS = {
  async kitchen(data) {
    const { kitchen } = await import('./kitchen.js');
    const { root, doors, units } = kitchen(data);
    const model = packStill('kitchen', root, 0.0012);
    for (const { name, at, root: leaf } of doors) {
      const door = marker({ name, at });
      door.add(packStill(name, leaf, 0.0012));
      model.add(door);
    }
    for (const { name, top, root: thing } of units) {
      const unit = marker({ name, at: [0, 0, 0] });
      unit.add(packStill(name.replace('unit', 'thing'), thing, 0.0012), marker({ name: `top:${name.slice('unit:'.length)}`, at: [0, top, 0] }));
      model.add(unit);
    }
    return model;
  },
  async food() {
    const { dishes } = await import('./food.js');
    const model = new THREE.Group();
    model.name = 'food';
    model.add(...dishes().map((dish) => packStill(dish.name, dish, 0.0009)));
    return model;
  },
  async chef() {
    const { chef } = await import('./chef.js');
    return packRigged('chef', chef(), 0.0014);
  },
  async zombie(which) {
    const { zeds } = await import('./zombies.js');
    return packRigged(which, zeds[which], 0.0016);
  },
  async guest(which) {
    const { guests } = await import('./guests.js');
    const { root, rig, faces } = guests[which];
    return packRigged(which, { root, rig, layers: { 'face-calm': faces[0], 'face-open': faces[1], 'face-sick': faces[2] } }, 0.0016);
  },
};

window.bake = async (kind, argument) => {
  await ready;
  reseed(7);
  const model = await MAKERS[kind](argument);
  return { glb: await toGlb(model), triangles: countOf(model) };
};

/** Pictures become WebP here, because the browser already knows how. */
window.toWebp = async (base64, type, quality) => {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], { type }));
  const canvas = new OffscreenCanvas(image.width, image.height);
  canvas.getContext('2d').drawImage(image, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality });
  let text = '';
  for (const b of new Uint8Array(await blob.arrayBuffer())) text += String.fromCharCode(b);
  return btoa(text);
};
window.READY = true;
