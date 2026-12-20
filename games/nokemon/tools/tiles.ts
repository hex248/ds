// the tilesets: 16x16 metatiles painted in the art bible's style (its ramps, banding and lumps) so
// that they tile. every tile repeats seamlessly: noise is periodic in 16px and terrain edges are
// decided by each tile's corners, so neighbours always agree where they meet. tiles are named and
// their order is their id in tiled: only ever append to a tileset, or maps will point at the wrong
// tiles.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: codixel is untyped
type Buf = any;
type Colour = number;
const { P, RAMPS: R } = require("./bible/palette.cjs");

export const TILE = 16;

/** how a tile behaves underfoot; the order is the game's (nk::behaviour) */
export const BEHAVIOURS = ["walk", "solid", "water", "grass", "ledge_down", "counter"] as const;
export type Behaviour = (typeof BEHAVIOURS)[number];

export interface Tile {
  name: string;
  ground: Buf;
  /** drawn over the actors: the front blades of tall grass, the top of an arch */
  over?: Buf;
  behaviour: Behaviour;
  /** corner terrains for tiled's terrain brush, top left, top right, bottom left, bottom right */
  corners?: [string, string, string, string];
}

export interface Tileset {
  name: string;
  tiles: Tile[];
  /** terrains for tiled's brush, with the tile that shows each */
  terrains: { name: string; colour: string; tile: string }[];
  /** lit inside: no daylight, no fog */
  indoor: boolean;
  /** colours that are lights: they keep their colour at night */
  lights: Colour[];
}

// --- painting helpers ---------------------------------------------------------------------------

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const pick = (ramp: Colour[], v: number, x: number, y: number) => ramp[P.band(clamp(v), ramp.length, x, y, 0.25)];

/** value noise that repeats every 16px: lattice cells of `cell` px, wrapped */
function pn(x: number, y: number, cell: number, seed: number, cellY = cell) {
  const nx = TILE / cell;
  const ny = TILE / cellY;
  const fx = x / cell;
  const fy = y / cellY;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const sx = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
  const sy = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
  const h = (i: number, j: number) => P.hash(((i % nx) + nx) % nx, ((j % ny) + ny) % ny, seed);
  const a = h(ix, iy);
  const b = h(ix + 1, iy);
  const c = h(ix, iy + 1);
  const d = h(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const pfbm = (x: number, y: number, seed: number) =>
  pn(x, y, 8, seed) * 0.5 + pn(x, y, 4, seed + 17) * 0.3 + pn(x, y, 2, seed + 34) * 0.2;

const canvas = (w = TILE, h = TILE) => new P.Buf(w, h);
function paint(b: Buf, fn: (x: number, y: number) => Colour | undefined) {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const c = fn(x, y);
      if (c !== undefined) b.pset(x, y, c);
    }
  return b;
}
function blit(dst: Buf, src: Buf, x: number, y: number) {
  for (let j = 0; j < src.h; j++)
    for (let i = 0; i < src.w; i++) {
      const v = src.px[j * src.w + i];
      if (v >>> 24) dst.pset(x + i, y + j, v);
    }
  return dst;
}
const crop = (b: Buf, x: number, y: number, w = TILE, h = TILE) => P.crop(b, x, y, w, h);
const mix = (a: Colour, b: Colour, u: number) => P.col(P.mix(P.unpack(a), P.unpack(b), u));
/** darkens what's already there towards the night's navy: soft shadows */
function shade(b: Buf, x: number, y: number, u: number) {
  const p = b.get(x, y);
  if (p >>> 24) b.pset(x, y, mix(p, R.night[0], u));
}

// a lit blob, shaded by its normal against a top-left light (the bible's lump)
function lump(b: Buf, cx: number, cy: number, rx: number, ry: number, ramp: Colour[], seed: number, rough = 0.18) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const r = Math.sqrt(dx * dx + dy * dy) - (P.noise(x * 0.45, y * 0.45, seed) - 0.5) * rough * 2;
      if (r > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, dx * dx + dy * dy)));
      let v = 0.5 + (-dx * 0.55 - dy * 0.75 + nz * 0.4) * 0.5;
      v += (P.noise(x * 0.6, y * 0.6, seed + 3) - 0.5) * 0.3;
      if (r > 0.86) v -= 0.25;
      b.pset(x, y, pick(ramp, v, x, y));
    }
}

// --- ground -------------------------------------------------------------------------------------

const grass = (x: number, y: number) => pick(R.marsh.slice(1, 4), 0.45 + (pfbm(x, y, 17) - 0.5) * 0.9, x, y);
const MUD = R.earth[1];

function path(x: number, y: number) {
  const pebble = pn(x, y, 1, 5) > 0.84;
  if (pebble) return R.earth[1];
  // a pebble's lit edge, up and left of it
  if (pn(x + 1, y + 1, 1, 5) > 0.84) return R.earth[4];
  return pick(R.earth.slice(2, 5), 0.45 + (pfbm(x, y, 7) - 0.5) * 0.7, x, y);
}

