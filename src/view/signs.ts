import * as THREE from 'three';
import { ICONS, type Badge } from './badges.ts';
import { createQuads, type Quad } from './quads.ts';

type Rgb = readonly [number, number, number];
interface Style { readonly disc: Rgb; readonly size: number; readonly ragged: number; readonly ring: 'patience' | Rgb }

const STYLES: Readonly<Record<Badge['tone'], Style>> = {
  human: { disc: [0.98, 0.94, 0.84], size: 0.62, ragged: 0, ring: 'patience' },
  zombie: { disc: [0.13, 0.2, 0.06], size: 0.68, ragged: 1, ring: 'patience' },
  cooking: { disc: [0.12, 0.12, 0.13], size: 0.44, ragged: 0, ring: [0.98, 0.72, 0.2] },
  ready: { disc: [0.1, 0.36, 0.14], size: 0.5, ragged: 0, ring: [0.45, 0.95, 0.35] },
  burning: { disc: [0.62, 0.07, 0.04], size: 0.58, ragged: 0, ring: [1, 0.85, 0.2] },
  chopping: { disc: [0.12, 0.12, 0.13], size: 0.44, ragged: 0, ring: [0.6, 0.85, 1] },
};
const FULL: Rgb = [0.36, 0.78, 0.27];
const HALF: Rgb = [0.98, 0.74, 0.15];
const EMPTY: Rgb = [0.93, 0.18, 0.1];

/** Green, then yellow, then red. */
function patienceColor(share: number): Rgb {
  const [from, to, t] = share > 0.5 ? [HALF, FULL, share * 2 - 1] : [EMPTY, HALF, share * 2];
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
}

const PAINT = `
uniform sampler2D uSheet; uniform float uTime; uniform vec3 uDiscs[${Object.keys(STYLES).length}];
void main() {
  float r = length(vAt), angle = atan(vAt.x, vAt.y);
  float ragged = vLook.w * (.035 * sin(angle * 9. + 1.) + .03 * sin(angle * 5. + uTime * 2.));
  float edge = fwidth(r) * 1.2;
  float body = 1. - smoothstep(.95 + ragged - edge, .95 + ragged, r);
  float inner = 1. - smoothstep(.76 + ragged - edge, .76 + ragged, r);
  float left = step(mod(angle + 6.28318, 6.28318) / 6.28318, vLook.y);
  vec3 disc = uDiscs[int(vLook.z + .5)];
  vec3 color = mix(mix(vec3(.05), vColor.rgb, left), disc, inner);
  color *= 1. - .35 * (smoothstep(.70 + ragged, .76 + ragged, r) - smoothstep(.76 + ragged, .80 + ragged, r));
  vec2 at = vAt * .62 + .5;
  if (inner > 0. && all(greaterThan(at, vec2(0.))) && all(lessThan(at, vec2(1.)))) {
    vec4 icon = texture2D(uSheet, vec2((vLook.x + at.x) / ${ICONS.length}., at.y));
    color = mix(color, icon.rgb, icon.a * inner);
  }
  gl_FragColor = vec4(color, 1.) * body * vColor.a;
}`;

/** Orders, patience and cooking progress as round signs that float over their place. */
export function createSigns(sheet: THREE.Texture) {
  const tones = Object.keys(STYLES);
  const time = { value: 0 };
  const quads = createQuads({
    capacity: 24, fragment: PAINT, depthTest: false,
    uniforms: { uSheet: { value: sheet }, uTime: time, uDiscs: { value: Object.values(STYLES).map(({ disc }) => new THREE.Vector3(...disc)) } },
  });
  const toQuad = ({ at, icon, tone, share, urgent }: Badge, scale: number): Quad => {
    const { size, ragged, ring } = STYLES[tone];
    const jump = urgent ? Math.abs(Math.sin(time.value * 7)) : 0;
    const color = ring === 'patience' ? patienceColor(share) : ring;
    return {
      at: { ...at, y: at.y + jump * 0.07 }, size: size * scale * (1 + jump * 0.1),
      color: [...color, 1], look: [ICONS.indexOf(icon), share, tones.indexOf(tone), ragged],
    };
  };
  return {
    mesh: quads.mesh,
    show(badges: readonly Badge[], now: number, scale: number): void {
      time.value = now;
      quads.show(badges.map((badge) => toQuad(badge, scale)));
    },
  };
}
