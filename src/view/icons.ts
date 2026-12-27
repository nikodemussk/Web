import * as THREE from 'three';
import { INGREDIENT_IDS } from '../data/ingredients.ts';
import { ICONS, type Icon } from './badges.ts';
import { createDish } from './dish.ts';
import type { Models } from './models.ts';

const SIZE = 192;
type Pen = CanvasRenderingContext2D;

function photographDishes(renderer: THREE.WebGLRenderer, models: Models) {
  const scene = new THREE.Scene();
  const dish = createDish(models);
  const light = new THREE.DirectionalLight(0xffffff, 2.6);
  light.position.set(-1, 2, 1.4);
  scene.add(dish.root, light, new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 5);
  camera.position.set(0.12, 0.92, 0.72);
  camera.lookAt(0, 0.015, 0);
  return {
    take(show: Parameters<typeof dish.show>[0]): HTMLCanvasElement {
      dish.show(show);
      renderer.render(scene, camera);
      return renderer.domElement;
    },
    dispose: dish.dispose,
  };
}

function drawSkull(pen: Pen): void {
  pen.fillStyle = '#e9f2c4';
  pen.beginPath();
  pen.arc(SIZE / 2, SIZE * 0.36, SIZE * 0.25, 0, 7);
  pen.fill();
  pen.fillRect(SIZE * 0.36, SIZE * 0.5, SIZE * 0.28, SIZE * 0.17);
  pen.fillStyle = '#18240a';
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(SIZE * (0.5 + side * 0.105), SIZE * 0.38, SIZE * 0.07, 0, 7);
    pen.fill();
    pen.fillRect(SIZE * (0.5 + side * 0.05) - 2, SIZE * 0.58, 5, SIZE * 0.09);
  }
  pen.fillRect(SIZE * 0.485, SIZE * 0.46, SIZE * 0.03, SIZE * 0.05);
}

function drawText(text: string, color: string): (pen: Pen) => void {
  return (pen) => {
    pen.fillStyle = color;
    pen.font = `900 ${SIZE * 0.95}px system-ui, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(text, SIZE / 2, SIZE * 0.54);
  };
}

/** The badge pictures. Dishes are photographed from their models, so they always match the food in the kitchen. */
export function drawIcons(renderer: THREE.WebGLRenderer, models: Models): THREE.Texture {
  const sheet = document.createElement('canvas');
  sheet.width = SIZE * ICONS.length;
  sheet.height = SIZE;
  const pen = sheet.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the order icons');
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0, 0);
  const photos = photographDishes(renderer, models);
  const place = (icon: Icon, draw: (pen: Pen) => void): void => {
    pen.save();
    pen.translate(ICONS.indexOf(icon) * SIZE, 0);
    draw(pen);
    pen.restore();
  };
  const dish = { id: 0, place: { in: 'hand' } } as const;
  for (const id of INGREDIENT_IDS) {
    const prep = id === 'mushroom' ? ({ stage: 'sliced', poisonous: false } as const) : ({ stage: 'heating', heat: 1 } as const);
    place(id, () => pen.drawImage(photos.take({ ...dish, ingredient: id, prep, rot: 0 }), 0, 0));
  }
  place('rotten', () => {
    pen.drawImage(photos.take({ ...dish, ingredient: 'meat', prep: { stage: 'heating', heat: 1 }, rot: 1 }), -SIZE * 0.05, SIZE * 0.2, SIZE * 1.1, SIZE);
    drawSkull(pen);
  });
  place('alarm', drawText('!', '#ffd84a'));
  place('done', drawText('\u2713', '#eaffe0'));
  photos.dispose();
  const texture = new THREE.CanvasTexture(sheet);
  texture.colorSpace = THREE.NoColorSpace; // the badges are drawn after the film look, so colours pass through as they are
  texture.anisotropy = 4;
  return texture;
}