// calm, dark water: a soft two-tone base, then a few short wave marks catching the light. variants
// move the marks so open water doesn't repeat every tile
const WAVES = [
  [
    [2, 4, 5, 1],
    [9, 11, 4, 1],
  ],
  [
    [8, 3, 5, 1],
    [1, 12, 4, 1],
  ],
  [
    [4, 7, 4, 1],
    [10, 14, 5, 1],
  ],
];
function water(x: number, y: number, variant = 0) {
  for (const [wx, wy, len, lit] of WAVES[variant]) {
    if (y === wy && x >= wx && x < wx + len)
      return lit > 0 ? (x === wx || x === wx + len - 1 ? R.water[3] : R.water[4]) : R.water[0];
    // a lit mark's shadow beneath its middle
    if (lit > 0 && y === wy + 1 && x > wx && x < wx + len - 1) return R.water[1];
  }
  return pfbm(x, y, 9 + variant * 31) < 0.36 ? R.water[1] : R.water[2];
}

/** corner terrains: which corners (top left, top right, bottom left, bottom right) are `b` */
type Corners = [boolean, boolean, boolean, boolean];
const CORNER_AT = [
  [0, 0],
  [TILE, 0],
  [0, TILE],
  [TILE, TILE],
];

/**
 * Whether a point is in the corners' terrain. A lone corner is a quarter disc, two along an edge a
 * band, three everything but a quarter disc at the fourth; all reach exactly halfway along each edge,
 * so tiles agree at their seams. The boundary is roughened by periodic noise.
 */
function inside(corners: Corners, x: number, y: number, seed: number) {
  const count = corners.filter(Boolean).length;
  if (count === 0) return false;
  if (count === 4) return true;
  const px = x + 0.5;
  const py = y + 0.5;
  const rough = (pfbm(x, y, seed) - 0.5) * 7;
  const dist = (i: number) => Math.hypot(px - CORNER_AT[i][0], py - CORNER_AT[i][1]);
  const half = TILE / 2;
  if (count === 3) return dist(corners.indexOf(false)) > half + rough;
  if (count === 1) return dist(corners.indexOf(true)) < half + rough;
  const [tl, tr, bl] = corners;
  // two: along an edge, or diagonal
  if (tl && tr) return py < half + rough;
  if (bl && !tl && !tr) return py > half + rough;
  if (tl && bl) return px < half + rough;
  if (tr && !tl && !bl) return px > half + rough;
  return (tl ? Math.min(dist(0), dist(3)) : Math.min(dist(1), dist(2))) < half + rough;
}

function pathTile(c: Corners) {
  return paint(canvas(), (x, y) => (inside(c, x, y, 23) ? path(x, y) : grass(x, y)));
}

function waterTile(c: Corners) {
  const wet = (x: number, y: number) => inside(c, x, y, 29);
  return paint(canvas(), (x, y) => {
    if (wet(x, y)) {
      // the bank's reflection: a bright line just under the land
      if (!wet(x, y - 1) || !wet(x, y - 2)) return R.water[4];
      return water(x, y);
    }
    // mud where the grass meets the water
    if (wet(x, y + 2) || wet(x + 2, y) || wet(x - 2, y) || wet(x, y - 2)) return MUD;
    return grass(x, y);
  });
}

// tufts: a lit blade over a dark root
function tuft(b: Buf, x: number, y: number, wide: boolean) {
  b.pset(x, y + 1, R.marsh[1]);
  b.pset(x, y, R.marsh[4]);
  if (wide) b.pset(x + 1, y, R.marsh[3]);
}

function grassWith(seed: number, fn: (b: Buf, rnd: () => number) => void) {
  const b = paint(canvas(), grass);
  fn(b, P.rng(seed));
  return b;
}

const spot = (rnd: () => number) => [2 + Math.floor(rnd() * 11), 2 + Math.floor(rnd() * 11)];

function flowers(b: Buf, rnd: () => number) {
  // pale marsh flowers, a little too white
  for (let i = 0; i < 3; i++) {
    const [x, y] = spot(rnd);
    b.pset(x, y + 1, R.marsh[1]);
    b.pset(x, y, R.bone[4]);
    b.pset(x - 1, y, R.bone[2]);
    b.pset(x + 1, y, R.bone[3]);
    b.pset(x, y - 1, R.bone[3]);
  }
}

function stones(b: Buf, rnd: () => number) {
  for (let i = 0; i < 2; i++) {
    const [x, y] = spot(rnd);
    b.pset(x, y, R.stone[3]);
    b.pset(x + 1, y, R.stone[2]);
    b.pset(x, y + 1, R.stone[1]);
    b.pset(x + 1, y + 1, R.stone[1]);
    shade(b, x, y + 2, 0.4);
    shade(b, x + 1, y + 2, 0.4);
  }
}

