/* Look test generator, part 5: the kitchen. The surfaces, cabinets, pans, lamps and shelves come from the
   approved look test (realistic.html). Their places come from src/data/kitchen.ts, which bake.mjs passes in,
   so a station is always drawn exactly where the rules have it. */
import * as THREE from 'three';
import { V, sin, cos, abs, min, max, hypot, PI, mix, ss, rnd, reseed, surfaces, M, rb, bx, tube, add, lat, rod, grp } from './shapes.js';
import { dishes } from './food.js';

const TOP = 0.92;
const WALL_Z = -2.95;
const WALL_X = 3.35;
/** Tall enough to fill a phone screen, but dark from `DIM` up. */
const WALL_H = 9;
const DIM = 3;

/* ---------- materials ---------- */
const lamp = (color, power) => M({ color, roughness: power / 8, userData: { part: 'lamp' } });
const BLACK = M({ color: 0x0c0d0e, roughness: 0.35 });
const RUBBER = M({ color: 0x111214, roughness: 0.75 });
const PORCELAIN = M({ color: 0xd2ccc2, roughness: 0.14 });
const CHROME = M({ color: 0xe8e8e6, metalness: 1, roughness: 0.12 });
const PAPER = M({ color: 0xe6e6e2, roughness: 0.7 });
const GLASS = M({ color: 0x0a0c0e, roughness: 0.05 });
const LEATHER = M({ color: 0x7a1414, roughness: 0.38 });
let STEEL, DARK, IRON, COPPER, QUARTZ, WOOD, OAK, FLOOR, SLATE;

function prepare() {
  const s = surfaces();
  const tiled = (name, maps, density, o) => {
    const m = M({ ...maps, ...o });
    m.name = name;
    m.userData.tiles = density;
    return m;
  };
  const steel = (color) => tiled('steel', s.brush, 1.5, { color, metalness: 0.88 });
  const cast = (color, metalness) => tiled('cast', s.metalTx, 1.6, { color, metalness });
  const wood = (color) => tiled('wood', s.wood, 1.8, { color, metalness: 0 });
  STEEL = steel(0xd6dade); DARK = steel(0x6d737a);
  IRON = cast(0x1f1f21, 0.95); COPPER = cast(0xe8936a, 0.95);
  WOOD = wood(0xf6e6cc); OAK = wood(0x7c7a7c);
  QUARTZ = tiled('quartz', s.quartz, 1, { metalness: 0, color: 0xc4c4c4 });
  /* The wet patches of the look test read as shadows of people from the game camera, so the floor has one gloss. */
  FLOOR = tiled('floor', { ...s.stone, roughnessMap: null }, 0.38, { metalness: 0, roughness: 0.5, color: 0xccd4e0, normalScale: new THREE.Vector2(0.5, 0.5) });
  SLATE = tiled('slate', s.wall, 0.42, { metalness: 0 });
}

