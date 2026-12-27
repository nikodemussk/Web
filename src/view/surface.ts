import * as THREE from 'three';
import { NOISE } from './noise.ts';

/** What the stored 0..1 vertex numbers mean. The bake writes it into the model file. */
interface Range {
  readonly grainScale: number;
  readonly grainAmount: number;
  readonly furLength: number;
  readonly furComb: number;
  readonly furDensity: number;
}

/** What one actor or dish can change about its own surface while the game runs. */
export interface Coat {
  /** Colour that covers the skin, or the whole thing for food. */
  readonly tint: { readonly value: THREE.Color };
  readonly amount: { value: number };
  /** Light of the irises, or of the whole thing for food. */
  readonly glow: { readonly value: THREE.Color };
  readonly covers: { readonly value: number };
}

export function createCoat(covers: 'skin' | 'all'): Coat {
  return { tint: { value: new THREE.Color() }, amount: { value: 0 }, glow: { value: new THREE.Color(0) }, covers: { value: covers === 'all' ? 1 : 0 } };
}

/** 1 draws pores and weave, 0 leaves them out. Shared by all materials. */
export const fineDetail = { value: 1 };

const RANGE_KEYS = ['grainScale', 'grainAmount', 'furLength', 'furComb', 'furDensity'] as const;

export function rangeOf(material: THREE.Material): Range {
  const stored: unknown = material.userData.range;
  const numbers = RANGE_KEYS.map((key) => {
    const value: unknown = typeof stored === 'object' && stored !== null ? Reflect.get(stored, key) : undefined;
    if (typeof value !== 'number') throw new Error(`Material "${material.name}" lacks the number range.${key}. Run node tools/bake/bake.mjs`);
    return value;
  });
  const [grainScale = 0, grainAmount = 0, furLength = 0, furComb = 0, furDensity = 0] = numbers;
  return { grainScale, grainAmount, furLength, furComb, furDensity };
}

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0];
interface Patch {
  readonly uniforms: Shader['uniforms'];
  /** Text put in front of each shader. */
  readonly head: { readonly vertex: string; readonly fragment: string };
  /** Text put after these three.js shader chunks. */
  readonly vertex: Readonly<Record<string, string>>;
  readonly fragment: Readonly<Record<string, string>>;
}

const insert = (code: string, additions: Readonly<Record<string, string>>): string =>
  Object.entries(additions).reduce((text, [chunk, addition]) => text.replace(`#include <${chunk}>`, `#include <${chunk}>\n${addition}`), code);

/** Adds shader code to a standard material. Materials with the same `key` share one program. */
export function patchMaterial<M extends THREE.Material>(material: M, key: string, patch: Patch): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, patch.uniforms);
    shader.vertexShader = patch.head.vertex + insert(shader.vertexShader, patch.vertex);
    shader.fragmentShader = patch.head.fragment + insert(shader.fragmentShader, patch.fragment);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

const SHARED = 'varying vec3 vRest; varying vec4 vSurface; varying vec3 vGrain;\n';

/** Part codes: 0.25 skin, 0.5 white of the eye, 0.75 iris, 1 lamp. */
const COLOR = `
float isSkin = step(abs(vSurface.z - .25), .1), isWhite = step(abs(vSurface.z - .5), .1);
float isIris = step(abs(vSurface.z - .75), .1), isLamp = step(.9, vSurface.z);
float grainScale = vGrain.x * uRange.x;
float grainFade = uFine * (1. - smoothstep(.2, .8, length(fwidth(vRest)) * grainScale));
if (uFine > .5) {
  float coarse = grainScale < 400. ? .36 : .1;
  float blur = 1. - smoothstep(.2, .8, length(fwidth(vRest)) * grainScale * .35);
  diffuseColor.rgb *= 1. + coarse * blur * (noise(vRest * grainScale * .35) - .5);
}
float shade = dot(diffuseColor.rgb, vec3(.3, .6, .1));
diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (.55 + shade), uAmount * max(isSkin, uCovers));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .46, .12), uAmount * isWhite * (1. - uCovers));`;

const BUMPS = `
if (grainFade > .01) {
  vec3 q = vRest * grainScale;
  vec3 bump = vec3(noise(q), noise(q + 31.), noise(q + 67.)) - .5;
  float weave = vGrain.z * (1. - smoothstep(.15, .6, length(fwidth(vRest)) * 1500.));
  bump += .7 * weave * vec3(sin((vRest.x + vRest.z) * 1500.) * cos(vRest.y * 1500.), cos(vRest.x * 1500.) * sin(vRest.y * 1500.), 0.);
  normal = normalize(normal + bump * vGrain.y * uRange.y * grainFade * 1.4);
}`;

const LIGHT = `
totalEmissiveRadiance += isLamp * diffuseColor.rgb * vSurface.x * 8.;
totalEmissiveRadiance += uGlow * max(isIris, uCovers * (.35 + .65 * pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.)));`;

/** The surface most models use: colour, roughness and metal per vertex, fine grain from the shader. */
export function createPainted(source: THREE.Material, coat: Coat): THREE.MeshStandardMaterial {
  const { grainScale, grainAmount } = rangeOf(source);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, side: source.side, transparent: source.transparent, depthWrite: source.depthWrite,
  });
  return patchMaterial(material, 'painted', {
    uniforms: {
      uRange: { value: new THREE.Vector2(grainScale, grainAmount) }, uFine: fineDetail,
      uTint: coat.tint, uAmount: coat.amount, uGlow: coat.glow, uCovers: coat.covers,
    },
    head: {
      vertex: `attribute vec4 _surface; attribute vec3 _grain;\n${SHARED}`,
      fragment: `${SHARED}uniform vec2 uRange; uniform vec3 uTint, uGlow; uniform float uAmount, uCovers, uFine;\n${NOISE}`,
    },
    vertex: { begin_vertex: 'vRest = position; vSurface = _surface; vGrain = _grain;' },
    fragment: {
      color_fragment: COLOR,
      roughnessmap_fragment: 'roughnessFactor = mix(vSurface.x, 1., isLamp);',
      metalnessmap_fragment: 'metalnessFactor = vSurface.y;',
      normal_fragment_maps: BUMPS,
      emissivemap_fragment: LIGHT,
    },
  });
}