function tallGrass() {
  // sedge: a dark bed, then three rows of clumps, the front row drawn over whoever stands in it
  const back = paint(canvas(), (x, y) => pick(R.marsh.slice(0, 3), 0.35 + (pfbm(x, y, 41) - 0.5) * 0.6, x, y));
  const front = canvas();
  const clump = (b: Buf, cx: number, base: number, height: number, seed: number) => {
    const rnd = P.rng(seed);
    for (const dx of [-2, -1, 0, 1, 2]) {
      const h = height - Math.abs(dx) - Math.floor(rnd() * 2);
      const lean = dx < 0 ? -1 : dx > 0 ? 1 : 0;
      for (let k = 0; k < h; k++) {
        const x = cx + dx + (k > h * 0.55 ? lean : 0);
        const c = k < 2 ? R.marsh[1] : k < h - 2 ? R.marsh[3] : k === h - 1 ? R.reed[3] : R.marsh[4];
        b.pset(((x % TILE) + TILE) % TILE, base - k, c);
      }
    }
  };
  for (const [cx, base, seed] of [
    [4, 5, 1],
    [12, 6, 2],
  ])
    clump(back, cx, base, 5, seed);
  for (const [cx, base, seed] of [
    [8, 10, 3],
    [0, 10, 4],
  ])
    clump(back, cx, base, 6, seed);
  for (const [cx, base, seed] of [
    [4, 15, 5],
    [12, 15, 6],
  ])
    clump(front, cx, base, 7, seed);
  return { ground: blit(back.scaled(1), front, 0, 0), over: front };
}

function ledge(end: "left" | "mid" | "right") {
  // a low earth bank, grass overhanging its lip: you can hop down it but not up
  const b = paint(canvas(), grass);
  for (let x = 0; x < TILE; x++) {
    if ((end === "left" && x < 3) || (end === "right" && x > 12)) continue;
    const edge = (end === "left" && x === 3) || (end === "right" && x === 12);
    for (let y = 9; y < 14; y++)
      b.pset(x, y, edge ? R.earth[1] : y === 9 ? R.marsh[3] : y === 10 ? R.earth[3] : R.earth[2]);
    b.pset(x, 14, R.earth[0]);
    shade(b, x, 15, 0.35);
    if (x % 5 === 2) b.pset(x, 11, R.earth[1]);
  }
  return b;
}

// --- trees: 1x2 columns; a tree's top over the trunk of the tree above makes a forest -----------

function treeSprite(seed: number) {
  const b = canvas(TILE, TILE * 2);
  for (let y = 18; y < 30; y++) {
    b.pset(7, y, R.wood[2]);
    b.pset(8, y, R.wood[1]);
    b.pset(9, y, R.wood[0]);
  }
  b.pset(6, 29, R.wood[1]);
  b.pset(10, 29, R.wood[0]);
  const ramp = [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3]];
  lump(b, 8, 10, 7, 8.5, ramp, seed);
  lump(b, 4.5, 16, 4, 4, ramp, seed + 1);
  lump(b, 11.5, 15.5, 4, 4.2, ramp, seed + 2);
  // hanging strands: a willow's tell
  const rnd = P.rng(seed);
  for (let i = 0; i < 6; i++) {
    const x = 2 + Math.floor(rnd() * 12);
    const y0 = 15 + Math.floor(rnd() * 4);
    const len = 3 + Math.floor(rnd() * 4);
    for (let k = 0; k < len; k++) b.pset(x, y0 + k, k === len - 1 ? R.marsh[3] : R.marsh[1]);
  }
  return b;
}

function rootShadow(b: Buf, y: number) {
  for (let x = 3; x <= 12; x++)
    for (const yy of [y, y + 1]) if ((x + yy) % 2 === 0 || (x > 4 && x < 11)) shade(b, x, yy, 0.45);
}

function trees(seed: number) {
  const t = treeSprite(seed);
  const top = blit(paint(canvas(), grass), crop(t, 0, 0), 0, 0);
  const bottomBase = paint(canvas(), grass);
  rootShadow(bottomBase, 13);
  const bottom = blit(bottomBase, crop(t, 0, TILE), 0, 0);
  // in a forest the floor is in deep shade
  const floor = paint(canvas(), (x, y) => mix(grass(x, y), R.night[0], 0.55));
  const mid = blit(blit(floor, crop(t, 0, TILE), 0, 0), crop(t, 0, 0), 0, 0);
  return { top, mid, bottom };
}

function deadTree() {
  const b = canvas(TILE, TILE * 2);
  const limb = (x0: number, y0: number, x1: number, y1: number) => b.line(x0, y0, x1, y1, R.slate[1]);
  for (let y = 8; y < 30; y++) {
    b.pset(7, y, R.slate[2]);
    b.pset(8, y, R.slate[1]);
  }
  limb(7, 16, 3, 9);
  limb(3, 9, 2, 4);
  limb(8, 13, 12, 6);
  limb(12, 6, 14, 3);
  limb(8, 9, 9, 2);
  limb(5, 12, 1, 12);
  b.pset(7, 8, R.slate[3]);
  const top = blit(paint(canvas(), grass), crop(b, 0, 0), 0, 0);
  const base = paint(canvas(), grass);
  rootShadow(base, 13);
  return { top, bottom: blit(base, crop(b, 0, TILE), 0, 0) };
}

// --- things -------------------------------------------------------------------------------------