/* ---------- small things ---------- */
const box = (w, h, d, m, x, y, z, p, r = 0.008) => add(min(w, h, d) > 0.02 ? rb(w, h, d, min(r, w / 3, h / 3, d / 3)) : bx(w, h, d), m, x, y, z, p);
const plate = (x, y, z, p, k = 1) => { const o = lat([[0, 0.004], [0.075, 0.004], [0.085, 0.012], [0.14, 0.02], [0.142, 0.023], [0.085, 0.017], [0.075, 0.009], [0, 0.009]], PORCELAIN, x, y, z, p, 40); o.scale.set(k, 1, k); return o; };
const plates = (x, y, z, n, p) => { for (let i = 0; i < n; i++) lat([[0, 0], [0.07, 0], [0.112, 0.012], [0.114, 0.016], [0.07, 0.006]], PORCELAIN, x, y + i * 0.0125, z, p, 18); };
const trays = (x, y, z, n, p) => { for (let i = 0; i < n; i++) box(0.34, 0.012, 0.24, STEEL, x + (i % 2) * 0.008, y + 0.008 + i * 0.016, z, p); };
const pot = (x, y, z, r, h, p, m = STEEL) => {
  lat([[0, 0], [r, 0], [r, h], [r + 0.007, h + 0.004], [r - 0.006, h + 0.002], [r - 0.008, 0.015], [0, 0.012]], m, x, y, z, p, 28);
  for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.03, 0.007, 6, 10, PI), m, x + s * r, y + h * 0.78, z, p).rotation.set(PI / 2, 0, s * -PI / 2);
};
const tub = (x, y, z, color, p) => {
  for (const s of [-1, 1]) { box(0.13, 0.075, 0.006, STEEL, x, y + 0.037, z + s * 0.08, p); box(0.006, 0.075, 0.16, STEEL, x + s * 0.065, y + 0.037, z, p); }
  add(new THREE.SphereGeometry(1, 12, 6, 0, PI * 2, 0, PI / 2), M({ color, roughness: 0.5 }), x, y + 0.045, z, p).scale.set(0.061, 0.03, 0.076);
};
/** Copper outside, dark iron inside, so the food in it stands out. */
function pan(r, h, x, y, z, angle, p) {
  const g = grp(x, y, z, angle, p);
  lat([[0, 0], [r * 0.86, 0], [r * 0.95, h * 0.2], [r, h], [r + 0.009, h + 0.004]], COPPER, 0, 0, 0, g, 40);
  lat([[r + 0.009, h + 0.004], [r - 0.004, h], [r * 0.92, h * 0.25], [r * 0.84, 0.01], [0, 0.01]], IRON, 0, 0, 0, g, 40);
  const k = box(r * 1.5, 0.018, 0.03, STEEL, r * 1.68, h * 0.95, 0, g);
  k.rotation.z = 0.12;
  return g;
}
const knife = (x, y, z, angle, p) => {
  const g = grp(x, y, z, angle, p);
  const b = new THREE.Shape();
  b.moveTo(0, 0); b.lineTo(0.2, 0); b.quadraticCurveTo(0.17, 0.045, 0.08, 0.045); b.lineTo(0, 0.045);
  add(new THREE.ExtrudeGeometry(b, { depth: 0.004, bevelEnabled: false }), CHROME, 0, 0, 0, g).rotation.x = -PI / 2;
  box(0.12, 0.022, 0.03, BLACK, -0.06, 0.006, -0.022, g);
};

/* ---------- cabinets, seen from +z of their own group ---------- */
function handle(x, y, w, z, g) { rod(0.009, w, STEEL, x, y, z + 0.035, 'x', g); for (const s of [-1, 1]) rod(0.006, 0.03, STEEL, x + s * w * 0.4, y, z + 0.018, 'z', g); }
const FRONTS = {
  door(g, x, w, z) { box(w - 0.014, 0.68, 0.026, STEEL, x, 0.5, z, g); handle(x, 0.77, w * 0.5, z, g); },
  drawers(g, x, w, z) { for (const [y, h] of [[0.755, 0.18], [0.56, 0.18], [0.3, 0.3]]) { box(w - 0.014, h, 0.026, STEEL, x, y, z, g); handle(x, y + h * 0.22, w * 0.55, z, g); } },
  fridge(g, x, w, z) {
    box(w - 0.014, 0.68, 0.03, DARK, x, 0.5, z, g); handle(x, 0.72, w * 0.5, z, g);
    box(0.12, 0.05, 0.01, GLASS, x - w * 0.28, 0.79, z + 0.016, g); add(bx(0.05, 0.016, 0.004), lamp(0x3aa0ff, 5), x - w * 0.28, 0.79, z + 0.024, g);
  },
  open(g, x, w, z) { box(w - 0.02, 0.66, 0.02, RUBBER, x, 0.5, z - 0.06, g); box(w - 0.02, 0.02, 0.1, STEEL, x, 0.47, z - 0.02, g); for (let i = 0; i < 2; i++) pot(x - w * 0.22 + i * w * 0.44, 0.48, z + 0.02, 0.08, 0.13, g); trays(x, 0.18, z, 7, g); },
};
/** A run of cabinets with worktop. `width` is along x, the front faces +z at `depth` / 2. */
function bench(g, width, depth, top, fronts) {
  box(width, 0.05, depth, top, 0, TOP - 0.025, 0, g, 0.012);
  box(width - 0.02, 0.76, depth - 0.06, DARK, 0, 0.49, -0.02, g);
  box(width - 0.06, 0.1, depth - 0.12, RUBBER, 0, 0.05, -0.02, g);
  const w = width / fronts.length;
  fronts.forEach((kind, i) => FRONTS[kind](g, -width / 2 + (i + 0.5) * w, w, depth / 2 - 0.035));
}
function shelf(g, width, y, z, x = 0) {
  box(width, 0.024, 0.28, STEEL, x, y, z, g);
  for (const s of [-1, 1]) box(0.014, 0.12, 0.22, STEEL, x + s * width * 0.42, y - 0.07, z, g);
  add(bx(width * 0.94, 0.008, 0.016), lamp(0xfff0dc, 3.5), x, y - 0.016, z + 0.1, g);
}

