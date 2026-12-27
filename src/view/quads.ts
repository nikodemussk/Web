import * as THREE from 'three';

/** One small picture that always faces the camera. */
export interface Quad {
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  readonly size: number;
  readonly color: readonly [red: number, green: number, blue: number, alpha: number];
  /** Four numbers for the shader. What they mean is up to it. */
  readonly look: readonly [number, number, number, number];
}

const FACE_CAMERA = `
attribute vec4 aSpot, aColor, aLook;
varying vec2 vAt; varying vec4 vColor, vLook;
void main() {
  vAt = position.xy * 2.; vColor = aColor; vLook = aLook;
  vec4 middle = viewMatrix * vec4(aSpot.xyz, 1.);
  middle.xy += position.xy * aSpot.w;
  gl_Position = projectionMatrix * middle;
}`;

interface Setup {
  readonly capacity: number;
  /** GLSL with a main() that reads vAt (-1..1), vColor and vLook. */
  readonly fragment: string;
  readonly uniforms?: THREE.ShaderMaterialParameters['uniforms'];
  readonly depthTest?: boolean;
}

/** Draws many quads in one call. `show` replaces them all. */
export function createQuads({ capacity, fragment, uniforms = {}, depthTest = true }: Setup) {
  const geometry = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.getAttribute('position'));
  const attribute = (name: string): THREE.InstancedBufferAttribute => {
    const data = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, data);
    return data;
  };
  const [spot, color, look] = [attribute('aSpot'), attribute('aColor'), attribute('aLook')];
  const material = new THREE.ShaderMaterial({
    vertexShader: FACE_CAMERA,
    fragmentShader: `varying vec2 vAt; varying vec4 vColor, vLook;\n${fragment}`,
    uniforms, depthTest, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // colour times alpha is up to the shader
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    show(quads: readonly Quad[]): void {
      geometry.instanceCount = Math.min(capacity, quads.length);
      quads.slice(0, capacity).forEach((quad, i) => {
        spot.setXYZW(i, quad.at.x, quad.at.y, quad.at.z, quad.size);
        color.setXYZW(i, ...quad.color);
        look.setXYZW(i, ...quad.look);
      });
      for (const data of [spot, color, look]) data.needsUpdate = true;
    },
  };
}
