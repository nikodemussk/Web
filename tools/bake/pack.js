/* Turns a generated model into few meshes: one skinned mesh per kind of surface, simplified, with the
   surface numbers stored per vertex. src/view/surface.ts and src/view/fur.ts read them back. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { MeshoptSimplifier } from 'meshoptimizer';

/** Attributes are stored as 0..1. These are the values that 1 stands for. */
export const RANGE = { grainScale: 800, grainAmount: 1, furLength: 0.03, furComb: 1.25, furDensity: 500 };
const PART = { none: 0, skin: 0.25, white: 0.5, iris: 0.75, lamp: 1 };
const GRID = 8192;

const white = new THREE.Color(1, 1, 1);
const snap = (v) => Math.round(v * GRID) / GRID;

function* meshesOf(root) {
  const all = [];
  root.traverse((o) => { if (o.isMesh) all.push(o); });
  for (const o of all) yield o;
}

/** Lays a tiled texture on from the side each triangle faces, so its scale and grain are the same everywhere. */
function wrap(g, density) {
  const flat = g.index ? g.toNonIndexed() : g;
  const { position } = flat.attributes;
  const uv = new Float32Array(position.count * 2);
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < position.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, i + k));
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    [a, b, c].forEach((v, k) => uv.set(y >= x && y >= z ? [v.x * density, -v.z * density] : x > z ? [v.z * density, v.y * density] : [v.x * density, v.y * density], (i + k) * 2));
  }
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return mergeVertices(flat, 1e-5);
}

/** Position, normal, colour, fur length and uv of one mesh, in the space of the whole model at rest. */
function flatten(mesh) {
  const { material } = mesh;
  const { tiles } = material.userData;
  let g = mesh.geometry.clone();
  for (const name of Object.keys(g.attributes)) {
    if (!['position', 'normal', 'color', 'aFur', ...(material.map ? ['uv'] : [])].includes(name)) g.deleteAttribute(name);
  }
  if (!g.index) g = mergeVertices(g, 1e-5);
  g.applyMatrix4(mesh.matrixWorld);
  if (tiles) g = wrap(g, tiles);
  if (mesh.matrixWorld.determinant() < 0) g.index.array.reverse();
  const n = g.attributes.position.count;
  const tint = material.color ?? white;
  const from = material.vertexColors ? g.attributes.color : undefined;
  const color = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    color[i * 3] = Math.min(1, tint.r * (from ? from.getX(i) : 1));
    color[i * 3 + 1] = Math.min(1, tint.g * (from ? from.getY(i) : 1));
    color[i * 3 + 2] = Math.min(1, tint.b * (from ? from.getZ(i) : 1));
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return material.map ? g : mergeVertices(g, 1e-5);
}

/** Fewer triangles where shape and colour allow it. `error` is in metres. */
function simplify(g, error, colourWeight = 5) {
  const n = g.attributes.position.count;
  if (n < 40) return g;
  const has = g.attributes.aFur ? 7 : 6;
  const extra = new Float32Array(n * has);
  for (let i = 0; i < n; i++) {
    extra.set([g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i),
      Math.sqrt(g.attributes.color.getX(i)), Math.sqrt(g.attributes.color.getY(i)), Math.sqrt(g.attributes.color.getZ(i))], i * has);
    if (has === 7) extra[i * has + 6] = g.attributes.aFur.getX(i) * 30;
  }
  const size = MeshoptSimplifier.getScale(new Float32Array(g.attributes.position.array), 3);
  const w = (error / size) * 4;
  const [index] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(g.index.array), new Float32Array(g.attributes.position.array), 3, extra, has,
    [w * 0.35, w * 0.35, w * 0.35, w * colourWeight, w * colourWeight, w * colourWeight, w * 2.2].slice(0, has), null, 0, error / size, ['Prune'],
  );
  const used = new Map();
  const order = [];
  const next = Uint32Array.from(index, (i) => {
    if (!used.has(i)) { used.set(i, order.length); order.push(i); }
    return used.get(i);
  });
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const data = new Float32Array(order.length * a.itemSize);
    order.forEach((from, to) => { for (let k = 0; k < a.itemSize; k++) data[to * a.itemSize + k] = a.getComponent(from, k); });
    out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  out.setIndex(new THREE.BufferAttribute(next, 1));
  return out;
}

