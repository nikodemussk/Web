import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader, type GLTFLoaderPlugin, type GLTFParser } from 'three/addons/loaders/GLTFLoader.js';

const FILES = ['kitchen', 'food', 'chef', 'critic', 'madame', 'glutton', 'influencer', 'tycoon', 'date'] as const;
export type FileName = (typeof FILES)[number];
export type Models = (file: FileName) => THREE.Group;

/** Finds a part by name. Every name was checked when the file was loaded. */
export type Parts<Name extends string> = (name: Name) => THREE.Object3D;

/** Reads pictures as images. The default way fetches them, which strict pages forbid for data inside a model file. */
function withImageTextures(parser: GLTFParser): GLTFLoaderPlugin {
  parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
  return { name: 'image textures' };
}

/** Loads every model file. `onProgress` hears 0..1. */
export async function loadModels(onProgress: (share: number) => void): Promise<Models> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(withImageTextures);
  let done = 0;
  const load = async (file: FileName): Promise<readonly [FileName, THREE.Group]> => {
    const { scene } = await loader.loadAsync(new URL(`models/${file}.glb`, document.baseURI).href);
    onProgress(++done / FILES.length);
    return [file, scene];
  };
  const loaded = new Map(await Promise.all(FILES.map(load)));
  return (file) => {
    const model = loaded.get(file);
    if (!model) throw new Error(`Model file "${file}.glb" was not loaded`);
    return model;
  };
}

/** Checks that a model has all the named parts and returns the lookup. Says which file lacks which part. */
export function partsOf<Name extends string>(file: FileName, model: THREE.Object3D, names: readonly Name[]): Parts<Name> {
  const found = new Map<string, THREE.Object3D>();
  model.traverse((part) => found.set(nameOf(part), part));
  const missing = names.filter((name) => !found.has(name));
  if (missing.length) throw new Error(`Model file "${file}.glb" lacks: ${missing.join(', ')}. Run node tools/bake/bake.mjs ${file}`);
  return (name) => {
    const part = found.get(name);
    if (!part) throw new Error(`Model file "${file}.glb" lacks: ${name}`);
    return part;
  };
}

/** The loader rewrites names such as "station:bin-0". The original stays in the extras. */
function nameOf(part: THREE.Object3D): string {
  const original: unknown = part.userData.name;
  return typeof original === 'string' ? original : part.name;
}

const isMesh = (part: THREE.Object3D): part is THREE.Mesh => part instanceof THREE.Mesh;
export const isSkinned = (part: THREE.Object3D): part is THREE.SkinnedMesh => part instanceof THREE.SkinnedMesh;

export function meshesOf(model: THREE.Object3D): readonly THREE.Mesh[] {
  const parts: THREE.Object3D[] = [];
  model.traverse((part) => parts.push(part));
  return parts.filter(isMesh);
}
