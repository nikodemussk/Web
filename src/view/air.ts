import type { Point } from '../data/kitchen.ts';
import { foodPosition, qualityOf, planOf, stationOf, type GameState, type Quality } from '../game/index.ts';
import { clamp } from './motion.ts';
import { createQuads, type Quad } from './quads.ts';

type Kind = 'steam' | 'flame' | 'smoke' | 'stink' | 'fly' | 'magic' | 'heart' | 'bile';
interface Source { readonly kind: Kind; readonly at: Quad['at']; readonly strength: number; readonly seed: number }

interface Drift {
  readonly count: number;
  /** Lives per second, metres it climbs, and how far it spreads. */
  readonly rate: number;
  readonly climb: number;
  readonly spread: number;
  readonly size: readonly [start: number, end: number];
  readonly color: readonly [number, number, number, number];
  /** Which shape the shader draws, and how much it adds light instead of covering. */
  readonly shape: 0 | 1 | 2 | 3;
  /** Rises from a circle this wide instead of from one spot. */
  readonly ring?: number;
  readonly light: number;
}

const DRIFT: Readonly<Record<Kind, Drift>> = {
  steam: { count: 6, rate: 0.6, climb: 0.75, spread: 0.07, size: [0.1, 0.42], color: [0.8, 0.78, 0.74, 0.2], shape: 0, light: 0.2 },
  flame: { count: 16, rate: 3, climb: 0.03, spread: 0.012, size: [0.075, 0.045], color: [1.5, 0.55, 0.16, 0.9], shape: 1, light: 1, ring: 0.2 },
  smoke: { count: 8, rate: 0.55, climb: 1, spread: 0.08, size: [0.14, 0.6], color: [0.05, 0.045, 0.04, 0.62], shape: 0, light: 0 },
  stink: { count: 4, rate: 0.45, climb: 0.45, spread: 0.09, size: [0.12, 0.34], color: [0.2, 0.36, 0.05, 0.42], shape: 0, light: 0.1 },
  fly: { count: 4, rate: 0.7, climb: 0.1, spread: 0.15, size: [0.035, 0.035], color: [0.01, 0.01, 0.01, 1], shape: 2, light: 0 },
  magic: { count: 6, rate: 0.5, climb: 0.4, spread: 0.13, size: [0.16, 0.05], color: [0.75, 0.16, 1.5, 0.6], shape: 0, light: 0.8 },
  heart: { count: 3, rate: 0.8, climb: 0.55, spread: 0.16, size: [0.1, 0.2], color: [1.6, 0.12, 0.2, 1], shape: 3, light: 0 },
  bile: { count: 5, rate: 0.7, climb: 0.5, spread: 0.12, size: [0.1, 0.26], color: [0.3, 0.55, 0.06, 0.6], shape: 0, light: 0.15 },
};

const AROUND: Readonly<Record<Quality, readonly Kind[]>> = {
  raw: [], good: [], burnt: ['smoke'], rotten: ['stink', 'fly'], poisonous: ['magic'],
};

const TABLE = 0.96;
const onTable = (state: GameState, { x, z }: Point): boolean => planOf(state).furniture.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);

function aroundFood(state: GameState): Source[] {
  return state.foods.flatMap((food): Source[] => {
    const { x, z } = foodPosition(state, food);
    const height = food.place.in === 'hand' ? 1.25 : onTable(state, { x, z }) ? TABLE : 0.08;
    const hot = stationOf(state, food)?.kind === 'stove';
    const kinds: readonly Kind[] = [...AROUND[qualityOf(food)], ...(hot ? (['steam', 'flame'] as const) : [])];
    return kinds.map((kind) => ({ kind, at: { x, y: height, z }, strength: 1, seed: food.id }));
  });
}

function aroundPeople(state: GameState): Source[] {
  return state.customers.flatMap(({ id, at, phase }): Source[] => {
    const source = { at: { x: at.x, y: 1.55, z: at.z + 0.12 }, strength: 1, seed: id };
    if (phase.is === 'turning') return [{ ...source, kind: 'bile' }];
    return phase.is === 'leaving' && phase.because === 'ate' ? [{ ...source, kind: 'heart' }] : [];
  });
}

const scatter = (n: number): number => {
  const wave = Math.sin(n * 127.1) * 43758.5;
  return (wave - Math.floor(wave)) * 2 - 1;
};

/** Every puff follows from the time alone, so nothing has to be remembered. */
function drift({ kind, at, strength, seed }: Source, time: number): Quad[] {
  const { count, rate, climb, spread, size, color, shape, light, ring = 0 } = DRIFT[kind];
  return Array.from({ length: count }, (_, i) => {
    const life = time * rate + i / count + seed * 0.37;
    const age = life - Math.floor(life);
    const key = i + Math.floor(life) * 7 + seed * 13;
    const swirl = Math.sin(time * 2.4 + key) * 0.04;
    const fade = Math.min(1, age * 6) * (1 - age) ** (shape === 0 ? 1 : 0.5) * strength;
    return {
      at: {
        x: at.x + scatter(key) * spread + swirl * (1 - ring) + Math.cos(i * 2.4) * ring,
        y: at.y + age * climb + 0.02,
        z: at.z + scatter(key + 50) * spread * 0.8 + Math.sin(i * 2.4) * ring,
      },
      size: size[0] + (size[1] - size[0]) * age,
      color: [color[0], color[1], color[2], color[3] * clamp(fade)],
      look: [shape, light, key, time],
    };
  });
}

const PAINT = `
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.98, 78.2))) * 43758.5); }
float soft(vec2 p) { vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(grain(p), grain(p + vec2(1, 0)), f.x), mix(grain(p + vec2(0, 1)), grain(p + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vAt), alpha;
  if (vLook.x < .5) alpha = pow(max(0., 1. - r), 1.3) * (.35 + 1.3 * soft(vAt * 2.4 + vLook.z * 7.));
  else if (vLook.x < 1.5) alpha = pow(max(0., 1. - length(vec2(vAt.x * (1.7 + vAt.y), vAt.y))), 1.5) * 1.6;
  else if (vLook.x < 2.5) alpha = 1. - smoothstep(.55, .8, r);
  else { vec2 p = vec2(abs(vAt.x), vAt.y + .15); alpha = 1. - smoothstep(.55, .62, length(p - vec2(.0, sqrt(p.x) * .62))); }
  alpha *= vColor.a;
  vec3 color = vLook.x > .5 && vLook.x < 1.5 ? mix(vec3(.12, .35, 1.6), vColor.rgb, smoothstep(-.2, .6, vAt.y)) : vColor.rgb; // gas burns blue at the root
  gl_FragColor = vec4(color * alpha, alpha * (1. - vLook.y));
}`;

/** Steam, fire, smoke, flies and hearts. */
export function createAir() {
  const quads = createQuads({ capacity: 260, fragment: PAINT });
  return {
    mesh: quads.mesh,
    show(state: GameState, time: number): void {
      quads.show([...aroundFood(state), ...aroundPeople(state)].flatMap((source) => drift(source, time)));
    },
  };
}