const fill = (n, values) => {
  const data = new Float32Array(n * values.length);
  for (let i = 0; i < n; i++) data.set(values, i * values.length);
  return new THREE.BufferAttribute(data, values.length);
};

/** roughness, metalness, part, sheen | scale, amount and weave of the fine grain */
function describe(g, mesh, joint) {
  const { material } = mesh;
  if (material.map) { g.deleteAttribute('aFur'); if (joint < 0) return g; }
  const n = g.attributes.position.count;
  const [scale, amount, weave] = material.userData.grain ?? [0, 0, 0];
  const size = mesh.matrixWorld.getMaxScaleOnAxis();
  const coat = (material.clearcoat ?? 0) > 0.5 ? 0.45 : 1;
  g.setAttribute('surface', fill(n, [(material.roughness ?? 1) * coat, material.metalness ?? 0, PART[material.userData.part ?? 'none'], Math.min(1, material.sheen ?? 0)]));
  g.setAttribute('grain', fill(n, [Math.min(1, scale / size / RANGE.grainScale), Math.min(1, amount / RANGE.grainAmount), weave ? 1 : 0]));
  if (joint >= 0) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : joint)), 4));
    g.setAttribute('skinWeight', fill(n, [1, 0, 0, 0]));
  }
  return g;
}

/** The triangles that carry fur, with the direction it is combed in. */
function furOf(g, mesh) {
  const { comb, dens } = mesh.userData.fur;
  const size = mesh.matrixWorld.getMaxScaleOnAxis();
  const length = g.attributes.aFur;
  const kept = [];
  for (let t = 0; t < g.index.count; t += 3) {
    const tri = [0, 1, 2].map((k) => g.index.getX(t + k));
    if (tri.some((i) => length.getX(i) > 0.002)) kept.push(...tri);
  }
  if (!kept.length) return null;
  const fur = g.clone();
  fur.setIndex(kept);
  const n = length.count;
  fur.setAttribute('fur', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => Math.min(1, (length.getX(i) * size) / RANGE.furLength)), 1));
  fur.setAttribute('comb', fill(n, [...comb.map((c) => c / RANGE.furComb / 2 + 0.5), Math.min(1, dens / size / RANGE.furDensity)]));
  for (const name of ['aFur', 'surface', 'grain']) fur.deleteAttribute(name);
  return compact(fur);
}

/** Drops vertices that no triangle uses. */
function compact(g) {
  const flat = g.toNonIndexed();
  return mergeVertices(flat, 1e-6);
}

export function join(list) {
  const names = Object.keys(list[0].attributes);
  const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const { itemSize, array } = list[0].attributes[name];
    const data = new array.constructor(count * itemSize);
    let at = 0;
    for (const g of list) { data.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(data, itemSize));
  }
  const index = [];
  let base = 0;
  for (const g of list) { for (const i of g.index.array) index.push(i + base); base += g.attributes.position.count; }
  out.setIndex(index);
  const { position: p, normal } = out.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) { v.fromBufferAttribute(normal, i); if (v.lengthSq() < 1e-8) v.set(0, 1, 0); v.normalize(); normal.setXYZ(i, v.x, v.y, v.z); }
  for (let i = 0; i < p.array.length; i++) p.array[i] = snap(p.array[i]);
  return out;
}

const alphaOf = (m) => (m.transparent && !m.map ? m.opacity : 1);
const isGlass = (m) => alphaOf(m) < 1;

/** Which merged mesh a part belongs to. Parts with their own picture, and the hat, stay apart. */
function bucketOf(mesh, layerOf) {
  const { material } = mesh;
  const layer = layerOf(mesh);
  if (layer) return layer;
  if (material.name) return material.name;
  if (material.map) return 'picture';
  return isGlass(material) ? 'glass' : 'solid';
}

function skeletonOf(root, rig) {
  const joints = new Map(Object.entries(rig).map(([name, o]) => [o, name]));
  const names = Object.keys(rig);
  const bones = new Map(names.map((name) => { const b = new THREE.Bone(); b.name = name; return [name, b]; }));
  for (const [o, name] of joints) {
    let up = o.parent;
    while (up && !joints.has(up)) up = up.parent;
    const local = up ? up.matrixWorld.clone().invert().multiply(o.matrixWorld) : o.matrixWorld.clone();
    local.decompose(bones.get(name).position, bones.get(name).quaternion, bones.get(name).scale);
    if (up) bones.get(joints.get(up)).add(bones.get(name));
  }
  const inverses = names.map((name) => rig[name].matrixWorld.clone().invert());
  const jointOf = (o) => { let up = o; while (!joints.has(up)) up = up.parent; return names.indexOf(joints.get(up)); };
  return { top: bones.get(names[0]), skeleton: new THREE.Skeleton([...bones.values()], inverses), jointOf };
}

