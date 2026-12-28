import * as THREE from 'three';
import { multiplierOf, type GameEvent } from '../game/index.ts';
import type { Quad } from './quads.ts';

interface Word { readonly text: string; readonly color: string; readonly size: number }

const GOLD = '#ffc94d';
const GREEN = '#b6f23a';
const RED = '#ff6a4d';
const LIFE_SECONDS = 1.3;
const RISE = 0.45;
const SHEET = { width: 512, height: 128 };

const FIXED: Readonly<Partial<Record<GameEvent['type'], Word>>> = {
  staggered: { text: 'Bonk!', color: GOLD, size: 0.46 },
  sickened: { text: 'Poisoned!', color: RED, size: 0.46 },
  bitten: { text: 'Chomp!', color: RED, size: 0.6 },
  refused: { text: 'No!', color: RED, size: 0.4 },
};
const BURNT: Word = { text: 'Burnt!', color: GREEN, size: 0.36 };

/** The word that flies up from an event, or null when the splash says enough. */
function wordFor(event: GameEvent): Word | null {
  if (event.type === 'spoiled') return event.quality === 'burnt' ? BURNT : null;
  if (!('coins' in event)) return FIXED[event.type] ?? null;
  const { type, thrown, coins, streak } = event;
  return { text: `${thrown ? 'Catch! ' : ''}+${coins}`, color: type === 'fed' ? GOLD : GREEN, size: 0.38 + multiplierOf(streak - 1) * 0.06 };
}

function paint({ text, color }: Word): THREE.CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), SHEET);
  const pen = canvas.getContext('2d');
  if (pen) {
    Object.assign(pen, { font: '400 84px "Alfa Slab One", serif', textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 18, strokeStyle: '#140b06', fillStyle: color });
    pen.strokeText(text, SHEET.width / 2, SHEET.height / 2);
    pen.fillText(text, SHEET.width / 2, SHEET.height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface Flying { readonly sprite: THREE.Sprite; readonly from: number; readonly born: number; readonly size: number }

/** Big when it appears, then steady, gone at the end. */
const popOf = (age: number): number => 1 + 0.7 * Math.exp(-age * 14);

export function createWords() {
  const root = new THREE.Group();
  let flying: readonly Flying[] = [];
  const remove = ({ sprite }: Flying): void => {
    root.remove(sprite);
    sprite.material.map?.dispose();
    sprite.material.dispose();
  };
  const keep = (isAlive: (word: Flying) => boolean): void => {
    flying.filter((word) => !isAlive(word)).forEach(remove);
    flying = flying.filter(isAlive);
  };
  return {
    root,
    clear: () => keep(() => false),
    add(event: GameEvent, at: Quad['at'], born: number): void {
      const word = wordFor(event);
      if (!word) return;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: paint(word), depthTest: false, transparent: true }));
      sprite.position.set(at.x, at.y, at.z);
      sprite.renderOrder = 1; // in front of the signs
      root.add(sprite);
      flying = [...flying, { sprite, from: at.y, born, size: word.size }];
    },
    show(time: number, scale: number): void {
      keep(({ born }) => time - born < LIFE_SECONDS);
      for (const { sprite, from, born, size } of flying) {
        const age = time - born;
        const height = size * scale * popOf(age);
        sprite.scale.set((height * SHEET.width) / SHEET.height, height, 1);
        sprite.position.y = from + RISE * (age / LIFE_SECONDS);
        sprite.material.opacity = Math.min(1, (LIFE_SECONDS - age) * 4);
      }
    },
  };
}