/* ---------- stations ---------- */
const spots = [];
const spot = (name, x, y, z) => spots.push({ name, at: [x, y, z] });

function range(root, stoves, block) {
  const x0 = block.x0, x1 = -1.27, w = x1 - x0, cx = (x0 + x1) / 2, front = block.z1;
  box(w, 0.8, 0.53, STEEL, cx, 0.5, front - 0.275, root, 0.01);
  box(w, 0.1, 0.45, RUBBER, cx, 0.05, front - 0.29, root);
  box(w + 0.01, 0.04, 0.56, STEEL, cx, TOP - 0.02, front - 0.275, root, 0.01);
  for (const { id, at } of stoves) {
    const { x, z } = at;
    box(0.56, 0.014, 0.48, IRON, x, TOP + 0.007, z + 0.01, root);
    add(new THREE.TorusGeometry(0.11, 0.013, 6, 28), STEEL, x, TOP + 0.02, z, root).rotation.x = PI / 2;
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; box(0.2, 0.02, 0.02, IRON, x + cos(a) * 0.14, TOP + 0.036, z + sin(a) * 0.14, root).rotation.y = -a; }
    pan(0.2, 0.05, x, TOP + 0.046, z, -0.95, root);
    spot(`station:${id}`, x, TOP + 0.06, z);
    /* oven under it */
    box(0.54, 0.44, 0.03, BLACK, x, 0.4, front - 0.005, root);
    add(new THREE.PlaneGeometry(0.4, 0.22), lamp(0xff7a24, 3.4), x, 0.4, front + 0.0115, root);
    for (const y of [0.35, 0.44]) add(bx(0.4, 0.008, 0.006), IRON, x, y, front + 0.014, root);
    rod(0.013, 0.48, STEEL, x, 0.57, front + 0.05, 'x', root);
    for (const s of [-1, 1]) rod(0.008, 0.05, STEEL, x + s * 0.2, 0.57, front + 0.025, 'z', root);
    for (const s of [-1, 0, 1]) { rod(0.026, 0.04, BLACK, x + s * 0.16, 0.76, front + 0.015, 'z', root); add(bx(0.006, 0.022, 0.004), PAPER, x + s * 0.16, 0.766, front + 0.036, root); }
  }
  /* copper hood */
  const side = new THREE.Shape();
  [[0, 0], [0.52, 0], [0.52, 0.1], [0.2, 0.62], [0, 0.62]].forEach(([a, b], i) => side[i ? 'lineTo' : 'moveTo'](a, b));
  add(new THREE.ExtrudeGeometry(side, { depth: w, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 }), COPPER, x1, 1.98, block.z0 + 0.02, root).rotation.y = -PI / 2;
  box(w + 0.02, 0.05, 0.03, STEEL, cx, 2.0, block.z0 + 0.55, root);
  add(bx(w - 0.1, 0.012, 0.05), lamp(0xfff0dc, 6), cx, 1.972, block.z0 + 0.42, root);
  /* copper pans on a rail */
  rod(0.011, w - 0.2, STEEL, cx, 1.62, block.z0 + 0.05, 'x', root);
  [0.13, 0.115, 0.1, 0.12, 0.09].forEach((r, i) => {
    const g = grp(x0 + 0.24 + i * 0.36, 1.6 - r * 2.55, block.z0 + 0.02, 0, root);
    const p = pan(r, 0.05, 0, 0, 0, 0, g);
    p.rotation.set(PI / 2, PI / 2, 0);
  });
}

function heatLamp(x, y, z, root) {
  const g = grp(x, y, z, 0, root);
  rod(0.008, 0.5, BLACK, 0, 0.5, 0, '', g);
  const p = [[0.24, -0.012], [0.236, 0]];
  for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; p.push([0.235 * cos(a) + 0.003 * i, 0.2 * sin(a)]); }
  lat(p, COPPER, 0, 0, 0, g, 40);
  lat([...p].reverse().map(([a, b]) => [max(0, a - 0.006), b - 0.004]), COPPER, 0, 0, 0, g, 40);
  lat([[0.05, 0.19], [0.055, 0.215], [0.047, 0.22], [0.047, 0.29], [0.034, 0.31], [0.034, 0.36], [0, 0.365]], COPPER, 0, 0, 0, g, 20);
  add(new THREE.SphereGeometry(0.06, 16, 10), lamp(0xffa65a, 7), 0, 0.045, 0, g);
}

