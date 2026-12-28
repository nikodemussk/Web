import * as THREE from 'three';
import { createCamera, type Subject } from './camera.ts';
import { createLens } from './lens.ts';
import { createLights, type Lights } from './light.ts';
import type { Moment } from './motion.ts';
import { createResolutionControl, EFFECTS, type Ratio } from './resolution.ts';
import { fineDetail } from './surface.ts';

export interface Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  /** Signs and marks, drawn on top without the film look. */
  readonly overlay: THREE.Scene;
  readonly lights: Lights;
  readonly camera: THREE.PerspectiveCamera;
  /** Shakes the picture. 1 is a hard hit. */
  readonly kick: (strength: number) => void;
  readonly render: (frameMs: number, chef: Subject, now: Moment) => void;
}

function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping; // the lens does it
  return renderer;
}

/** Answers true when the canvas has another size than at the last question. */
function watchSize(canvas: HTMLCanvasElement): () => boolean {
  let resized = true;
  new ResizeObserver(() => (resized = true)).observe(canvas);
  return () => {
    const answer = resized;
    resized = false;
    return answer;
  };
}

/** Renderer, camera and light. Follows the canvas size and lowers the quality when frames are slow. */
export function createStage(canvas: HTMLCanvasElement, setFurShells: (count: number) => void): Stage {
  const renderer = createRenderer(canvas);
  const [scene, overlay] = [new THREE.Scene(), new THREE.Scene()];
  const view = createCamera();
  const lights = createLights(scene, renderer);
  const lens = createLens(renderer, scene, view.camera);
  const resolution = createResolutionControl();
  const isResized = watchSize(canvas);
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current: Ratio | null = null;
  let frames = 0;

  const fit = (ratio: Ratio): void => {
    const [width, height] = [Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight)];
    const pixels = Math.min(devicePixelRatio, ratio);
    renderer.setPixelRatio(pixels);
    renderer.setSize(width, height, false);
    lens.resize(width, height, pixels);
    view.resize(width / height);
  };
  const adapt = (ratio: Ratio): void => {
    const { shadow, furShells, samples, bloom, grain } = EFFECTS[ratio];
    lights.setShadowSize(shadow.size);
    lens.setEffects({ samples, bloom });
    setFurShells(furShells);
    fineDetail.value = grain ? 1 : 0;
  };
  const render = (frameMs: number, chef: Subject, now: Moment): void => {
    const ratio = resolution(frameMs);
    if (ratio !== current) adapt(ratio);
    if (isResized() || ratio !== current) fit(ratio);
    current = ratio;
    view.follow(chef, now);
    renderer.shadowMap.needsUpdate = frames++ % EFFECTS[ratio].shadow.every === 0;
    lens.render();
    renderer.autoClear = false;
    renderer.render(overlay, view.camera);
    renderer.autoClear = true;
  };
  return { renderer, scene, overlay, lights, camera: view.camera, kick: (strength) => view.kick(isCalm ? 0 : strength), render };
}
