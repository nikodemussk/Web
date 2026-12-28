/* Look test generator, part 5: the kitchen. The surfaces, cabinets, pans, lamps and shelves come from the
   approved look test (realistic.html). The room comes from src/data/kitchen.ts, which bake.mjs
   passes in. Everything the player can move is a unit of its own: it stands on one floor tile, around its own origin,
   and faces +z. */
import * as THREE from 'three';
import { V, sin, cos, abs, min, max, hypot, PI, mix, ss, rnd, reseed, surfaces, M, rb, bx, tube, add, lat, rod, grp } from './shapes.js';
import { dishes } from './food.js';

const TOP = 0.92;
const WALL_Z = -3.45;
const WALL_X = 4.7;
/** Side of a floor tile, which a unit fills. */
const U = 0.7;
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
function shelf(g, width, y, z, x = 0) {
  box(width, 0.024, 0.28, STEEL, x, y, z, g);
  for (const s of [-1, 1]) box(0.014, 0.12, 0.22, STEEL, x + s * width * 0.42, y - 0.07, z, g);
  add(bx(width * 0.94, 0.008, 0.016), lamp(0xfff0dc, 3.5), x, y - 0.016, z + 0.1, g);
}

/* ---------- stations ---------- */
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

function counter(root, seats, block) {
  const x0 = block.x0 - 0.15, x1 = block.x1, cx = (x0 + x1) / 2, w = x1 - x0, cz = (block.z0 + block.z1) / 2, d = block.z1 - block.z0;
  box(w, 0.06, d + 0.04, QUARTZ, cx, TOP, cz, root, 0.014);
  box(w - 0.04, 0.84, d - 0.08, DARK, cx, 0.46, cz - 0.01, root);
  box(w, 0.022, 0.02, COPPER, cx, 0.862, block.z1 + 0.006, root);
  box(w, 0.022, 0.02, COPPER, cx, 0.12, block.z1 - 0.02, root);
  for (let i = 0; i < 18; i++) box(w / 18 - 0.02, 0.66, 0.02, OAK, x0 + (i + 0.5) * w / 18, 0.49, block.z1 - 0.03, root);
  for (const { stool, pass: at } of seats) {
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 36), M({ color: 0x15181b, roughness: 0.55 }), at.x, TOP + 0.035, at.z, root);
    add(new THREE.TorusGeometry(0.17, 0.008, 6, 40), COPPER, at.x, TOP + 0.04, at.z, root).rotation.x = PI / 2;
    for (const s of [-1, 1]) box(0.012, 0.006, 0.17, CHROME, at.x + s * 0.22, TOP + 0.033, at.z - 0.02, root);
    /* stool */
    lat([[0, 0.62], [0.17, 0.62], [0.19, 0.64], [0.19, 0.67], [0.17, 0.69], [0, 0.695]], LEATHER, stool.x, 0, stool.z, root, 28);
    rod(0.024, 0.6, STEEL, stool.x, 0.32, stool.z, '', root);
    lat([[0, 0.03], [0.03, 0.03], [0.19, 0.012], [0.2, 0]], STEEL, stool.x, 0, stool.z, root, 28);
  }
  /* copper heat lamps, between the seats so nobody's face is hidden */
  const lamps = seats.slice(1).map((s, i) => (s.pass.x + seats[i].pass.x) / 2);
  for (const x of lamps) heatLamp(x, 1.84, cz, root);
  rod(0.016, w - 0.1, COPPER, cx, 2.58, cz, 'x', root);
  for (const x of [x0 + 0.2, cx, x1 - 0.06]) { rod(0.016, 1.66, COPPER, x, 1.76, cz, '', root); lat([[0, 0.02], [0.04, 0.02], [0.05, 0]], COPPER, x, TOP + 0.03, cz, root, 16); }
}

