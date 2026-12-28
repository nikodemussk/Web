import * as THREE from 'three';
import { COUNTER, GRID, ROOM, type Tile } from '../data/kitchen.ts';

const LIFT = 0.012;
/** Bright enough to read on the dark floor, and red where nothing can stand. */
const PAINT = `
varying vec2 vTile; uniform vec2 uAt; uniform float uBad; uniform float uFree;
void main() {
  vec2 cell = fract(vTile), edge = min(cell, 1. - cell);
  float line = 1. - smoothstep(.012, .035, min(edge.x, edge.y));
  bool walkway = vTile.y < uFree;
  float stripes = walkway ? smoothstep(.45, .55, fract((vTile.x + vTile.y) * 2.)) * .1 : 0.;
  float here = all(equal(floor(vTile), uAt)) ? 1. : 0.;
  float frame = here * (1. - smoothstep(.06, .1, min(edge.x, edge.y)));
  vec3 mark = mix(vec3(.5, 1., .3), vec3(1., .16, .08), uBad);
  gl_FragColor = vec4(mix(vec3(1., .78, .45), mark, here), max(max(line * (walkway ? .15 : .42), stripes), here * .35 + frame));
}`;

interface Mark { readonly at: Tile; readonly problem: unknown }

/** The tiles of the floor while the player moves furniture. */
export function createBlueprint() {
  const [at, bad] = [{ value: new THREE.Vector2() }, { value: 0 }];
  const { cell, cols, rows, firstFreeRow } = GRID;
  const material = new THREE.ShaderMaterial({
    uniforms: { uAt: at, uBad: bad, uFree: { value: firstFreeRow } }, transparent: true, depthWrite: false, fragmentShader: PAINT,
    vertexShader: `varying vec2 vTile; void main() { vTile = vec2(uv.x * ${cols}., (1. - uv.y) * ${rows}.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  });
  const [width, depth] = [cols * cell, rows * cell];
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), material);
  mesh.position.set(ROOM.x0 + width / 2, LIFT, COUNTER.z1 + depth / 2);
  mesh.visible = false;
  return {
    mesh,
    show(mark: Mark | null): void {
      mesh.visible = mark !== null;
      if (!mark) return;
      at.value.set(mark.at.col, mark.at.row);
      bad.value = mark.problem ? 1 : 0;
    },
  };
}