function pass(root, seats, block) {
  const x0 = -1.25, x1 = block.x1, cx = (x0 + x1) / 2, w = x1 - x0, cz = (block.z0 + block.z1) / 2, d = block.z1 - block.z0;
  box(w, 0.06, d + 0.04, QUARTZ, cx, TOP, cz, root, 0.014);
  box(w - 0.04, 0.84, d - 0.08, DARK, cx, 0.46, cz - 0.01, root);
  box(w, 0.022, 0.02, COPPER, cx, 0.862, block.z1 + 0.006, root);
  box(w, 0.022, 0.02, COPPER, cx, 0.12, block.z1 - 0.02, root);
  for (let i = 0; i < 12; i++) box(w / 12 - 0.02, 0.66, 0.02, OAK, x0 + (i + 0.5) * w / 12, 0.49, block.z1 - 0.03, root);
  for (const { id, stool, pass: at } of seats) {
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 36), M({ color: 0x15181b, roughness: 0.55 }), at.x, TOP + 0.035, at.z, root);
    add(new THREE.TorusGeometry(0.17, 0.008, 6, 40), COPPER, at.x, TOP + 0.04, at.z, root).rotation.x = PI / 2;
    for (const s of [-1, 1]) box(0.012, 0.006, 0.17, CHROME, at.x + s * 0.22, TOP + 0.033, at.z - 0.02, root);
    spot(`pass:${id}`, at.x, TOP + 0.045, at.z);
    /* stool */
    lat([[0, 0.62], [0.17, 0.62], [0.19, 0.64], [0.19, 0.67], [0.17, 0.69], [0, 0.695]], LEATHER, stool.x, 0, stool.z, root, 28);
    rod(0.024, 0.6, STEEL, stool.x, 0.32, stool.z, '', root);
    lat([[0, 0.03], [0.03, 0.03], [0.19, 0.012], [0.2, 0]], STEEL, stool.x, 0, stool.z, root, 28);
  }
  /* copper heat lamps, between the seats so nobody's face is hidden */
  const lamps = seats.slice(1).map((s, i) => (s.pass.x + seats[i].pass.x) / 2);
  for (const x of lamps) heatLamp(x, 1.84, cz, root);
  rod(0.016, w - 0.1, COPPER, cx, 2.58, cz, 'x', root);
  for (const x of [x0 + 0.06, x1 - 0.06]) { rod(0.016, 1.66, COPPER, x, 1.76, cz, '', root); lat([[0, 0.02], [0.04, 0.02], [0.05, 0]], COPPER, x, TOP + 0.03, cz, root, 16); }
}

function crate(root, { id, at, ingredient }, dish) {
  const g = grp(at.x, 0.8, at.z, 0, root);
  g.rotation.z = -0.24;
  const w = 0.58, d = 0.6, h = 0.17;
  for (const s of [-1, 1]) for (const y of [0.045, 0.13]) { box(w, 0.07, 0.022, WOOD, 0, y - h / 2, s * d / 2, g); box(0.022, 0.07, d, WOOD, s * w / 2, y - h / 2, 0, g); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.04, h + 0.02, 0.04, OAK, a * (w / 2 - 0.02), 0, b * (d / 2 - 0.02), g);
  box(w, 0.02, d, OAK, 0, -h / 2, 0, g);
  HEAPS[ingredient](g, dish);
  spot(`station:${id}`, at.x, 0.92, at.z);
}
const heap = (g, dish, places) => { for (const [x, y, z, a, tilt = 0, k = 1] of places) { const o = dish.clone(); o.position.set(x, y, z); o.rotation.set(tilt, a, tilt * 0.6); o.scale.multiplyScalar(k); g.add(o); } };
const HEAPS = {
  meat(g, dish) {
    box(0.5, 0.04, 0.52, PAPER, 0, 0, 0, g);
    heap(g, dish, [[-0.11, 0.025, -0.13, 0.3], [0.12, 0.025, -0.12, 1.2], [-0.1, 0.025, 0.13, 2.5], [0.12, 0.025, 0.13, 0.2], [0.0, 0.075, 0.0, 0.9, 0.08], [0.02, 0.07, -0.17, 1.9, -0.1], [-0.02, 0.07, 0.17, 2.8, 0.1]]);
  },
  fish(g, dish) {
    const ice = M({ color: 0xdcecf4, roughness: 0.12 });
    reseed(17);
    for (let i = 0; i < 110; i++) add(bx(0.045, 0.045, 0.045), ice, rnd(-0.25, 0.25), rnd(-0.01, 0.045), rnd(-0.26, 0.26), g).rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    heap(g, dish, [[0, 0.065, -0.19, 0.12, 0.05], [0.01, 0.07, -0.065, -0.08, -0.05], [-0.01, 0.07, 0.065, 0.1, 0.05], [0.01, 0.065, 0.19, -0.1, -0.05]]);
  },
  mushroom(g, dish) {
    box(0.52, 0.06, 0.54, M({ color: 0x3f5522, roughness: 0.95 }), 0, 0, 0, g);
    heap(g, dish, [[-0.13, 0.03, -0.14, 0.3], [0.13, 0.03, -0.14, 1.5], [-0.13, 0.03, 0.14, 2.6], [0.13, 0.03, 0.14, 4], [0, 0.07, 0, 5]]);
  },
};