/** A closed steel box on feet, for things that stand on it. */
function base(g, height, body = DARK) {
  box(U, 0.04, U, STEEL, 0, height - 0.02, 0, g, 0.012);
  box(U - 0.03, height - 0.14, U - 0.06, body, 0, height / 2 + 0.03, -0.01, g);
  box(U - 0.08, 0.1, U - 0.12, RUBBER, 0, 0.05, -0.01, g);
}
function crate(root, ingredient, dish) {
  base(root, 0.6);
  box(U - 0.05, 0.4, 0.026, STEEL, 0, 0.34, U / 2 - 0.03, root); handle(0, 0.46, 0.3, U / 2 - 0.03, root);
  const g = grp(0, 0.79, 0, 0, root);
  g.rotation.x = 0.26;
  const w = 0.58, d = 0.6, h = 0.17;
  for (const s of [-1, 1]) for (const y of [0.045, 0.13]) { box(w, 0.07, 0.022, WOOD, 0, y - h / 2, s * d / 2, g); box(0.022, 0.07, d, WOOD, s * w / 2, y - h / 2, 0, g); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.04, h + 0.02, 0.04, OAK, a * (w / 2 - 0.02), 0, b * (d / 2 - 0.02), g);
  box(w, 0.02, d, OAK, 0, -h / 2, 0, g);
  HEAPS[ingredient](g, dish);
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

function bin(root) {
  const green = M({ color: 0x1d7a3c, roughness: 0.45 });
  const g = grp(0, 0, 0, 0, root);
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

/* ---------- units ---------- */
/** A range with one burner and an oven. */
function stove(g, { body, trim, fire, ring }) {
  base(g, TOP, body);
  const front = U / 2 - 0.03;
  box(0.6, 0.014, 0.6, IRON, 0, TOP + 0.007, 0, g);
  add(new THREE.TorusGeometry(0.11, 0.013, 6, 28), STEEL, 0, TOP + 0.02, 0, g).rotation.x = PI / 2;
  if (ring) add(new THREE.TorusGeometry(0.255, 0.012, 6, 40), ring, 0, TOP + 0.02, 0, g).rotation.x = PI / 2;
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; box(0.24, 0.02, 0.02, IRON, cos(a) * 0.15, TOP + 0.036, sin(a) * 0.15, g).rotation.y = -a; }
  pan(0.2, 0.05, 0, TOP + 0.046, 0, -0.95, g);
  box(0.56, 0.42, 0.03, BLACK, 0, 0.37, front, g);
  add(new THREE.PlaneGeometry(0.42, 0.22), fire, 0, 0.37, front + 0.0165, g);
  for (const y of [0.32, 0.41]) add(bx(0.42, 0.008, 0.006), IRON, 0, y, front + 0.019, g);
  rod(0.013, 0.5, trim, 0, 0.545, front + 0.05, 'x', g);
  for (const s of [-1, 1]) rod(0.008, 0.05, trim, s * 0.2, 0.545, front + 0.025, 'z', g);
  box(U - 0.02, 0.15, 0.03, trim, 0, 0.79, front, g);
  for (const s of [-1, 0, 1]) { rod(0.027, 0.04, BLACK, s * 0.18, 0.79, front + 0.03, 'z', g); add(bx(0.006, 0.022, 0.004), PAPER, s * 0.18, 0.796, front + 0.051, g); }
}
/** An open steel table: a shelf with things on it below, and a rail in front. */
function table(g, top, things) {
  box(U, 0.05, U, top, 0, TOP - 0.025, 0, g, 0.014);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { box(0.05, 0.86, 0.05, STEEL, a * (U / 2 - 0.04), 0.45, b * (U / 2 - 0.04), g); add(new THREE.CylinderGeometry(0.03, 0.04, 0.03, 12), RUBBER, a * (U / 2 - 0.04), 0.015, b * (U / 2 - 0.04), g); }
  box(U - 0.05, 0.03, U - 0.05, STEEL, 0, 0.26, 0, g);
  box(U - 0.05, 0.1, U - 0.05, DARK, 0, 0.83, 0, g);
  rod(0.011, U - 0.12, STEEL, 0, 0.8, U / 2 + 0.01, 'x', g);
  things(g);
}
const mat = (g, y, material) => { add(new THREE.CylinderGeometry(0.21, 0.21, 0.012, 40), material, 0, y, 0, g); plate(0, y + 0.004, 0, g, 1.05); };
const board = (g) => { box(0.54, 0.045, 0.48, WOOD, -0.02, TOP + 0.022, 0, g, 0.014); knife(0.2, TOP + 0.047, 0.12, PI / 2 + 0.2, g); };

/** A solid block of wood with a copper band and a cleaver. */
function block(g) {
  box(U - 0.02, 0.34, U - 0.02, WOOD, 0, TOP - 0.13, 0, g, 0.03);
  box(U, 0.035, U, COPPER, 0, TOP - 0.24, 0, g, 0.01);
  for (const a of [-1, 1]) for (const b of [-1, 1]) lat([[0, 0], [0.04, 0], [0.06, 0.3], [0.05, 0.6], [0, 0.6]], OAK, a * 0.24, 0, b * 0.24, g, 16);
  const c = grp(0.22, TOP + 0.045, 0.02, PI / 2 + 0.15, g);
  box(0.2, 0.008, 0.11, CHROME, 0.03, 0, 0, c); box(0.16, 0.026, 0.032, BLACK, -0.14, 0, -0.035, c);
}
/** A cooled top with frost, and a blue light under the edge. */
function cold(g) {
  const ice = M({ color: 0xc6e6f4, roughness: 0.18 }), blue = lamp(0x3ab4ff, 5);
  base(g, TOP - 0.03, STEEL);
  box(U - 0.04, 0.05, U - 0.04, ice, 0, TOP - 0.015, 0, g, 0.02);
  for (const s of [-1, 1]) { add(bx(U - 0.06, 0.014, 0.014), blue, 0, TOP - 0.05, s * (U / 2 + 0.004), g); add(bx(0.014, 0.014, U - 0.06), blue, s * (U / 2 + 0.004), TOP - 0.05, 0, g); }
  reseed(11);
  for (let i = 0; i < 44; i++) { const a = rnd(0, PI * 2), r = rnd(0.25, 0.31); add(bx(0.035, 0.035, 0.035), ice, cos(a) * r, TOP + 0.02, sin(a) * r, g).rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); }
  const front = U / 2 - 0.03;
  box(U - 0.05, 0.6, 0.03, DARK, 0, 0.45, front, g); handle(0, 0.66, 0.36, front, g);
  box(0.16, 0.06, 0.01, GLASS, -0.17, 0.57, front + 0.018, g); add(bx(0.09, 0.02, 0.004), blue, -0.17, 0.57, front + 0.026, g);
  mat(g, TOP + 0.016, M({ color: 0x1c4a66, roughness: 0.4 }));
}
/** A wooden box full of glowing rot. */
function compost(g) {
  const goo = lamp(0x7ad61e, 2.4), rot = M({ color: 0x33420f, roughness: 0.35 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { box(U - 0.02, 0.15, 0.03, OAK, 0, 0.12 + i * 0.165, s * (U / 2 - 0.025), g); box(0.03, 0.15, U - 0.06, OAK, s * (U / 2 - 0.025), 0.12 + i * 0.165, 0, g); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.06, 0.88, 0.06, WOOD, a * (U / 2 - 0.05), 0.44, b * (U / 2 - 0.05), g);
  box(U - 0.08, 0.7, U - 0.08, rot, 0, 0.46, 0, g);
  reseed(23);
  for (let i = 0; i < 34; i++) add(new THREE.SphereGeometry(rnd(0.03, 0.07), 9, 6), i % 5 ? M({ color: [0x4a5a14, 0x3a2a12, 0x5c4a1a, 0x26330c][i % 4], roughness: 0.6 }) : goo, rnd(-0.26, 0.26), 0.81, rnd(-0.26, 0.26), g).scale.y = 0.6;
  mat(g, TOP - 0.045, rot);
}

/** What each unit looks like, and how high food lies on it. */
const UNITS = {
  meatCrate: [0.92, (g, dish) => crate(g, 'meat', dish('meat-whole'))],
  fishCrate: [0.92, (g, dish) => crate(g, 'fish', dish('fish-whole'))],
  mushroomCrate: [0.92, (g, dish) => crate(g, 'mushroom', dish('mushroom-whole'))],
  stove: [TOP + 0.06, (g) => stove(g, { body: DARK, trim: STEEL, fire: lamp(0xff7a24, 3.4) })],
  turbo: [TOP + 0.06, (g) => stove(g, { body: COPPER, trim: COPPER, fire: lamp(0x35a2ff, 5), ring: lamp(0x35a2ff, 5) })],
  board: [TOP + 0.05, (g) => { table(g, STEEL, (t) => { plates(-0.14, 0.275, 0.05, 12, t); plates(0.13, 0.275, 0.05, 8, t); }); board(g); }],
  block: [TOP + 0.045, block],
  table: [TOP + 0.024, (g) => { table(g, STEEL, (t) => { pot(-0.13, 0.275, 0.04, 0.13, 0.22, t); pot(0.16, 0.275, 0.04, 0.1, 0.16, t, COPPER); }); mat(g, TOP + 0.006, M({ color: 0x15181b, roughness: 0.55 })); }],
  cold: [TOP + 0.034, cold],
  compost: [TOP - 0.03, compost],
  bin: [0.78, bin],
};

/* ---------- what hangs on the walls ---------- */
function decorate(root, { COUNTER, DOOR }) {
  /* steel shelves on both sides, too high to be in the way */
  const left = grp(-WALL_X, 0, 0.4, PI / 2, root), right = grp(WALL_X, 0, 0.4, -PI / 2, root);
  for (const wall of [left, right]) shelf(wall, 3.4, 1.72, 0.16);
  plates(1.3, 1.735, 0.16, 12, left); plates(1.02, 1.735, 0.16, 9, left); trays(-1.3, 1.735, 0.16, 8, left);
  for (let i = 0; i < 7; i++) tub(-0.85 + i * 0.2, 1.735, 0.16, [0xc8962e, 0x7a8436, 0x9a3a1c, 0xe4d6b4, 0x4e7a22, 0xb06a2a, 0x8a2a1a][i], left);
  for (let i = 0; i < 5; i++) pot(-1.4 + i * 0.34, 1.735, 0.16, 0.13 - i * 0.01, 0.18, right, i % 2 ? COPPER : STEEL);
  for (let i = 0; i < 4; i++) plates(0.5 + i * 0.27, 1.735, 0.16, 13 - i * 3, right);
  /* wood panels, a copper line and wall lamps behind the guests */
  const x0 = -WALL_X, x1 = DOOR.x - 0.62, n = 22, w = x1 - x0;
  for (let i = 0; i < n; i++) box(w / n - 0.018, 1.06, 0.03, OAK, x0 + (i + 0.5) * w / n, 0.55, WALL_Z + 0.02, root);
  box(w, 0.03, 0.05, COPPER, (x0 + x1) / 2, 1.1, WALL_Z + 0.025, root);
  box(w, 0.1, 0.04, BLACK, (x0 + x1) / 2, 0.05, WALL_Z + 0.03, root);
  for (const x of [-4.1, -1.7, 0.7, 2.9]) {
    rod(0.05, 0.03, COPPER, x, 1.72, WALL_Z + 0.02, 'z', root);
    rod(0.01, 0.12, COPPER, x, 1.72, WALL_Z + 0.08, 'z', root);
    add(new THREE.SphereGeometry(0.075, 18, 12), lamp(0xffb878, 5), x, 1.76, WALL_Z + 0.15, root);
  }
  /* bottles between the lamps */
  const glass = [0x12301a, 0x3a0d12, 0x5a3a0c].map((color) => M({ color, roughness: 0.08 }));
  reseed(41);
  for (const cx of [-2.9, -0.5, 1.8]) {
    for (const y of [1.36, 1.86]) {
      box(1.36, 0.03, 0.2, OAK, cx, y, WALL_Z + 0.1, root);
      add(bx(1.3, 0.008, 0.012), lamp(0xffd9a0, 3), cx, y - 0.02, WALL_Z + 0.18, root);
      for (let i = 0; i < 11; i++) lat([[0, 0], [0.038, 0], [0.04, 0.02], [0.04, 0.19], [0.014, 0.25], [0.014, 0.31], [0, 0.31]], glass[Math.floor(rnd(0, 3))], cx - 0.6 + i * 0.12, y + 0.015, WALL_Z + 0.1, root, 12);
    }
  }
  /* on the counter, where no guest sits */
  const cz = (COUNTER.z0 + COUNTER.z1) / 2;
  flowers(COUNTER.x1 - 0.3, TOP + 0.03, cz, root);
  for (const x of [-3.2, 0.4]) cloche(x, TOP + 0.03, cz, root);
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

function room(root, data) {
  const { COUNTER, DOOR } = data;
  const shade = ({ x, z }) => {
    let s = 1 - 0.62 * Math.exp(-boxDistance(x, z, COUNTER) / 0.13);
    s *= 1 - 0.55 * Math.exp(-(z - WALL_Z) / 0.2);
    return s * mix(0.25, 1, ss(6.6, 3.2, z)) * ss(WALL_X + 0.4, WALL_X - 0.1, abs(x));
  };
  root.add(shaded(FLOOR, 2 * WALL_X + 0.4, 16, 0.1, (o) => { o.rotation.x = -PI / 2; o.position.set(0, 0, WALL_Z + 8); }, shade));
  const wallShade = ({ y }) => mix(0.55, 1, ss(0, 0.6, y)) * mix(1, 0.1, ss(1.7, DIM, y));
  const w = 1.06, h = 2.1;
  const back = (x0, x1, y0, y1) => root.add(shaded(SLATE, x1 - x0, y1 - y0, 0.2, (o) => o.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALL_Z), wallShade));
  back(-WALL_X, DOOR.x - w / 2, 0, WALL_H);
  back(DOOR.x + w / 2, WALL_X, 0, WALL_H);
  back(DOOR.x - w / 2, DOOR.x + w / 2, h, WALL_H);
  hallway(root, DOOR.x);
  for (const s of [-1, 1]) root.add(shaded(SLATE, 9, WALL_H, 0.2, (o) => { o.rotation.y = -s * PI / 2; o.position.set(s * WALL_X, WALL_H / 2, WALL_Z + 4.5); }, (v) => wallShade(v) * mix(1, 0.5, ss(1.5, 3.5, v.z))));
  decorate(root, data);
  /* door frame */
  for (const s of [-1, 1]) box(0.09, h + 0.08, 0.1, STEEL, DOOR.x + s * (w / 2 + 0.045), h / 2 + 0.04, WALL_Z + 0.05, root);
  box(w + 0.18, 0.09, 0.1, STEEL, DOOR.x, h + 0.045, WALL_Z + 0.05, root);
  box(0.42, 0.2, 0.06, STEEL, DOOR.x, h + 0.24, WALL_Z + 0.05, root);
  add(new THREE.PlaneGeometry(0.38, 0.16), sign(), DOOR.x, h + 0.24, WALL_Z + 0.082, root);
  for (const s of [-1, 1]) box(0.03, 0.12, 6.9, STEEL, s * (WALL_X - 0.012), 0.06, WALL_Z + 3.45, root);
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

/** The empty room, its door, and one of each unit. */
export function kitchen(data) {
  prepare();
  const root = new THREE.Group();
  room(root, data);
  counter(root, data.SEATS, data.COUNTER);
  const doors = [-1, 1].map((s) => ({ name: s < 0 ? 'door:left' : 'door:right', at: [data.DOOR.x + s * 0.525, 0, WALL_Z + 0.06], root: leaf(s) }));
  const all = Object.fromEntries(dishes().map((d) => [d.name, d]));
  const units = Object.entries(UNITS).map(([name, [top, build]]) => {
    const unit = new THREE.Group();
    build(unit, (dish) => all[dish]);
    return { name: `unit:${name}`, top, root: unit };
  });
  return { root, doors, units };
}