function post(b: Buf, x: number, y: number) {
  for (let yy = y; yy < y + 9; yy++)
    for (let xx = x; xx < x + 4; xx++)
      b.pset(
        xx,
        yy,
        yy === y
          ? R.wood[4]
          : yy === y + 1
            ? R.wood[3]
            : xx === x
              ? R.wood[3]
              : xx === x + 3
                ? R.wood[0]
                : (yy + xx) % 4 === 0
                  ? R.wood[1]
                  : R.wood[2],
      );
  for (let xx = x; xx < x + 4; xx++) shade(b, xx, y + 9, 0.5);
}

/** a fence cell joined towards north, east, south, west */
function fence(n: boolean, e: boolean, s: boolean, w: boolean) {
  const b = paint(canvas(), grass);
  const rails = (x0: number, x1: number) => {
    for (let x = x0; x < x1; x++)
      for (const ry of [5, 9]) {
        b.pset(x, ry, R.wood[3]);
        b.pset(x, ry + 1, x % 7 === 0 ? R.wood[0] : R.wood[1]);
        shade(b, x, ry + 2, 0.3);
      }
  };
  if (w) rails(0, 8);
  if (e) rails(8, TILE);
  const upright = (y0: number, y1: number) => {
    for (let y = y0; y < y1; y++) {
      b.pset(7, y, R.wood[3]);
      b.pset(8, y, R.wood[1]);
      shade(b, 9, y, 0.3);
    }
  };
  if (n) upright(0, 4);
  if (s) upright(12, TILE);
  post(b, 6, 3);
  return b;
}

function lantern() {
  // the magic lantern: an iron post with a warm glass head
  const b = canvas(TILE, TILE * 2);
  const x = 7;
  const base = 29;
  for (let y = 14; y <= base; y++) {
    b.pset(x, y, R.stone[2]);
    b.pset(x + 1, y, R.stone[0]);
  }
  for (let xx = x - 2; xx <= x + 3; xx++) b.pset(xx, base, R.stone[0]);
  for (let xx = x - 1; xx <= x + 2; xx++) b.pset(xx, base - 1, R.stone[1]);
  for (let xx = x - 3; xx <= x + 4; xx++) b.pset(xx, 13, R.stone[0]);
  for (let y = 4; y < 13; y++)
    for (let xx = x - 3; xx <= x + 4; xx++) {
      const frame = xx === x - 3 || xx === x + 4;
      const v = 0.9 - Math.abs(xx - x - 0.5) * 0.12 - Math.abs(y - 8) * 0.06;
      b.pset(xx, y, frame ? R.stone[0] : pick(R.lantern.slice(1, 5), v, xx, y));
    }
  for (let xx = x - 2; xx <= x + 3; xx++) b.pset(xx, 3, R.stone[1]);
  b.pset(x, 2, R.stone[0]);
  b.pset(x + 1, 2, R.stone[0]);
  b.pset(x, 1, R.stone[1]);
  const top = blit(paint(canvas(), grass), crop(b, 0, 0), 0, 0);
  const ground = paint(canvas(), grass);
  for (let xx = 3; xx <= 12; xx++) shade(ground, xx, 14, 0.4);
  return { top, bottom: blit(ground, crop(b, 0, TILE), 0, 0) };
}

function signpost() {
  const b = paint(canvas(), grass);
  for (let y = 9; y < 15; y++) {
    b.pset(7, y, R.wood[2]);
    b.pset(8, y, R.wood[0]);
  }
  for (let y = 2; y < 9; y++)
    for (let x = 2; x < 14; x++) {
      const edge = y === 2 || y === 8 || x === 2 || x === 13;
      b.pset(x, y, edge ? R.wood[0] : y === 3 ? R.wood[4] : (x + y * 3) % 5 === 0 ? R.wood[2] : R.wood[3]);
    }
  for (const x of [4, 5, 7, 8, 10, 11]) b.pset(x, 5, R.wood[1]);
  for (const x of [5, 6, 9]) b.pset(x, 6, R.wood[1]);
  for (let x = 3; x < 13; x++) shade(b, x, 15, 0.4);
  return b;
}

function rock() {
  const b = paint(canvas(), grass);
  for (let x = 2; x < 14; x++) for (const y of [13, 14]) shade(b, x, y, 0.5);
  lump(b, 8, 8.5, 6, 5.5, [R.stone[0], R.stone[1], R.stone[2], R.stone[3], R.stone[4]], 77, 0.22);
  // moss on the top
  for (let x = 4; x < 11; x++) if (P.hash(x, 3, 5) > 0.35) b.pset(x, 4 + (x % 2), x % 3 ? R.marsh[2] : R.marsh[3]);
  return b;
}

function stump() {
  const b = paint(canvas(), grass);
  for (let x = 3; x < 13; x++) for (const y of [13, 14]) shade(b, x, y, 0.45);
  for (let y = 7; y < 13; y++)
    for (let x = 4; x < 12; x++)
      b.pset(x, y, x === 4 ? R.wood[3] : x === 11 ? R.wood[0] : (x + y) % 3 ? R.wood[2] : R.wood[1]);
  for (let y = 4; y < 8; y++)
    for (let x = 4; x < 12; x++) {
      const d = Math.hypot(x - 7.5, (y - 5.5) * 2);
      if (d < 4.2) b.pset(x, y, d < 1.5 ? R.wood[2] : d < 3 ? R.wood[3] : R.wood[4]);
    }
  return b;
}

