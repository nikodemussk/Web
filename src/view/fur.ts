import * as THREE from 'three';
import { NOISE } from './noise.ts';
import { patchMaterial, rangeOf } from './surface.ts';

const MOST_SHELLS = 24;
/** Coprime with the number of shells, so any first few of them are spread over the whole length. */
const STRIDE = 7;

const LIFT = `
vRest = position; vShell = aShell; vLength = _fur;
vec3 curl = vec3(noise(position * 38.), noise(position * 38. + 9.), noise(position * 38. + 21.)) - .5;
vec3 lean = (_comb.xyz - .5) * 2. * uFur.y + curl * 1.5;
lean -= normal * min(0., dot(lean, normal)) * .9;
vDensity = _comb.w * uFur.z;
transformed += (normal * (aShell - .25 * aShell * aShell) + lean * aShell * aShell * .75) * _fur * uFur.x * (.75 + .5 * noise(position * 60.));`;

const HAIRS = `
if (vLength < .04) discard;
vec3 cell = floor(vRest * vDensity);
float pick = hash(cell + 3.7);
vec3 root = cell + .5 + .55 * (vec3(hash(cell), hash(cell + 11.), hash(cell + 23.)) - .5);
float tall = mix(.45, 1., pick) * (.8 + .4 * noise(vRest * vDensity * .09));
if (vShell > tall || length(vRest * vDensity - root) > .66 * (1. - .72 * vShell / tall)) discard;
diffuseColor.rgb *= mix(.3, 1.22, pow(vShell / tall, .8)) * mix(.78, 1.2, pick);`;

const SHARED = 'varying vec3 vRest; varying float vShell, vLength, vDensity;\n';

/** Hair as a stack of thin shells over the skin. `setShells` trades looks for speed. */
export function growFur(skin: THREE.SkinnedMesh): { readonly mesh: THREE.SkinnedMesh; readonly setShells: (count: number) => void } {
  const source = [skin.material].flat()[0];
  if (!source) throw new Error(`Fur mesh "${skin.name}" has no material`);
  const { furLength, furComb, furDensity } = rangeOf(source);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(skin.geometry.index);
  for (const [name, attribute] of Object.entries(skin.geometry.attributes)) geometry.setAttribute(name, attribute);
  const heights = Float32Array.from({ length: MOST_SHELLS }, (_, i) => (((i * STRIDE) % MOST_SHELLS) + 1) / MOST_SHELLS);
  geometry.setAttribute('aShell', new THREE.InstancedBufferAttribute(heights, 1));
  geometry.instanceCount = MOST_SHELLS;

  const material = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), 'fur', {
    uniforms: { uFur: { value: new THREE.Vector3(furLength, furComb, furDensity) } },
    head: {
      vertex: `attribute float aShell, _fur; attribute vec4 _comb; uniform vec3 uFur;\n${SHARED}${NOISE}`,
      fragment: SHARED + NOISE,
    },
    vertex: { begin_vertex: LIFT },
    fragment: { color_fragment: HAIRS },
  });
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skin.skeleton, skin.bindMatrix);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, setShells: (count) => (geometry.instanceCount = Math.min(MOST_SHELLS, count)) };
}