function leftWall(root, crates, block, dish) {
  const last = max(...crates.map((c) => c.at.z)) + 0.38;
  const cx = (block.x0 + block.x1) / 2;
  const low = grp(cx, 0, (block.z0 + last) / 2, PI / 2, root);
  const w = last - block.z0;
  box(w, 0.04, 0.6, STEEL, 0, 0.62, 0, low);
  box(w - 0.02, 0.5, 0.52, DARK, 0, 0.35, -0.02, low);
  box(w - 0.06, 0.1, 0.46, RUBBER, 0, 0.05, -0.02, low);
  const n = crates.length;
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; box(w / n - 0.016, 0.46, 0.026, STEEL, x, 0.36, 0.265, low); handle(x, 0.52, 0.3, 0.265, low); }
  for (const c of crates) crate(root, c, dish(`${c.ingredient}-whole`));
  const rest = block.z1 - last;
  const g = grp(cx, 0, last + rest / 2, PI / 2, root);
  bench(g, rest, 0.6, STEEL, rest > 0.8 ? ['open', 'door'] : ['open']);
  box(0.42, 0.012, 0.34, DARK, -rest / 2 + 0.3, TOP + 0.004, 0.02, g);
  const c = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0.26, 0), V(0, 0.35, 0.08), V(0, 0.32, 0.19), V(0, 0.26, 0.2)]);
  add(tube(c, 30, 0.014, 8), CHROME, -rest / 2 + 0.3, TOP, -0.2, g);
  pot(rest / 2 - 0.2, TOP, 0, 0.15, 0.24, g);
  const wall = grp(-WALL_X, 0, 0.7, PI / 2, root);
  shelf(wall, 2.6, 1.62, 0.16);
  plates(0.9, 1.64, 0.16, 12, wall); plates(0.62, 1.64, 0.16, 9, wall); trays(-1, 1.64, 0.16, 8, wall);
  for (let i = 0; i < 5; i++) tub(-0.55 + i * 0.17, 1.635, 0.16, [0xc8962e, 0x7a8436, 0x9a3a1c, 0xe4d6b4, 0x4e7a22][i], wall);
}

function bin(root, { id, at }) {
  const green = M({ color: 0x1d7a3c, roughness: 0.45 });
  const g = grp(at.x, 0, at.z, -PI / 2, root);
  lat([[0, 0.06], [0.2, 0.06], [0.25, 0.7], [0.27, 0.7], [0.27, 0.74], [0.235, 0.74], [0.21, 0.5], [0, 0.5]], green, 0, 0, 0, g, 28);
  for (const s of [-1, 1]) rod(0.06, 0.04, RUBBER, s * 0.17, 0.06, -0.12, 'x', g);
  const bag = lat([[0.262, 0.68], [0.285, 0.73], [0.262, 0.765], [0.22, 0.73], [0.19, 0.6], [0, 0.56]], M({ color: 0x101113, roughness: 0.32 }), 0, 0, 0, g, 28);
  bag.geometry.attributes.position.array.forEach((v, i, a) => { if (i % 3 === 1) a[i] += 0.012 * sin(i * 1.7); });
  /* what is in it */
  const bone = M({ color: 0xe6dcc0, roughness: 0.6 });
  reseed(5);
  for (let i = 0; i < 3; i++) { const b = grp(rnd(-0.1, 0.1), 0.65 + i * 0.02, rnd(-0.1, 0.1), rnd(0, 3), g); rod(0.014, 0.18, bone, 0, 0, 0, 'x', b); for (const s of [-1, 1]) for (const t of [-1, 1]) add(new THREE.SphereGeometry(0.02, 8, 6), bone, s * 0.09, 0, t * 0.013, b); }
  for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.05, 10, 7), M({ color: [0xb8a02a, 0x6a3a1a, 0x8a2a1a, 0x7a8a2a, 0x4a3018][i], roughness: 0.7 }), rnd(-0.12, 0.12), 0.62, rnd(-0.12, 0.12), g).scale.y = 0.6;
  /* lid, open against the wall */
  const lid = grp(0, 0.98, -0.26, 0, g);
  lid.rotation.x = -1.25;
  lat([[0, 0.06], [0.12, 0.05], [0.26, 0.012], [0.28, 0], [0.26, -0.01], [0, 0.03]], green, 0, 0, 0, lid, 28);
  /* a white band with a mark, so it is a bin from every side */
  lat([[0.2405, 0.42], [0.2505, 0.54]], PAPER, 0, 0, 0, g, 28);
  spot(`station:${id}`, at.x, 0.78, at.z);
}