function reeds(background: (x: number, y: number) => Colour, seed: number) {
  const b = paint(canvas(), background);
  const rnd = P.rng(seed);
  for (let i = 0; i < 9; i++) {
    const x = 1 + Math.floor(rnd() * 14);
    const base = 8 + Math.floor(rnd() * 8);
    const h = 6 + Math.floor(rnd() * 7);
    const lean = rnd() < 0.5 ? -1 : 1;
    for (let k = 0; k < h; k++) {
      const xx = x + (k > h * 0.6 ? lean : 0);
      b.pset(xx, base - k, k < 2 ? R.reed[0] : k < h - 3 ? R.reed[1 + (x % 2)] : R.reed[3]);
    }
    if (h > 9) {
      b.pset(x + lean, base - h, R.wood[2]);
      b.pset(x + lean, base - h - 1, R.wood[1]);
    }
  }
  return b;
}

function boardwalk(vertical: boolean) {
  const b = paint(canvas(), water);
  for (let i = 0; i < TILE; i++)
    for (let j = 2; j < 13; j++) {
      const [x, y] = vertical ? [j, i] : [i, j];
      const gap = (i + 3) % 6 === 0;
      const v = 0.55 + (pn(x, y, 4, 12, 2) - 0.5) * 0.5 - (j - 2) * 0.03;
      b.pset(x, y, gap ? R.wood[0] : pick(R.wood.slice(1, 5), v, x, y));
    }
  for (let i = 0; i < TILE; i++) {
    const [x0, y0] = vertical ? [13, i] : [i, 13];
    const [x1, y1] = vertical ? [14, i] : [i, 14];
    b.pset(x0, y0, R.wood[0]);
    shade(b, x1, y1, 0.5);
    if (!vertical) {
      const [x2, y2] = [i, 1];
      b.pset(x2, y2, mix(b.get(x2, y2), R.wood[0], 0.5));
    }
  }
  // a support post
  if (!vertical) for (let y = 13; y < 16; y++) b.pset(4, y, R.wood[0]);
  return b;
}

// --- houses: painted whole, then cut into tiles -------------------------------------------------

interface HouseSpec {
  /** in tiles */
  w: number;
  h: number;
  /** the door's tile column, on the bottom row */
  door: number;
  /** the windows' tile columns, on the bottom row */
  windows: number[];
  roof: Colour[];
  walls: Colour[];
  /** a lamp lit in the windows */
  lit: boolean;
}

function house(spec: HouseSpec) {
  const W = spec.w * TILE;
  const H = spec.h * TILE;
  const b = paint(canvas(W, H), (x, y) => grass(x % TILE, y % TILE));
  const x0 = 4;
  const x1 = W - 4;
  const roofTop = 6;
  const wallTop = H - 30;
  // walls: vertical boards
  for (let y = wallTop; y < H - 1; y++)
    for (let x = x0; x < x1; x++) {
      const seam = (x - x0) % 5 === 0;
      const v = 0.5 + (P.noise(x * 0.3, y * 0.08, 4) - 0.5) * 0.5 - (y - wallTop) * 0.004 + (x < x0 + 10 ? 0.08 : 0);
      b.pset(x, y, seam ? spec.walls[1] : pick(spec.walls.slice(2, 5), v, x, y));
    }
  // stone footing
  for (let x = x0; x < x1; x++) {
    b.pset(x, H - 4, spec.walls[1]);
    b.pset(x, H - 3, (x >> 2) % 2 ? R.slate[2] : R.slate[1]);
    b.pset(x, H - 2, R.slate[0]);
    shade(b, x, H - 1, 0.45);
  }
  // roof: overhanging slate rows, darker at the eaves
  for (let y = roofTop; y < wallTop + 3; y++) {
    const inset = Math.max(0, 6 - (y - roofTop)) - 3;
    for (let x = x0 + inset; x < x1 - inset; x++) {
      const row = Math.floor((y - roofTop) / 4);
      const off = row % 2 ? 3 : 0;
      const edge = (y - roofTop) % 4 === 3 || (x + off) % 7 === 0;
      const v = 0.75 - (y - roofTop) / (wallTop - roofTop + 10) + (P.noise(x * 0.5, y * 0.5, 8) - 0.5) * 0.3;
      b.pset(x, y, edge ? spec.roof[0] : pick(spec.roof.slice(1, 5), v, x, y));
    }
  }
  for (let x = x0 + 3; x < x1 - 3; x++) b.pset(x, roofTop, spec.roof[4]);
  // eave shadow on the wall
  for (let x = x0; x < x1; x++) {
    b.pset(x, wallTop + 3, R.night[1]);
    b.pset(x, wallTop + 4, spec.walls[1]);
  }
  // chimney
  const cx = x1 - 20;
  for (let y = 0; y < roofTop + 6; y++)
    for (let x = cx; x < cx + 7; x++)
      b.pset(x, y, x === cx ? R.stone[4] : y < 2 ? R.stone[1] : pick(R.stone.slice(1, 4), 0.5 - (x - cx) * 0.05, x, y));
  // the door, on its tile
  const dx = spec.door * TILE + 2;
  const dy = H - 20;
  for (let y = dy; y < H - 3; y++)
    for (let x = dx; x < dx + 12; x++) {
      const edge = x === dx || x === dx + 11 || y === dy;
      b.pset(x, y, edge ? R.wood[0] : (x - dx) % 4 === 0 ? R.wood[1] : R.wood[2]);
    }
  b.pset(dx + 9, dy + 9, R.lantern[2]);
  // windows, lit from inside or dark
  for (const col of spec.windows) {
    const wx = col * TILE + 1;
    const wy = H - 22;
    for (let y = wy; y < wy + 11; y++)
      for (let x = wx; x < wx + 14; x++) {
        const frame = x === wx || x === wx + 13 || y === wy || y === wy + 10 || x === wx + 7 || y === wy + 5;
        const glass = spec.lit
          ? pick(R.lantern.slice(1, 4), 0.75 - (y - wy) * 0.05, x, y)
          : pick(R.night.slice(1, 4), 0.6 - (y - wy) * 0.06, x, y);
        b.pset(x, y, frame ? R.wood[0] : glass);
      }
    for (let x = wx - 1; x < wx + 15; x++) b.pset(x, wy + 11, R.wood[2]);
  }
  const tiles: Buf[][] = [];
  for (let ty = 0; ty < spec.h; ty++)
    tiles.push(Array.from({ length: spec.w }, (_, tx) => crop(b, tx * TILE, ty * TILE)));
  return tiles;
}

