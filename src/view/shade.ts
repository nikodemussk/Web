import * as THREE from 'three';
import { GRID } from '../data/kitchen.ts';

const REACH = 1.45;
const LIFT = 0.006;
const PAINT = `
varying vec2 vAt;
void main() {
  vec2 out_ = max(abs(vAt) - .69, 0.) / .31;
  gl_FragColor = vec4(0., 0., 0., .62 * pow(max(0., 1. - length(out_)), 2.));
}`;

/** The soft dark edge where something stands on the floor. The key light alone makes things float. */
export function createShade(): THREE.Mesh {
  const size = GRID.cell * REACH;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fragmentShader: PAINT,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material);
  mesh.position.y = LIFT;
  return mesh;
}
