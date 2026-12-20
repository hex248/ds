// lamplighter's ground and walls, drawn in code: a bamboo grove seen from above and a little to the
// south, so a wall with path below it shows its culms, and gravel paths between. plus the night sky
// above the grove, which the camera pans up to when the boss comes.
//
// tiles are 16x16. canopy noise repeats every tile, so any two wall tiles meet without a seam.

import { type Buf, type Colour, col, P } from "./palette.ts";

export const T = 16;

const rnd = (seed: number) => P.rng(seed);
/**
 * noise that repeats every tile both ways: four copies a tile apart, each weighted by how near the
 * pixel is to its corner, so the left edge matches the right and the top the bottom
 */
function tileNoise(x: number, y: number, scale: number, seed: number) {
  const n = (px: number, py: number) => P.fbm(px / scale, py / scale, 3, seed);
  const u = (((x % T) + T) % T) / T, v = (((y % T) + T) % T) / T;
  return (
    n(x, y) * (1 - u) * (1 - v) + n(x - T, y) * u * (1 - v) + n(x, y - T) * (1 - u) * v + n(x - T, y - T) * u * v
  );
}

/** sides of a wall tile that open onto path */
export const N = 1, E = 2, S = 4, W = 8;

/** the canopy's colour at a pixel: leaf clumps lit from the top left, gaps in shade */
function canopy(x: number, y: number, seed: number): Colour {
  const v = tileNoise(x, y, 5, seed) + 0.12 * tileNoise(x + 3, y + 7, 3, seed + 5);
  // leaves: short strokes from the bottom right to the top left catch the light
  const stroke = (x + y * 2 + Math.floor(tileNoise(x, y, 4, seed + 9) * 6)) % 7 === 0;
  if (v < 0.5) return "night";
  if (stroke && v > 0.62) return "teal";
  return "bamboo";
}

function wallTile(sides: number, variant: number): Buf {
  const b = new P.Buf(T, T);
  const seed = 11;
  const r = rnd(100 + variant);
  // culm offsets for this variant: where each stalk's nodes fall
  const nodes = Array.from({ length: 4 }, () => Math.floor(r() * 5));
  const faceTop = sides & S ? 9 : T;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let c: Colour;
      if (y >= faceTop) {
        // the culms: three pixels lit to shade, then a dark gap
        const k = x % 4;
        const node = (y + nodes[x >> 2]) % 5 === 0;
        c = k === 3 ? "ink" : node ? (k === 0 ? "teal" : "night") : (["teal", "bamboo", "night"] as Colour[])[k];
        if (y === faceTop) c = "ink";
        // leaves hanging over the top of the culms
        if (y === faceTop + 1 && k !== 3 && tileNoise(x, 0, 3, seed + variant) > 0.55) c = "night";
      } else {
        c = canopy(x, y, seed);
        // a few extra leaves per variant, away from the edges so neighbours still meet cleanly
        if (x > 2 && x < 13 && y > 2 && y < faceTop - 2 && r() < 0.04) c = "teal";
      }
      // edges onto the path: an ink line, lit on the north side
      if (sides & N && y === 0) c = "ink";
      else if (sides & N && y === 1 && c !== "night") c = "teal";
      if (sides & W && x === 0 && y < faceTop) c = "ink";
      if (sides & E && x === T - 1 && y < faceTop) c = "ink";
      b.pset(x, y, col(c));
    }
  return b;
}

function floorTile(shadowN: boolean, variant: number): Buf {
  const b = new P.Buf(T, T);
  const r = rnd(300 + variant);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const v = tileNoise(x, y, 4, 40) * 0.85 + tileNoise(x, y, 2.5, 41) * 0.25;
      let c: Colour = v > 0.72 ? "paper" : v < 0.38 ? "mist" : "stone";
      b.pset(x, y, col(c));
    }
  // pebbles: small dark stones with a lit top left
  const pebbles = 3 + Math.floor(r() * 3);
  for (let i = 0; i < pebbles; i++) {
    const px = 1 + Math.floor(r() * 13), py = 1 + Math.floor(r() * 13);
    b.pset(px, py, col("bark"));
    b.pset(px + 1, py, col("bark"));
    b.pset(px, py - 1, col("blush"));
  }
  if (variant === 3) {
    // a stepping stone
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const d = ((x - 7.5) / 5.5) ** 2 + ((y - 8) / 4.2) ** 2;
        if (d > 1.15) continue;
        let c: Colour = d > 0.85 ? "mist" : x + y < 13 ? "paper" : "stone";
        if (d > 1) c = "ink";
        b.pset(x, y, col(c));
      }
  }
  if (variant === 2) {
    // a tuft of moss
    for (const [x, y] of [
      [4, 10],
      [5, 9],
      [6, 10],
      [5, 10],
      [11, 4],
      [12, 3],
    ])
      b.pset(x, y, col("bamboo"));
  }
  if (shadowN)
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < T; x++) {
        // the grove's shade falls on the path below it, thinning out
        if (y < 2 || P.bt(x, y) < 0.5) b.pset(x, y, col(y === 0 ? "night" : "mist"));
      }
  return b;
}

