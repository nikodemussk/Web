import * as THREE from 'three';
import { createResolutionControl } from './resolution.ts';

interface Stage {
  readonly scene: THREE.Scene;
  readonly render: (frameMs: number) => void;
}

/** Scene, camera and renderer. Follows the canvas size and lowers the resolution when frames are slow. */
export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
  camera.position.set(0, 6.2, 5.2);
  camera.lookAt(0, 0, 0);
  new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
  }).observe(canvas);

  const resolution = createResolutionControl();
  return {
    scene,
    render(frameMs) {
      const ratio = Math.min(devicePixelRatio, resolution(frameMs));
      if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio); // rebuilds the picture buffer
      renderer.render(scene, camera);
    },
  };
}