function cloche(x, y, z, p) {
  lat([[0, 0.004], [0.14, 0.004], [0.15, 0.012], [0, 0.012]], CHROME, x, y, z, p, 32);
  const c = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; c.push([0.128 * cos(a) + 0.0001, 0.018 + 0.105 * sin(a)]); }
  lat([[0.134, 0.012], ...c], CHROME, x, y, z, p, 32);
  lat([[0, 0.12], [0.008, 0.122], [0.014, 0.142], [0, 0.156]], CHROME, x, y, z, p, 12);
}
function flowers(x, y, z, p) {
  box(0.2, 0.09, 0.12, M({ color: 0xcfe0d8, roughness: 0.05, transparent: true, opacity: 0.4 }), x, y + 0.045, z, p);
  reseed(29);
  const red = M({ color: 0xb01020, roughness: 0.5 }), green = M({ color: 0x2f5a20, roughness: 0.6 });
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = Math.sqrt(i / 16) * 0.13; add(new THREE.IcosahedronGeometry(0.036, 1), red, x + cos(a) * r * 1.2, y + 0.17 + 0.05 * (1 - i / 16), z + sin(a) * r, p).scale.y = 0.7; }
  for (let i = 0; i < 12; i++) { const a = i * 0.52; add(new THREE.ConeGeometry(0.02, 0.12, 4), green, x + cos(a) * 0.12, y + 0.11, z + sin(a) * 0.09, p).rotation.set(sin(a) * 0.9, 0, -cos(a) * 0.9); }
}

function rightWall(root, binStation, block) {
  const cx = (block.x0 + block.x1) / 2, half = 0.31;
  const parts = [[block.z0, binStation.at.z - half], [binStation.at.z + half, block.z1]].filter(([a, b]) => b - a > 0.25);
  for (const [a, b] of parts) {
    const w = b - a, g = grp(cx, 0, (a + b) / 2, -PI / 2, root);
    bench(g, w, 0.6, QUARTZ, Array.from({ length: max(1, Math.round(w / 0.55)) }, (_, i) => ['fridge', 'drawers', 'door'][i % 3]));
    if (w > 1.2) { for (let i = 0; i < 2; i++) cloche(-w / 2 + 0.25 + i * 0.36, TOP, 0.06, g); flowers(w / 2 - 0.3, TOP, 0, g); plates(-w / 2 + 1.05, TOP, 0, 10, g); }
    else if (w > 0.4) plates(0, TOP, 0.02, 12, g);
  }
  bin(root, binStation);
  const wall = grp(WALL_X, 0, 1, -PI / 2, root);
  shelf(wall, 2.6, 1.62, 0.16);
  for (let i = 0; i < 4; i++) pot(-1 + i * 0.32, 1.635, 0.16, 0.12 - i * 0.012, 0.17, wall, i % 2 ? COPPER : STEEL);
  for (let i = 0; i < 3; i++) plates(0.4 + i * 0.27, 1.635, 0.16, 13 - i * 3, wall);
}