/** every wall tile, indexed by sides * WALL_VARIANTS + variant */
export const WALL_VARIANTS = 2;
export function walls(): Buf[] {
  const out: Buf[] = [];
  for (let sides = 0; sides < 16; sides++) for (let v = 0; v < WALL_VARIANTS; v++) out.push(wallTile(sides, v));
  return out;
}

/** every floor tile, indexed by (shadow ? FLOOR_VARIANTS : 0) + variant */
export const FLOOR_VARIANTS = 4;
export function floors(): Buf[] {
  const out: Buf[] = [];
  for (const shadow of [false, true]) for (let v = 0; v < FLOOR_VARIANTS; v++) out.push(floorTile(shadow, v));
  return out;
}

/** the night above the grove: stars, a moon, and the tops of the bamboo along the bottom */
export function sky(w = 400, h = 240): Buf {
  const b = new P.Buf(w, h);
  const r = rnd(7);
  // ink high up, deepening into night towards the horizon, ordered-dithered over a wide strip
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const t = Math.min(1, Math.max(0, (y - 24) / 120));
      const night = t * 16 > bayer[((y & 3) << 2) | (x & 3)];
      b.pset(x, y, col(night ? "night" : "ink"));
    }
  for (let i = 0; i < 90; i++) {
    const x = Math.floor(r() * w), y = Math.floor(r() * h * 0.7);
    b.pset(x, y, col(r() < 0.25 ? "paper" : "mist"));
  }
  // the moon, low on the right above the bamboo, with its maria
  const mx = 340, my = 112, mr = 18;
  for (let y = -mr; y <= mr; y++)
    for (let x = -mr; x <= mr; x++) {
      const d = Math.hypot(x, y) / mr;
      if (d > 1) continue;
      const mare = P.fbm((x + 40) / 7, (y + 40) / 7, 2, 3) > 0.58;
      b.pset(mx + x, my + y, col(d > 0.93 ? "stone" : mare ? "stone" : "paper"));
    }
  // bamboo tops in two rows: the back one green where the moon finds it, the front one in ink
  const rows: [number, Colour, Colour][] = [
    [h - 84, "bamboo", "teal"],
    [h - 46, "ink", "night"],
  ];
  /** a lance-shaped leaf from x, y along an angle: thin at both ends, two wide in the middle */
  const leaf = (x: number, y: number, angle: number, len: number, c: Colour) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let j = 0; j < len; j++) {
      const lx = Math.round(x + dx * j), ly = Math.round(y + dy * j);
      b.pset(lx, ly, col(c));
      if (j > 0 && j < len - 2) b.pset(lx + (Math.abs(dy) > 0.7 ? 1 : 0), ly + (Math.abs(dy) > 0.7 ? 0 : 1), col(c));
    }
  };
  for (const [base, stalk, shine] of rows) {
    for (let x = -4; x < w + 4; x += 10 + Math.floor(r() * 9)) {
      const top = base - Math.floor(r() * 30);
      const lean = (r() - 0.5) * 0.12;
      const at = (y: number) => Math.round(x + (y - h) * lean);
      for (let y = top; y < h; y++) {
        const cx = at(y);
        b.pset(cx, y, col(stalk));
        b.pset(cx + 1, y, col(stalk));
        // a node every so often, catching the light
        if ((y - top) % 13 === 12) b.pset(cx + 1, y, col(shine));
      }
      // sprays of drooping leaves off the upper culm, thickest near the top
      const sprays = 4 + Math.floor(r() * 3);
      for (let k = 0; k < sprays; k++) {
        const sy = top + Math.floor(r() * r() * 34);
        const side = k % 2 ? 1 : -1;
        const sx = at(sy) + (side > 0 ? 2 : -1);
        const leaves = 3 + Math.floor(r() * 3);
        for (let l = 0; l < leaves; l++) {
          // fanned from nearly level to hanging, on its side of the culm
          const droop = 0.25 + (l / leaves) * 1.0 + (r() - 0.5) * 0.3;
          const angle = side > 0 ? droop : Math.PI - droop;
          leaf(sx, sy, angle, 6 + Math.floor(r() * 4), stalk);
        }
        if (r() < 0.5) b.pset(sx + side * 3, sy + 1, col(shine));
      }
      // a tuft at the very tip
      leaf(at(top), top, -Math.PI / 2 + (r() - 0.5) * 0.6, 4, stalk);
    }
  }
  return b;
}