// --- the outdoor tileset: hollowmere and its routes ---------------------------------------------

const bits = (c: Corners) => c.map((v) => (v ? 1 : 0)).join("");
const ALL_CORNERS: Corners[] = Array.from({ length: 14 }, (_, i) => {
  const n = i + 1;
  return [!!(n & 8), !!(n & 4), !!(n & 2), !!(n & 1)];
});

export function hollowmere(): Tileset {
  const tiles: Tile[] = [];
  const add = (name: string, ground: Buf, behaviour: Behaviour = "walk", extra: Partial<Tile> = {}) =>
    tiles.push({ name, ground, behaviour, ...extra });

  add("grass", paint(canvas(), grass), "walk", { corners: ["grass", "grass", "grass", "grass"] });
  add(
    "grass_tuft",
    grassWith(1, (b, rnd) => [0, 1].forEach(() => tuft(b, ...(spot(rnd) as [number, number]), rnd() < 0.5))),
  );
  add(
    "grass_tufts",
    grassWith(2, (b, rnd) => [0, 1, 2, 3].forEach(() => tuft(b, ...(spot(rnd) as [number, number]), rnd() < 0.5))),
  );
  add("grass_flowers", grassWith(3, flowers));
  add("grass_stones", grassWith(4, stones));
  add("path", paint(canvas(), path), "walk", { corners: ["path", "path", "path", "path"] });
  add("water", paint(canvas(), water), "water", { corners: ["water", "water", "water", "water"] });
  add(
    "water_waves_b",
    paint(canvas(), (x: number, y: number) => water(x, y, 1)),
    "water",
    { corners: ["water", "water", "water", "water"] },
  );
  add(
    "water_waves_c",
    paint(canvas(), (x: number, y: number) => water(x, y, 2)),
    "water",
    { corners: ["water", "water", "water", "water"] },
  );
  for (const c of ALL_CORNERS) {
    const t = c.map((v) => (v ? "path" : "grass")) as Tile["corners"];
    add(`path_${bits(c)}`, pathTile(c), "walk", { corners: t });
  }
  for (const c of ALL_CORNERS) {
    const t = c.map((v) => (v ? "water" : "grass")) as Tile["corners"];
    // half or more of it is water: you can't stand there
    add(`water_${bits(c)}`, waterTile(c), c.filter(Boolean).length >= 2 ? "water" : "walk", { corners: t });
  }
  const tall = tallGrass();
  add("tall_grass", tall.ground, "grass", { over: tall.over });
  for (const end of ["left", "mid", "right"] as const) add(`ledge_${end}`, ledge(end), "ledge_down");
  for (const [variant, seed] of [
    ["a", 20],
    ["b", 57],
  ] as const) {
    const t = trees(seed);
    add(`tree_${variant}_top`, t.top, "solid");
    add(`tree_${variant}_mid`, t.mid, "solid");
    add(`tree_${variant}_bottom`, t.bottom, "solid");
  }
  const dead = deadTree();
  add("dead_tree_top", dead.top, "solid");
  add("dead_tree_bottom", dead.bottom, "solid");
  for (let i = 0; i < 16; i++) {
    const [n, e, s, w] = [!!(i & 8), !!(i & 4), !!(i & 2), !!(i & 1)];
    add(
      `fence_${n ? "n" : ""}${e ? "e" : ""}${s ? "s" : ""}${w ? "w" : ""}`.replace(/_$/, "_post"),
      fence(n, e, s, w),
      "solid",
    );
  }
  const lamp = lantern();
  add("lantern_top", lamp.top, "solid");
  add("lantern_bottom", lamp.bottom, "solid");
  add("sign", signpost(), "solid");
  add("rock", rock(), "solid");
  add("stump", stump(), "solid");
  add("reeds_grass", reeds(grass, 41), "solid");
  add("reeds_water", reeds(water, 43), "water");
  add("boardwalk_h", boardwalk(false));
  add("boardwalk_v", boardwalk(true));
  const houses: [string, HouseSpec][] = [
    ["home", { w: 5, h: 4, door: 1, windows: [3], roof: R.slate, walls: R.stone, lit: true }],
    ["lab", { w: 6, h: 4, door: 3, windows: [1, 4], roof: R.wood, walls: R.stone, lit: true }],
    ["shut", { w: 4, h: 4, door: 2, windows: [0], roof: R.slate, walls: R.stone, lit: false }],
  ];
  for (const [name, spec] of houses)
    house(spec).forEach((row, ty) => row.forEach((b, tx) => add(`${name}_${tx}_${ty}`, b, "solid")));

  return {
    name: "hollowmere",
    tiles,
    terrains: [
      { name: "grass", colour: "#3a6b45", tile: "grass" },
      { name: "path", colour: "#a07850", tile: "path" },
      { name: "water", colour: "#3a6a80", tile: "water" },
    ],
    indoor: false,
    lights: [...R.lantern],
  };
}