function island(root, boards, counters, block) {
  const cx = (block.x0 + block.x1) / 2, cz = (block.z0 + block.z1) / 2, w = block.x1 - block.x0, d = block.z1 - block.z0;
  const g = grp(cx, 0, cz, 0, root);
  box(w, 0.05, d, STEEL, 0, TOP - 0.025, 0, g, 0.014);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { box(0.06, 0.86, 0.06, STEEL, a * (w / 2 - 0.05), 0.45, b * (d / 2 - 0.05), g); add(new THREE.CylinderGeometry(0.03, 0.04, 0.03, 12), RUBBER, a * (w / 2 - 0.05), 0.015, b * (d / 2 - 0.05), g); }
  box(w - 0.06, 0.03, d - 0.06, STEEL, 0, 0.26, 0, g);
  box(w - 0.06, 0.1, d - 0.05, DARK, 0, 0.83, 0, g);
  rod(0.011, w - 0.2, STEEL, 0, 0.8, d / 2 + 0.02, 'x', g);
  for (let i = 0; i < 3; i++) pot(-0.95 + i * 0.36, 0.275, 0.05, 0.15 - i * 0.015, 0.24 - i * 0.03, g, i === 1 ? COPPER : STEEL);
  trays(0.35, 0.275, 0, 12, g); plates(0.8, 0.275, 0.05, 14, g); plates(1.06, 0.275, 0.05, 10, g);
  for (const { id, at } of boards) {
    box(0.44, 0.045, 0.4, WOOD, at.x, TOP + 0.022, at.z, root, 0.014);
    const out = Math.sign(at.x);
    knife(at.x + out * 0.14, TOP + 0.047, at.z + 0.1, PI / 2 + 0.2 * out, root);
    spot(`station:${id}`, at.x - out * 0.04, TOP + 0.05, at.z);
  }
  for (const { id, at } of counters) {
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 36), M({ color: 0x15181b, roughness: 0.55 }), at.x, TOP + 0.006, at.z, root);
    plate(at.x, TOP + 0.01, at.z, root, 1.05);
    spot(`station:${id}`, at.x, TOP + 0.024, at.z);
  }
}

/* ---------- room ---------- */
const boxDistance = (x, z, r) => hypot(max(r.x0 - x, 0, x - r.x1), max(r.z0 - z, 0, z - r.z1));
/** A grid with its shade painted in: dark next to furniture, dark far from the light. */
function shaded(material, w, h, step, place, shade) {
  const nx = Math.round(w / step), ny = Math.round(h / step);
  const g = new THREE.PlaneGeometry(w, h, nx, ny).toNonIndexed();
  const o = new THREE.Mesh(g, material.clone());
  o.material.name = material.name;
  o.material.userData = material.userData;
  o.material.vertexColors = true;
  place(o);
  o.updateMatrix();
  const p = g.attributes.position, v = V(), color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) color.fill(shade(v.fromBufferAttribute(p, i).applyMatrix4(o.matrix)), i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  o.userData.colourWeight = 30;
  return o;
}

function room(root, { FURNITURE, DOOR }) {
  const shade = ({ x, z }) => {
    let s = 1;
    for (const r of FURNITURE) s *= 1 - 0.62 * Math.exp(-boxDistance(x, z, r) / 0.13);
    s *= 1 - 0.55 * Math.exp(-(z - WALL_Z) / 0.2);
    return s * mix(0.25, 1, ss(6, 2.6, z)) * ss(WALL_X + 0.4, WALL_X - 0.1, abs(x));
  };
  root.add(shaded(FLOOR, 7.2, 16, 0.1, (o) => { o.rotation.x = -PI / 2; o.position.set(0, 0, WALL_Z + 8); }, shade));
  const wallShade = ({ y }) => mix(0.55, 1, ss(0, 0.6, y)) * mix(1, 0.1, ss(1.7, DIM, y));
  const w = 1.06, h = 2.1;
  const back = (x0, x1, y0, y1) => root.add(shaded(SLATE, x1 - x0, y1 - y0, 0.2, (o) => o.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALL_Z), wallShade));
  back(-WALL_X, DOOR.x - w / 2, 0, WALL_H);
  back(DOOR.x + w / 2, WALL_X, 0, WALL_H);
  back(DOOR.x - w / 2, DOOR.x + w / 2, h, WALL_H);
  hallway(root, DOOR.x);
  for (const s of [-1, 1]) root.add(shaded(SLATE, 9, WALL_H, 0.2, (o) => { o.rotation.y = -s * PI / 2; o.position.set(s * WALL_X, WALL_H / 2, WALL_Z + 4.5); }, (v) => wallShade(v) * mix(1, 0.5, ss(1, 3, v.z))));
  const flue = FURNITURE[1];
  const fw = flue.x1 + WALL_X;
  root.add(shaded(SLATE, fw, WALL_H, 0.2, (o) => o.position.set(-WALL_X + fw / 2, WALL_H / 2, flue.z1 - 0.01), wallShade));
  root.add(shaded(SLATE, flue.z1 - WALL_Z, WALL_H, 0.2, (o) => { o.rotation.y = PI / 2; o.position.set(flue.x1, WALL_H / 2, (flue.z1 + WALL_Z) / 2); }, wallShade));
  /* wood panels and a copper line behind the guests */
  const px0 = flue.x1 + 0.02, px1 = DOOR.x - 0.62, n = 14;
  for (let i = 0; i < n; i++) box((px1 - px0) / n - 0.018, 1.06, 0.03, OAK, px0 + (i + 0.5) * (px1 - px0) / n, 0.55, WALL_Z + 0.02, root);
  box(px1 - px0, 0.03, 0.05, COPPER, (px0 + px1) / 2, 1.1, WALL_Z + 0.025, root);
  box(px1 - px0, 0.1, 0.04, BLACK, (px0 + px1) / 2, 0.05, WALL_Z + 0.03, root);
  /* door frame */
  for (const s of [-1, 1]) box(0.09, h + 0.08, 0.1, STEEL, DOOR.x + s * (w / 2 + 0.045), h / 2 + 0.04, WALL_Z + 0.05, root);
  box(w + 0.18, 0.09, 0.1, STEEL, DOOR.x, h + 0.045, WALL_Z + 0.05, root);
  box(0.42, 0.2, 0.06, STEEL, DOOR.x, h + 0.24, WALL_Z + 0.05, root);
  add(new THREE.PlaneGeometry(0.38, 0.16), sign(), DOOR.x, h + 0.24, WALL_Z + 0.082, root);
  for (const s of [-1, 1]) box(0.03, 0.12, 5.9, STEEL, s * (WALL_X - 0.012), 0.06, WALL_Z + 2.95, root);
}

