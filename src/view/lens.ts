import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const EXPOSURE = 1.6;

/** Film look in one pass: AgX tone curve, more contrast, cool shadows and warm lights, dark corners. */
const FILM = {
  uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: EXPOSURE } },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    #include <tonemapping_pars_fragment>
    void main() {
      vec3 color = AgXToneMapping(max(texture2D(tDiffuse, vUv).rgb, 0.));
      color = sRGBTransferOETF(vec4(color, 1.)).rgb;
      vec2 off = vUv - .5;
      color *= 1. - smoothstep(.18, .75, dot(off, off)) * .55;
      color = smoothstep(-.02, .95, color) * .55 + color * .5;
      float light = dot(color, vec3(.3, .6, .1));
      color = mix(vec3(light), color, 1.16);
      gl_FragColor = vec4(color * mix(vec3(.95, .99, 1.05), vec3(1.01, 1., .985), light), 1.);
    }`,
};

interface Lens {
  readonly render: () => void;
  readonly resize: (width: number, height: number, ratio: number) => void;
  readonly setEffects: (effects: { samples: number; bloom: boolean }) => void;
}

/** Draws the scene through the film look. */
export function createLens(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Lens {
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.28, 0.6, 1.3);
  const film = new THREE.ShaderMaterial(FILM);
  film.toneMapped = false;
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(film));
  return {
    render: () => composer.render(0),
    resize(width, height, ratio) {
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
    },
    setEffects(effects) {
      bloom.enabled = effects.bloom;
      for (const target of [composer.renderTarget1, composer.renderTarget2]) {
        if (target.samples === effects.samples) continue;
        target.samples = effects.samples;
        target.dispose(); // the next frame makes it again with the new number of samples
      }
    },
  };
}