// --- the indoor tileset: homes ------------------------------------------------------------------

const VOID = R.night[0];

function planks(x: number, y: number) {
  const row = Math.floor(y / 4);
  const seam = y % 4 === 3 || (x + row * 7) % 16 === 0;
  return seam ? R.wood[1] : pick(R.wood.slice(2, 5), 0.5 + (pn(x, y, 8, 61, 2) - 0.5) * 0.6, x, y);
}

// limewashed plaster, darker towards the floor; `row` is -1 for the wall's upper row
const plaster = (x: number, y: number, row = 0) =>
  pick(R.bone.slice(0, 3), 0.55 + (pfbm(x, y, 63) - 0.5) * 0.4 - (y + row * TILE) * 0.012, x, y);

/** the wall's lower row: plaster above a wooden skirting board */
function wall(x: number, y: number) {
  if (y >= 13) return y === 13 ? R.wood[3] : R.wood[1];
  return plaster(x, y);
}

function furniture(w: number, h: number, draw: (b: Buf) => void, floor = true) {
  const b = paint(canvas(w * TILE, h * TILE), (x, y) =>
    floor ? planks(x % TILE, y % TILE) : wall(x % TILE, y % TILE),
  );
  draw(b);
  const out: Buf[] = [];
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) out.push(crop(b, tx * TILE, ty * TILE));
  return out;
}

function box(b: Buf, x0: number, y0: number, x1: number, y1: number, ramp: Colour[]) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      b.pset(x, y, edge ? ramp[0] : y === y0 + 1 ? ramp[ramp.length - 1] : ramp[Math.min(ramp.length - 2, 2)]);
    }
}

