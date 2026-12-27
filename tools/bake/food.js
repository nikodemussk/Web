/* The dishes: each ingredient as it comes from the crate ("whole") and ready to serve ("prepared").
   The prepared steak is the one of the approved look test. The rest follow its method. */
import * as THREE from 'three';
import { sin, cos, abs, max, hypot, PI, mix, ss, rnd, reseed, n3, ell, cap, rbox, sm, net, M, detail, add, lat, merge } from './shapes.js';

const wet = detail({ roughness: 0.3 }, 260, 0.35);
const outline = (a) => 1 + 0.13 * sin(a * 2 + 0.6) + 0.07 * sin(a * 3) + 0.04 * sin(a * 5 + 1);
const steakShape = (x, y, z) => {
  const r = outline(Math.atan2(z, x));
  return ell(x, y, z, 0, 0.017, 0, 0.1 * r, 0.021, 0.068 * r) + (n3(x * 70, y * 70, z * 70) - 0.5) * 0.004;
};
const fatOf = (x, z) => {
  const a = Math.atan2(z, x);
  const R = hypot(x / 0.1, z / 0.068) / (1 + 0.13 * sin(a * 2 + 0.6) + 0.07 * sin(a * 3));
  const rim = ss(0.84, 0.95, R) * ss(-0.6, 0.4, sin(a) + 0.4);
  return max(rim, ss(0.62, 0.7, n3(x * 45, 3, z * 110 + x * 30)) * 0.45);
};
const steak = (paint) => net(steakShape, [-0.13, -0.015, -0.1], [0.13, 0.05, 0.1], 0.0036, paint);

const rawSteak = () => steak((x, y, z) => {
  const f = fatOf(x, z);
  const g = 0.75 + 0.5 * n3(x * 30, y * 30, z * 30);
  return [mix(0.5, 0.82, f) * g, mix(0.035, 0.6, f) * g, mix(0.04, 0.5, f) * g, 0];
});
const grilledSteak = () => steak((x, y, z, a, b) => {
  const f = fatOf(x, z);
  const g = 0.75 + 0.6 * n3(x * 30, y * 30, z * 30);
  const line = b > 0.5 ? ss(0.5, 0.8, sin((x + z * 0.55) * 150)) : 0;
  const c = [mix(0.13, 0.27, f) * g, mix(0.036, 0.105, f) * g, mix(0.013, 0.036, f) * g];
  return [...c.map((v) => v * mix(1, 0.15, line)), 0];
});

const fishShape = (x, y, z) => {
  const body = ell(x, y, z, 0.02, 0.024, 0, 0.115, 0.026, 0.047);
  const root = cap(x, y * 1.6, z, [-0.05, 0.036, 0], [-0.125, 0.03, 0], 0.03, 0.012);
  const spread = 0.012 + (-x - 0.115) * 0.95;
  const notch = abs(z) * 0.55 - 0.176;
  const tail = max(abs(y - 0.018) - 0.0045, abs(z) - spread, -0.112 - -x, -x + notch);
  const fin = max(abs(y - 0.02) - 0.004, rbox(x + z * 0.4, 0, z, 0.0, 0, -0.052, 0.045, 1, 0.022, 0.012));
  return sm(sm(sm(body, root, 0.03), tail, 0.012), fin, 0.01);
};
const eyeAt = (x, y, z) => (y > 0.02 ? hypot(x - 0.092, z + 0.008) : 1);
const gillAt = (x, z) => abs(hypot(x - 0.1, z) - 0.042);
const fish = (paint) => net(fishShape, [-0.2, -0.015, -0.085], [0.15, 0.06, 0.075], 0.0036, paint);
const rawFish = () => fish((x, y, z) => {
  const e = eyeAt(x, y, z);
  if (e < 0.0075) return [0.01, 0.01, 0.012, 0];
  if (e < 0.0125) return [0.85, 0.72, 0.3, 0];
  const back = ss(0.012, -0.03, z);
  const scale = 0.8 + 0.4 * n3(x * 120, y * 60, z * 120);
  const fin = x < -0.115 || z < -0.055 ? 0.6 : 1;
  const gill = x > 0.04 && gillAt(x, z) < 0.003 ? 0.35 : 1;
  return [mix(0.62, 0.05, back) * scale * fin * gill, mix(0.72, 0.17, back) * scale * fin * gill, mix(0.78, 0.33, back) * scale * fin * gill, 0];
});
const grilledFish = () => fish((x, y, z, a, b) => {
  if (eyeAt(x, y, z) < 0.009) return [0.75, 0.7, 0.6, 0];
  const g = 0.75 + 0.5 * n3(x * 40, y * 40, z * 40);
  const line = b > 0.5 && x > -0.1 ? ss(0.45, 0.8, sin((x - z * 0.7) * 170)) : 0;
  const edge = x < -0.115 || z < -0.055 ? 0.45 : 1;
  return [0.66 * g * edge * mix(1, 0.2, line), 0.32 * g * edge * mix(1, 0.14, line), 0.075 * g * edge * mix(1, 0.12, line), 0];
});

