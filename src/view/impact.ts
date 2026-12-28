import type { GameEvent } from '../game/index.ts';
import { createQuads, type Quad } from './quads.ts';
import { createWords } from './words.ts';

type Rgb = readonly [number, number, number];
/** Bits that fly apart and fall. `speed` is in metres a second, `size` in metres. */
interface Splash { readonly color: Rgb; readonly count: number; readonly speed: number; readonly size: number }
interface Impact { readonly splash?: Splash; readonly shake: number; readonly height: number }

const splash = (color: Rgb, count: number, [speed, size]: readonly [number, number]): Splash => ({ color, count, speed, size });
const GOLD: Rgb = [1.5, 0.85, 0.2];
const SLIME: Rgb = [0.35, 0.7, 0.08];
const BLOOD: Rgb = [0.75, 0.02, 0.02];
const DUST: Rgb = [0.35, 0.32, 0.28];
const CRUMBS: Rgb = [0.7, 0.45, 0.2];
const MAGIC: Rgb = [0.9, 0.3, 1.6];
const SOOT: Rgb = [0.05, 0.045, 0.04];
const [TABLE, CHEST, FLOOR] = [1, 1.35, 0.1];
const NOTHING: Impact = { shake: 0, height: 0 };

/** How hard each event hits the eye. The compiler asks for a row when the game gains a new event. */
const IMPACTS: Readonly<Record<GameEvent['type'], Impact>> = {
  grabbed: NOTHING, placed: { splash: splash(DUST, 5, [0.8, 0.05]), shake: 0, height: TABLE }, thrown: NOTHING,
  lifted: { splash: splash(DUST, 10, [1.2, 0.09]), shake: 0, height: FLOOR },
  setDown: { splash: splash(DUST, 26, [2.2, 0.13]), shake: 0.3, height: FLOOR },
  landed: { splash: splash(CRUMBS, 12, [1.6, 0.07]), shake: 0.1, height: FLOOR },
  binned: { splash: splash(DUST, 8, [1.2, 0.07]), shake: 0, height: TABLE },
  chopped: { splash: splash(CRUMBS, 9, [1.8, 0.05]), shake: 0.08, height: TABLE },
  prepared: { splash: splash(GOLD, 14, [1.5, 0.05]), shake: 0, height: TABLE },
  spoiled: { splash: splash(SOOT, 14, [1, 0.16]), shake: 0.12, height: TABLE },
  arrived: NOTHING,
  sickened: { splash: splash(SLIME, 26, [2, 0.1]), shake: 0.35, height: CHEST },
  turned: { splash: splash(SLIME, 22, [2.2, 0.09]), shake: 0.4, height: CHEST },
  stormedOut: { splash: splash(DUST, 10, [1.2, 0.08]), shake: 0.15, height: CHEST },
  brokeLoose: { splash: splash(DUST, 24, [2.4, 0.12]), shake: 0.6, height: TABLE },
  fed: { splash: splash(GOLD, 20, [2.2, 0.07]), shake: 0.1, height: CHEST },
  calmed: { splash: splash(SLIME, 34, [3, 0.11]), shake: 0.45, height: CHEST },
  staggered: { splash: splash(CRUMBS, 24, [2.8, 0.09]), shake: 0.35, height: CHEST },
  refused: NOTHING,
  bitten: { splash: splash(BLOOD, 40, [3.2, 0.1]), shake: 1, height: CHEST },
  hordeNear: { splash: splash(DUST, 20, [1.4, 0.14]), shake: 0.5, height: CHEST },
  burstIn: { splash: splash(DUST, 34, [3, 0.2]), shake: 0.7, height: TABLE },
  leapt: { splash: splash(DUST, 16, [1.8, 0.12]), shake: 0.12, height: FLOOR },
  squeaked: { splash: splash(MAGIC, 40, [4.5, 0.1]), shake: 0.3, height: CHEST },
  ended: NOTHING,
};

const LIFE_SECONDS = 0.75;
const GRAVITY = 7;
/** The same number always gives the same share between 0 and 1, but neighbours have nothing in common. */
const scatter = (n: number): number => {
  const wave = Math.sin(n * 127.1 + 11.7) * 43758.5;
  return wave - Math.floor(wave);
};

interface Hit extends Splash { readonly at: Quad['at']; readonly born: number }

/** Where the bits of one splash are now. It follows from its age alone. */
function bitsOf({ at, born, color, count, speed, size }: Hit, time: number): Quad[] {
  const age = time - born;
  return Array.from({ length: count }, (_, i) => {
    const key = i + born * 60;
    const angle = scatter(key) * Math.PI * 2;
    const out = speed * scatter(key + 0.31) * age;
    const up = speed * (0.3 + scatter(key + 0.57)) * age;
    const y = at.y + up - (GRAVITY / 2) * age * age;
    const life = LIFE_SECONDS * (0.45 + 0.55 * scatter(key + 0.83));
    return {
      at: { x: at.x + Math.cos(angle) * out, y: Math.max(0.03, y), z: at.z + Math.sin(angle) * out },
      size: size * (0.4 + 1.3 * scatter(key + 0.13) ** 2), color: [...color, Math.max(0, Math.min(1, (1 - age / life) * 2))],
      look: [scatter(key + 0.71) * Math.PI, 0, 0, 0],
    };
  });
}

const PAINT = `
void main() {
  vec2 p = mat2(cos(vLook.x), -sin(vLook.x), sin(vLook.x), cos(vLook.x)) * vAt; // long drops, each turned its own way
  float alpha = (1. - smoothstep(.55, .95, length(p * vec2(1., 1.7)))) * vColor.a;
  gl_FragColor = vec4(vColor.rgb * alpha, alpha);
}`;

/** Splashes and flying words for what just happened. */
export function createImpacts() {
  const quads = createQuads({ capacity: 400, fragment: PAINT });
  const words = createWords();
  let hits: readonly Hit[] = [];
  return {
    mesh: quads.mesh,
    words: words.root,
    clear(): void {
      hits = [];
      words.clear();
    },
    /** Takes in new events and answers how hard they shake the picture. */
    add(events: readonly GameEvent[], time: number): number {
      for (const event of events) {
        const { splash: bits, height } = IMPACTS[event.type];
        const at = { x: event.at.x, y: height, z: event.at.z };
        if (bits) hits = [...hits, { ...bits, at, born: time }];
        words.add(event, at, time);
      }
      return Math.max(0, ...events.map((event) => IMPACTS[event.type].shake));
    },
    show(time: number, scale: number): void {
      hits = hits.filter((hit) => time - hit.born < LIFE_SECONDS);
      quads.show(hits.flatMap((hit) => bitsOf(hit, time)));
      words.show(time, scale);
    },
  };
}