export function home(): Tileset {
  const tiles: Tile[] = [];
  const add = (name: string, ground: Buf, behaviour: Behaviour = "walk") => tiles.push({ name, ground, behaviour });

  add(
    "void",
    paint(canvas(), () => VOID),
    "solid",
  );
  add("floor", paint(canvas(), planks));
  add("wall", paint(canvas(), wall), "solid");
  add(
    "wall_top",
    paint(canvas(), (x, y) => plaster(x, y, -1)),
    "solid",
  );
  add(
    "wall_window",
    paint(canvas(), (x, y) => {
      if (x >= 2 && x <= 13 && y >= 2 && y <= 10) {
        const frame = x === 2 || x === 13 || y === 2 || y === 10 || x === 7 || x === 8;
        return frame ? R.wood[0] : pick(R.fog, 0.8 - y * 0.06, x, y);
      }
      if (y === 11 && x >= 1 && x <= 14) return R.wood[3];
      return wall(x, y);
    }),
    "solid",
  );
  add(
    "wall_clock",
    paint(canvas(), (x, y) => {
      const d = Math.hypot(x - 7.5, y - 6.5);
      if (d < 4.5) {
        if (d > 3.6) return R.wood[0];
        // the hands: both at the twelve, stopped
        if (x === 7 && y >= 3 && y <= 6) return R.outline[0];
        return R.bone[4];
      }
      return wall(x, y);
    }),
    "solid",
  );
  // the room's lower edge: the wall seen from above, then the door gap with its mat
  add(
    "wall_front",
    paint(canvas(), (x, y) => (y < 5 ? planks(x, y) : y === 5 ? R.wood[0] : y < 9 ? R.bone[1] : VOID)),
    "solid",
  );
  add(
    "mat",
    paint(canvas(), (x, y) => {
      if (x >= 2 && x <= 13 && y >= 3 && y <= 13) return (x + y) % 2 ? R.shoe[0] : R.earth[2];
      return planks(x, y);
    }),
  );
  // a rug: 3x2
  furniture(3, 2, (b) => {
    for (let y = 3; y < 29; y++)
      for (let x = 3; x < 45; x++) {
        const edge = x < 5 || x > 42 || y < 5 || y > 26;
        const diamond = (Math.abs((x % 12) - 6) + Math.abs((y % 12) - 6)) % 6 === 0;
        b.pset(x, y, edge ? R.shoe[0] : diamond ? R.bone[2] : y % 4 === 0 ? R.shoe[0] : R.abyss[0]);
      }
  }).forEach((b, i) => add(`rug_${i % 3}_${Math.floor(i / 3)}`, b));
  // a bed: 1x2
  furniture(1, 2, (b) => {
    box(b, 1, 1, 14, 29, R.wood);
    for (let y = 3; y < 9; y++) for (let x = 3; x < 13; x++) b.pset(x, y, y === 3 ? R.bone[4] : R.bone[3]);
    for (let y = 10; y < 28; y++)
      for (let x = 2; x < 14; x++) b.pset(x, y, y === 10 ? R.shirt[2] : (x + y) % 6 === 0 ? R.shirt[0] : R.shirt[1]);
    for (let x = 1; x < 15; x++) shade(b, x, 30, 0.45);
  }).forEach((b, i) => add(`bed_${i}`, b, "solid"));
  // a table: 2x1, with a radio on it
  furniture(2, 1, (b) => {
    box(b, 1, 2, 30, 10, R.wood);
    for (const x of [2, 29]) for (let y = 11; y < 15; y++) b.pset(x, y, R.wood[0]);
    for (let x = 1; x < 31; x++) shade(b, x, 15, 0.4);
    // the radio: a box with a dial and a grille
    box(b, 6, 0, 15, 7, R.earth);
    for (let y = 2; y < 6; y++) for (let x = 7; x < 11; x++) if ((x + y) % 2) b.pset(x, y, R.earth[0]);
    b.pset(13, 3, R.lantern[2]);
    b.pset(13, 4, R.bone[4]);
  }).forEach((b, i) => add(`table_${i}`, b, "counter"));
  // a chair
  add(
    "chair",
    furniture(1, 1, (b) => {
      box(b, 4, 2, 11, 6, R.wood);
      box(b, 4, 7, 11, 11, R.wood);
      for (const x of [4, 11]) for (let y = 12; y < 14; y++) b.pset(x, y, R.wood[0]);
      for (let x = 4; x < 12; x++) shade(b, x, 14, 0.4);
    })[0],
    "solid",
  );
  // a bookshelf against the wall: 1x2
  furniture(
    1,
    2,
    (b) => {
      box(b, 1, 2, 14, 30, R.wood);
      const rnd = P.rng(5);
      for (const shelf of [4, 12, 20]) {
        let x = 3;
        while (x < 13) {
          const w = 1 + Math.floor(rnd() * 2);
          const h = 5 + Math.floor(rnd() * 2);
          const c = [R.shoe[0], R.shirt[0], R.denim[0], R.earth[2], R.bone[1]][Math.floor(rnd() * 5)];
          for (let y = shelf + 7 - h; y < shelf + 7; y++) for (let i = 0; i < w && x + i < 13; i++) b.pset(x + i, y, c);
          x += w + (rnd() < 0.3 ? 1 : 0);
        }
        for (let x2 = 2; x2 < 14; x2++) b.pset(x2, shelf + 7, R.wood[0]);
      }
    },
    false,
  ).forEach((b, i) => add(`shelf_${i}`, b, "solid"));
  // the hearth: 2x2, a low fire
  furniture(
    2,
    2,
    (b) => {
      for (let y = 2; y < 32; y++)
        for (let x = 2; x < 30; x++)
          b.pset(
            x,
            y,
            (Math.floor(y / 4) + Math.floor(x / 6 + (Math.floor(y / 4) % 2) * 0.5)) % 2 ? R.stone[2] : R.stone[3],
          );
      for (let y = 2; y < 5; y++) for (let x = 0; x < 32; x++) b.pset(x, y, R.stone[1]);
      for (let y = 14; y < 30; y++) for (let x = 8; x < 24; x++) b.pset(x, y, R.night[0]);
      lump(b, 16, 25, 6, 4, [R.lantern[0], R.lantern[1], R.lantern[2], R.lantern[3], R.lantern[4]], 9, 0.4);
      for (let x = 9; x < 23; x++) b.pset(x, 29, R.wood[1]);
    },
    false,
  ).forEach((b, i) => add(`hearth_${i % 2}_${Math.floor(i / 2)}`, b, "solid"));
  // a potted fern
  add(
    "plant",
    furniture(1, 1, (b) => {
      box(b, 5, 9, 10, 14, R.earth);
      lump(b, 8, 6, 5, 4.5, [R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3], R.marsh[4]], 3, 0.4);
    })[0],
    "solid",
  );

  return {
    name: "home",
    tiles,
    terrains: [],
    indoor: true,
    lights: [...R.lantern],
  };
}

export const TILESETS = { hollowmere, home };
