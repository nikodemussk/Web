import * as THREE from 'three';
import type { Intent } from '../game/index.ts';

const LIFT = 0.01;

const RING = `
varying vec2 vUv; uniform float uTime;
void main() {
  vec2 p = vUv * 2. - 1.;
  float r = length(p), pulse = .5 + .5 * sin(uTime * 6.);
  float ring = smoothstep(.13, .06, abs(r - .8 + .05 * pulse));
  float dash = .55 + .45 * smoothstep(-.2, .2, sin(atan(p.y, p.x) * 6. + uTime * 2.));
  float alpha = max(ring * dash, .16 * (1. - smoothstep(.7, .8, r)));
  gl_FragColor = vec4(.75, 1., .28, alpha * .95);
}`;

/** Marks the spot the action button would use. */
export function createMarker() {
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthTest: false, depthWrite: false, fragmentShader: RING,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66).rotateX(-Math.PI / 2), material);
  mesh.renderOrder = -1;
  return {
    mesh,
    show(intent: Intent | null, height: number, now: number): void {
      time.value = now;
      mesh.visible = intent !== null;
      if (intent) mesh.position.set(intent.at.x, height + LIFT, intent.at.z);
    },
  };
}