/** One group with a skinned mesh per bucket. `layers` names meshes that must stay switchable, such as faces. */
export function packRigged(name, { root, rig, layers = {} }, error) {
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  const { top, skeleton, jointOf } = skeletonOf(root, rig);
  const layerOf = (mesh) => Object.keys(layers).find((key) => { let up = mesh; while (up) { if (up === layers[key]) return true; up = up.parent; } return false; });
  const buckets = new Map();
  const put = (key, g, material) => { if (!buckets.has(key)) buckets.set(key, { list: [], material }); buckets.get(key).list.push(g); };
  for (const mesh of meshesOf(root)) {
    const joint = jointOf(mesh);
    const key = bucketOf(mesh, layerOf);
    const g = describe(simplify(flatten(mesh), mesh.userData.error ?? error, mesh.userData.colourWeight), mesh, joint);
    if (mesh.userData.fur) { const fur = furOf(g, mesh); if (fur) put('fur', fur, null); }
    g.deleteAttribute('aFur');
    if (key === 'glass') withAlpha(g, alphaOf(mesh.material));
    put(key, g, mesh.material);
  }
  const model = new THREE.Group();
  model.name = name;
  model.add(top);
  for (const [key, { list, material }] of buckets) {
    const skinned = new THREE.SkinnedMesh(join(list), materialOf(key, material));
    skinned.name = `${name}-${key}`;
    skinned.userData = { surface: key };
    model.add(skinned);
    skinned.bind(skeleton, new THREE.Matrix4());
  }
  return model;
}

function withAlpha(g, alpha) {
  const { color } = g.attributes;
  const data = new Float32Array(color.count * 4);
  for (let i = 0; i < color.count; i++) data.set([color.getX(i), color.getY(i), color.getZ(i), alpha], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(data, 4));
}

export function materialOf(key, source) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.name = key;
  if (source?.userData.tiles) Object.assign(m, { map: source.map, normalMap: source.normalMap, normalScale: source.normalScale, roughnessMap: source.roughnessMap, metalnessMap: source.roughnessMap, metalness: source.metalness, roughness: source.roughnessMap ? 1 : source.roughness });
  else if (source?.map) Object.assign(m, { map: source.map, vertexColors: false, metalness: 0, roughness: 0.6, transparent: source.transparent });
  if (key === 'glass') { m.transparent = true; m.depthWrite = false; }
  if (source?.side === THREE.DoubleSide || key === 'hat') m.side = THREE.DoubleSide;
  m.userData = { range: RANGE };
  return m;
}

/** Still models: one mesh per surface, no joints. */
export function packStill(name, root, error) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  for (const mesh of meshesOf(root)) {
    const key = bucketOf(mesh, () => mesh.userData.layer);
    const g = describe(simplify(flatten(mesh), mesh.userData.error ?? error, mesh.userData.colourWeight), mesh, -1);
    g.deleteAttribute('aFur');
    if (key === 'glass') withAlpha(g, alphaOf(mesh.material));
    if (!buckets.has(key)) buckets.set(key, { list: [], material: mesh.material });
    buckets.get(key).list.push(g);
  }
  const model = new THREE.Group();
  model.name = name;
  for (const [key, { list, material }] of buckets) {
    const mesh = new THREE.Mesh(join(list), materialOf(key, material));
    mesh.name = buckets.size > 1 ? `${name}-${key}` : name;
    mesh.userData = { surface: key };
    model.add(mesh);
  }
  return model;
}

export async function toGlb(object) {
  const buffer = await new GLTFExporter().parseAsync(object, { binary: true, onlyVisible: false });
  const bytes = new Uint8Array(buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}

export const countOf = (object) => {
  const out = {};
  object.traverse((o) => { if (o.isMesh) out[o.name] = o.geometry.index.count / 3; });
  return out;
};
export const ready = MeshoptSimplifier.ready;