/** What shows behind the open door: a dim hall that leads off to the right, where people come from. */
function hallway(root, x) {
  const deep = 1.5, dim = () => 0.4;
  root.add(shaded(FLOOR, 4, deep, 0.5, (o) => { o.rotation.x = -PI / 2; o.position.set(x, 0, WALL_Z - deep / 2); }, dim));
  root.add(shaded(SLATE, 4, 3, 0.5, (o) => o.position.set(x, 1.5, WALL_Z - deep), dim));
  root.add(shaded(SLATE, deep, 3, 0.5, (o) => { o.rotation.y = PI / 2; o.position.set(x - 0.7, 1.5, WALL_Z - deep / 2); }, dim));
  add(new THREE.SphereGeometry(0.07, 16, 10), lamp(0xffa65a, 6), x - 0.45, 1.75, WALL_Z - deep + 0.12, root);
}

function sign() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 108;
  const x = c.getContext('2d');
  x.fillStyle = '#0c9aa0'; x.fillRect(0, 0, 256, 108);
  x.fillStyle = '#fff'; x.font = '700 76px Arial,sans-serif'; x.textAlign = 'center'; x.fillText('EXIT', 128, 82);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = M({ map: t });
  m.name = 'sign';
  return m;
}

/** One door leaf. Its own origin is the hinge, so the game can swing it. */
function leaf(side) {
  const g = new THREE.Group();
  const w = 0.515, x = -side * w / 2;
  box(w, 2.06, 0.045, BLACK, x, 1.04, 0, g);
  box(w - 0.08, 0.34, 0.012, STEEL, x, 0.24, 0.026, g);
  box(0.08, 0.3, 0.012, STEEL, -side * (w - 0.08), 1.12, 0.026, g);
  add(new THREE.TorusGeometry(0.13, 0.02, 8, 32), COPPER, x, 1.6, 0.024, g);
  add(new THREE.CircleGeometry(0.125, 28), lamp(0xffc070, 3), x, 1.6, 0.0235, g);
  return g;
}

export function kitchen(data) {
  prepare();
  const root = new THREE.Group();
  const of = (kind) => data.STATIONS.filter((s) => s.kind === kind);
  const [back, , left, table, right] = data.FURNITURE;
  const all = Object.fromEntries(dishes().map((d) => [d.name, d]));
  room(root, data);
  range(root, of('stove'), back);
  pass(root, data.SEATS, back);
  leftWall(root, of('crate'), left, (name) => all[name]);
  rightWall(root, of('bin')[0], right);
  island(root, of('board'), of('counter'), table);
  const doors = [-1, 1].map((s) => ({ name: s < 0 ? 'door:left' : 'door:right', at: [data.DOOR.x + s * 0.525, 0, WALL_Z + 0.06], root: leaf(s) }));
  return { root, spots, doors };
}