const mushroomShape = (x, y, z) => sm(max(ell(x, y, z, 0, 0.034, 0, 0.04, 0.03, 0.04), -(y - 0.027)), cap(x, y, z, [0, 0, 0], [0.003, 0.032, 0], 0.014, 0.012), 0.006);
const mushroomMesh = () => net(mushroomShape, [-0.052, -0.02, -0.052], [0.052, 0.075, 0.052], 0.0036, (x, y, z) => {
  const spot = ss(0.62, 0.68, n3(x * 70 + 3, y * 70, z * 70));
  return y > 0.029 ? [mix(0.55, 0.8, spot), mix(0.2, 0.62, spot), mix(0.085, 0.45, spot), 0] : [0.8, 0.68, 0.5, 0];
});
const sliceMesh = () => net((x, y, z) => max(mushroomShape(x, z + 0.03, 0), abs(y) - 0.0045), [-0.052, -0.012, -0.055], [0.052, 0.012, 0.045], 0.0036, (x, y, z) => {
  const gill = z > -0.004 && z < 0.006 ? 0.45 : 1;
  const rim = mushroomShape(x, z + 0.03, 0) > -0.005 ? 0.6 : 1;
  return [0.86 * gill * rim, 0.74 * gill * rim, 0.56 * gill * rim, 0];
});

const model = (name, scale, build) => {
  const g = new THREE.Group();
  build(g);
  g.scale.setScalar(scale);
  const top = new THREE.Group();
  top.name = name;
  top.add(g);
  return top;
};
const turned = (mesh, x, y, z) => { mesh.rotation.set(x, y, z); return mesh; };

function mushrooms(g) {
  const shape = mushroomMesh();
  const m = detail({ roughness: 0.5 }, 180, 0.2);
  turned(add(shape, m, -0.045, 0.016, 0.018, g), 0.12, 0.4, 0.14);
  turned(add(shape, m, 0.048, 0.016, 0.022, g), 0.05, 2.1, -0.16);
  turned(add(shape, m, 0.002, 0.018, -0.045, g), -0.14, 4, 0.05).scale.setScalar(1.18);
}

function salad(g) {
  lat([[0, 0], [0.05, 0], [0.085, 0.016], [0.106, 0.04], [0.109, 0.041], [0.088, 0.013], [0.05, -0.004], [0, -0.004]], M({ color: 0xf1ece2, roughness: 0.15 }), 0, 0.004, 0, g, 40);
  reseed(41);
  const leaf = M({ color: 0x3c7a1c, roughness: 0.5 });
  const pale = M({ color: 0x86b23a, roughness: 0.5 });
  for (let i = 0; i < 16; i++) {
    const p = new THREE.PlaneGeometry(0.05, 0.062, 3, 4);
    const at = p.attributes.position;
    for (let k = 0; k < at.count; k++) at.setZ(k, 0.012 * sin(at.getX(k) * 120 + at.getY(k) * 90 + i) + hypot(at.getX(k), at.getY(k)) * 0.22);
    p.computeVertexNormals();
    const a = i * 2.4;
    const r = 0.078 * Math.sqrt(i / 16);
    turned(add(merge([p, flipped(p)]), i % 3 ? leaf : pale, cos(a) * r, 0.03 + rnd(0, 0.012), sin(a) * r, g), -PI / 2 + rnd(-0.5, 0.5), rnd(-0.5, 0.5), a);
  }
  const slice = sliceMesh();
  const m = detail({ roughness: 0.5 }, 180, 0.2);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + 1;
    const r = 0.055 * Math.sqrt(i / 8);
    turned(add(slice, m, cos(a) * r, 0.05 + 0.004 * (i % 3), sin(a) * r, g), rnd(-0.35, 0.35), rnd(0, 6), rnd(-0.35, 0.35));
  }
}

function flipped(g) {
  const back = g.clone();
  back.index.array.reverse();
  for (let i = 0; i < back.attributes.normal.array.length; i++) back.attributes.normal.array[i] *= -1;
  return back;
}

function lemons(g) {
  for (const [x, z, r] of [[0.03, 0.05, 0.4], [-0.02, 0.058, -0.5]]) {
    const s = turned(new THREE.Group(), 0.5, r, 0);
    s.position.set(x, 0.034, z);
    g.add(s);
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 20), M({ color: 0xf2c417, roughness: 0.4 }), 0, 0, 0, s);
    add(new THREE.CylinderGeometry(0.0185, 0.0185, 0.0066, 20), M({ color: 0xfaf0a8, roughness: 0.35 }), 0, 0, 0, s);
  }
}

/** Metres at which the dishes are drawn. Bigger than life, so they read from the game camera. */
export const dishes = () => [
  model('meat-whole', 1.6, (g) => add(rawSteak(), wet, 0, 0, 0, g)),
  model('meat-prepared', 1.6, (g) => add(grilledSteak(), wet, 0, 0, 0, g)),
  model('fish-whole', 1.35, (g) => add(rawFish(), wet, 0.02, 0, 0, g)),
  model('fish-prepared', 1.35, (g) => { add(grilledFish(), wet, 0.02, 0, 0, g); lemons(g); }),
  model('mushroom-whole', 1.6, mushrooms),
  model('mushroom-prepared', 1.45, salad),
];

