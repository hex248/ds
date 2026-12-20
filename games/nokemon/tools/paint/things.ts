// the things standing in the world, each painted from its own seed so no two are alike: trees, dead
// trees, houses, fences, the lantern, signposts, rocks, stumps, reeds, boardwalks, ledges and tall
// grass. a thing is drawn in order of where it stands (further down is nearer), and everything above
// the top of its footprint's row goes over the actors, so walking behind it hides you.

import { type Canvas, type Colour, hash, lump, P, type Pen, pick, R, shadow } from "./kit.ts";

export const TILE = 16;

export interface Thing {
  /** the y it stands at, for drawing order */
  base: number;
  draw(canvas: Canvas): void;
}

/** the top of the grid row that y is in: what's above it goes over the actors */
const rowTop = (y: number) => Math.floor(y / TILE) * TILE;
const ALL_GROUND = Number.NEGATIVE_INFINITY;
const ALL_OVER = Number.POSITIVE_INFINITY;

// --- trees -------------------------------------------------------------------------------------------

const CANOPIES: Colour[][] = [
  [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3]],
  [R.night[0], R.night[1], R.marsh[0], R.marsh[1], R.marsh[2]],
  [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2], R.reed[2]],
];

/** a willow or an alder: a trunk, a crown of lumps and, on a willow, hanging strands */
export function tree(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const size = 10 + r() * 4;
  const willow = r() < 0.65;
  const canopy = CANOPIES[r() < 0.6 ? 0 : r() < 0.6 ? 1 : 2];
  const lean = Math.round((r() - 0.5) * 3);
  const extras = Array.from({ length: Math.floor(r() * 3) }, () => [r() - 0.5, r(), 0.32 + r() * 0.14]);
  const strands = Array.from({ length: willow ? Math.round(size * (0.7 + r() * 0.5)) : 0 }, () => [r(), r(), r()]);
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(rowTop(base));
      shadow(pen, x + 0.5, base + 1, size * 0.62, 2.4);
      const top = Math.round(base - size * 0.6);
      for (let y = top; y <= base; y++) {
        const shift = y < base - size * 0.35 ? lean : 0;
        pen.pset(x - 1 + shift, y, R.wood[2]);
        pen.pset(x + shift, y, R.wood[1]);
        pen.pset(x + 1 + shift, y, R.wood[0]);
      }
      pen.pset(x - 2, base, R.wood[1]);
      pen.pset(x + 2, base, R.wood[0]);
      const cx = x + lean;
      lump(pen, cx, base - size * 1.05, size * 0.75, size * 0.55, canopy, seed);
      lump(pen, cx - size * 0.45, base - size * 0.75, size * 0.5, size * 0.4, canopy, seed + 1);
      lump(pen, cx + size * 0.5, base - size * 0.7, size * 0.5, size * 0.42, canopy, seed + 2);
      extras.forEach(([dx, dy, k], i) =>
        lump(
          pen,
          cx + dx * size * 1.2,
          base - size * (0.85 + dy * 0.5),
          size * k,
          size * k * 0.8,
          canopy,
          seed + 5 + i,
        ),
      );
      for (const [u, v, w] of strands) {
        const sx = Math.round(cx - size * 0.9 + u * size * 1.8);
        const y0 = Math.round(base - size * 0.6 + v * 4);
        const len = 3 + Math.floor(w * 5);
        for (let k = 0; k < len; k++) pen.pset(sx, y0 + k, k === len - 1 ? canopy[4] : canopy[2]);
      }
    },
  };
}

/** a dead tree: a grey trunk forking into bare limbs */
export function deadTree(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const height = 18 + Math.floor(r() * 6);
  type Limb = [number, number, number, number];
  const limbs: Limb[] = [];
  const grow = (x0: number, y0: number, angle: number, length: number, depth: number) => {
    const x1 = x0 + Math.cos(angle) * length;
    const y1 = y0 - Math.sin(angle) * length;
    limbs.push([x0, y0, x1, y1]);
    if (depth > 0) {
      grow(x1, y1, angle + 0.35 + r() * 0.4, length * (0.55 + r() * 0.2), depth - 1);
      if (r() < 0.7) grow(x1, y1, angle - 0.35 - r() * 0.4, length * (0.5 + r() * 0.2), depth - 1);
    }
  };
  for (const [at, side] of [
    [0.45, -1],
    [0.6, 1],
    [0.8, -1],
  ])
    if (r() < 0.85) grow(x, base - height * at, Math.PI / 2 + side * (0.6 + r() * 0.5), 5 + r() * 3, 1);
  grow(x, base - height, Math.PI / 2 + (r() - 0.5) * 0.4, 4 + r() * 3, 1);
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(rowTop(base));
      shadow(pen, x + 0.5, base + 1, 5, 1.8);
      for (let y = base - height; y <= base; y++) {
        pen.pset(x, y, R.slate[2]);
        pen.pset(x + 1, y, R.slate[1]);
      }
      pen.pset(x - 1, base, R.slate[1]);
      pen.pset(x + 2, base, R.slate[0]);
      for (const [x0, y0, x1, y1] of limbs) pen.line(x0, y0, x1, y1, R.slate[1]);
      pen.pset(x, base - height, R.slate[3]);
    },
  };
}

// --- houses ------------------------------------------------------------------------------------------

export interface HouseSpec {
  /** in world pixels, on the grid */
  x: number;
  y: number;
  w: number;
  h: number;
  /** the door's column and the windows', in tiles from the left, on the bottom row */
  door: number;
  windows: number[];
  roof: Colour[];
  walls: Colour[];
  lit: boolean;
  seed: number;
}

/** a house: board walls on a stone footing, an overhanging roof, a chimney, a door and windows */
export function house(spec: HouseSpec): Thing {
  const { x: X, y: Y, w: W, h: H, roof, walls, seed } = spec;
  return {
    base: Y + H - 1,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      const x0 = X + 4;
      const x1 = X + W - 4;
      const roofTop = Y + 6;
      const wallTop = Y + H - 30;
      for (let x = x0 - 2; x < x1 + 2; x++) for (const y of [Y + H - 1, Y + H]) pen.shade(x, y, 0.45);
      for (let y = wallTop; y < Y + H - 1; y++)
        for (let x = x0; x < x1; x++) {
          const seam = (x - x0) % 5 === 0;
          const stain = P.noise(x * 0.3, y * 0.08, seed) - 0.5;
          const v = 0.5 + stain * 0.5 - (y - wallTop) * 0.004 + (x < x0 + 10 ? 0.08 : 0);
          pen.pset(x, y, seam ? walls[1] : pick(walls.slice(2, 5), v, x, y));
        }
      for (let x = x0; x < x1; x++) {
        pen.pset(x, Y + H - 4, walls[1]);
        pen.pset(x, Y + H - 3, (x >> 2) % 2 ? R.slate[2] : R.slate[1]);
        pen.pset(x, Y + H - 2, R.slate[0]);
      }
      for (let y = roofTop; y < wallTop + 3; y++) {
        const inset = Math.max(0, 6 - (y - roofTop)) - 3;
        for (let x = x0 + inset; x < x1 - inset; x++) {
          const row = Math.floor((y - roofTop) / 4);
          const off = row % 2 ? 3 : 0;
          const edge = (y - roofTop) % 4 === 3 || (x + off) % 7 === 0;
          // a few slates slipped or missing: darker gaps
          const slipped = P.hash(Math.floor((x + off) / 7), row, seed) < 0.06;
          const v = 0.75 - (y - roofTop) / (wallTop - roofTop + 10) + (P.noise(x * 0.5, y * 0.5, seed + 1) - 0.5) * 0.3;
          pen.pset(x, y, edge || slipped ? roof[0] : pick(roof.slice(1, 5), v, x, y));
        }
      }
      for (let x = x0 + 3; x < x1 - 3; x++) pen.pset(x, roofTop, roof[4]);
      for (let x = x0; x < x1; x++) {
        pen.pset(x, wallTop + 3, R.night[1]);
        pen.pset(x, wallTop + 4, walls[1]);
      }
      const cx = x1 - 20;
      for (let y = Y; y < roofTop + 6; y++)
        for (let x = cx; x < cx + 7; x++)
          pen.pset(
            x,
            y,
            x === cx ? R.stone[4] : y < Y + 2 ? R.stone[1] : pick(R.stone.slice(1, 4), 0.5 - (x - cx) * 0.05, x, y),
          );
      const dx = X + spec.door * TILE + 2;
      const dy = Y + H - 20;
      for (let y = dy; y < Y + H - 3; y++)
        for (let x = dx; x < dx + 12; x++) {
          const edge = x === dx || x === dx + 11 || y === dy;
          pen.pset(x, y, edge ? R.wood[0] : (x - dx) % 4 === 0 ? R.wood[1] : R.wood[2]);
        }
      pen.pset(dx + 9, dy + 9, R.lantern[2]);
      for (const col of spec.windows) {
        const wx = X + col * TILE + 1;
        const wy = Y + H - 22;
        for (let y = wy; y < wy + 11; y++)
          for (let x = wx; x < wx + 14; x++) {
            const frame = x === wx || x === wx + 13 || y === wy || y === wy + 10 || x === wx + 7 || y === wy + 5;
            const glass = spec.lit
              ? pick(R.lantern.slice(1, 4), 0.75 - (y - wy) * 0.05, x, y)
              : pick(R.night.slice(1, 4), 0.6 - (y - wy) * 0.06, x, y);
            pen.pset(x, y, frame ? R.wood[0] : glass);
          }
        for (let x = wx - 1; x < wx + 15; x++) pen.pset(x, wy + 11, R.wood[2]);
      }
    },
  };
}

// --- fences ------------------------------------------------------------------------------------------

function post(pen: Pen, x: number, y: number, seed: number) {
  const tall = hash(x, y, seed) < 0.3 ? 1 : 0;
  const top = y - tall;
  for (let yy = top; yy < y + 9; yy++)
    for (let xx = x; xx < x + 4; xx++)
      pen.pset(
        xx,
        yy,
        yy === top
          ? R.wood[4]
          : yy === top + 1
            ? R.wood[3]
            : xx === x
              ? R.wood[3]
              : xx === x + 3
                ? R.wood[0]
                : (yy + xx) % 4 === 0
                  ? R.wood[1]
                  : R.wood[2],
      );
  if (hash(x, y, seed + 1) < 0.35) pen.pset(x + 1, top, R.marsh[3]);
  for (let xx = x; xx < x + 4; xx++) pen.shade(xx, y + 9, 0.5);
}

/** one cell of a fence, its rails joining towards the neighbours it has */
export function fenceCell(cx: number, cy: number, n: boolean, e: boolean, s: boolean, w: boolean, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  return {
    base: Y + 12,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      const rails = (x0: number, x1: number) => {
        const broken = hash(cx * 2 + x0, cy, seed) < 0.1;
        for (let x = x0; x < x1; x++)
          for (const [i, ry] of [5, 9].entries()) {
            if (broken && i === 0 && x > x0 + 2) continue;
            pen.pset(X + x, Y + ry, R.wood[3]);
            pen.pset(X + x, Y + ry + 1, (X + x) % 7 === 0 ? R.wood[0] : R.wood[1]);
            pen.shade(X + x, Y + ry + 2, 0.3);
          }
      };
      if (w) rails(0, 8);
      if (e) rails(8, TILE);
      const upright = (y0: number, y1: number) => {
        for (let y = y0; y < y1; y++) {
          pen.pset(X + 7, Y + y, R.wood[3]);
          pen.pset(X + 8, Y + y, R.wood[1]);
          pen.shade(X + 9, Y + y, 0.3);
        }
      };
      if (n) upright(0, 4);
      if (s) upright(12, TILE);
      post(pen, X + 6, Y + 3, seed);
    },
  };
}

// --- small things ------------------------------------------------------------------------------------

/** the magic lantern: an iron post with a warm glass head, a tile taller than its footprint */
export function lantern(cx: number, cy: number): Thing {
  const x = cx * TILE + 7;
  const base = cy * TILE + 13;
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(cy * TILE);
      shadow(pen, x + 1, base + 1, 5, 1.6);
      for (let y = base - 15; y <= base; y++) {
        pen.pset(x, y, R.stone[2]);
        pen.pset(x + 1, y, R.stone[0]);
      }
      for (let xx = x - 2; xx <= x + 3; xx++) pen.pset(xx, base, R.stone[0]);
      for (let xx = x - 1; xx <= x + 2; xx++) pen.pset(xx, base - 1, R.stone[1]);
      const head = base - 16;
      for (let xx = x - 3; xx <= x + 4; xx++) pen.pset(xx, head, R.stone[0]);
      for (let y = head - 9; y < head; y++)
        for (let xx = x - 3; xx <= x + 4; xx++) {
          const frame = xx === x - 3 || xx === x + 4;
          const v = 0.9 - Math.abs(xx - x - 0.5) * 0.12 - Math.abs(y - (head - 5)) * 0.06;
          pen.pset(xx, y, frame ? R.stone[0] : pick(R.lantern.slice(1, 5), v, xx, y));
        }
      for (let xx = x - 2; xx <= x + 3; xx++) pen.pset(xx, head - 10, R.stone[1]);
      pen.pset(x, head - 11, R.stone[0]);
      pen.pset(x + 1, head - 11, R.stone[0]);
      pen.pset(x, head - 12, R.stone[1]);
    },
  };
}

export function signpost(cx: number, cy: number, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const tilt = hash(cx, cy, seed) < 0.4 ? 1 : 0;
  return {
    base: Y + 14,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      shadow(pen, X + 8, Y + 15, 5, 1.2);
      for (let y = Y + 9; y < Y + 15; y++) {
        pen.pset(X + 7, y, R.wood[2]);
        pen.pset(X + 8, y, R.wood[0]);
      }
      for (let y = 2; y < 9; y++)
        for (let x = 2; x < 14; x++) {
          const yy = Y + y + (tilt && x > 8 ? 1 : 0);
          const edge = y === 2 || y === 8 || x === 2 || x === 13;
          pen.pset(X + x, yy, edge ? R.wood[0] : y === 3 ? R.wood[4] : (x + y * 3) % 5 === 0 ? R.wood[2] : R.wood[3]);
        }
      for (const x of [4, 5, 7, 8, 10, 11]) pen.pset(X + x, Y + 5 + (tilt && x > 8 ? 1 : 0), R.wood[1]);
      for (const x of [5, 6, 9]) pen.pset(X + x, Y + 6 + (tilt && x > 8 ? 1 : 0), R.wood[1]);
    },
  };
}

export function rock(cx: number, cy: number, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const r = P.rng(seed);
  const rx = 5 + r() * 1.5;
  const ry = 4.5 + r() * 1.5;
  return {
    base: Y + 13,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      shadow(pen, X + 8, Y + 13.5, rx + 1, 1.8, 0.5);
      lump(pen, X + 8, Y + 13 - ry, rx, ry, R.stone.slice(0, 5), seed, 0.25);
      for (let x = 4; x < 11; x++)
        if (P.hash(X + x, Y, seed) > 0.4)
          pen.pset(X + x, Y + 13 - ry * 2 + 1 + (x % 2), x % 3 ? R.marsh[2] : R.marsh[3]);
    },
  };
}

export function stump(cx: number, cy: number, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const tall = Math.floor(P.hash(cx, cy, seed) * 3);
  return {
    base: Y + 13,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      shadow(pen, X + 8, Y + 13.5, 5.5, 1.6);
      for (let y = 7 - tall; y < 13; y++)
        for (let x = 4; x < 12; x++)
          pen.pset(X + x, Y + y, x === 4 ? R.wood[3] : x === 11 ? R.wood[0] : (x + y) % 3 ? R.wood[2] : R.wood[1]);
      for (let y = 4; y < 8; y++)
        for (let x = 4; x < 12; x++) {
          const d = Math.hypot(x - 7.5, (y - 5.5) * 2);
          if (d < 4.2) pen.pset(X + x, Y + y - tall, d < 1.5 ? R.wood[2] : d < 3 ? R.wood[3] : R.wood[4]);
        }
    },
  };
}

/** a stem of reed, maybe with a bulrush head */
export function reed(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const h = 6 + Math.floor(r() * 7);
  const lean = r() < 0.5 ? -1 : 1;
  const shade = 1 + Math.floor(r() * 2);
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(rowTop(base));
      for (let k = 0; k < h; k++) {
        const xx = x + (k > h * 0.6 ? lean : 0);
        pen.pset(xx, base - k, k < 2 ? R.reed[0] : k < h - 3 ? R.reed[shade] : R.reed[3]);
      }
      if (h > 9) {
        pen.pset(x + lean, base - h, R.wood[2]);
        pen.pset(x + lean, base - h - 1, R.wood[1]);
      }
    },
  };
}

/** a boardwalk over the water: planks across it, on posts */
export function boardwalk(X: number, Y: number, W: number, H: number, seed: number): Thing {
  const vertical = H > W;
  return {
    base: Y + H,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      const along = vertical ? H : W;
      const across = vertical ? W : H;
      for (let i = 0; i < along; i++) {
        const gap = (i + 3) % 6 === 0;
        const plank = Math.floor((i + 3) / 6);
        const worn = P.hash(plank, 0, seed);
        for (let j = 2; j < across - 3; j++) {
          const [x, y] = vertical ? [X + j, Y + i] : [X + i, Y + j];
          const v = 0.55 + (P.noise(x * 0.2, y * 0.7, seed) - 0.5) * 0.5 - (j - 2) * 0.03 + (worn - 0.5) * 0.25;
          // a missing plank here and there
          const missing = worn < 0.05 && j > 3 && j < across - 5;
          pen.pset(x, y, gap || missing ? R.wood[0] : pick(R.wood.slice(1, 5), v, x, y));
        }
        const [ex, ey] = vertical ? [X + across - 3, Y + i] : [X + i, Y + across - 3];
        pen.pset(ex, ey, R.wood[0]);
        pen.shade(vertical ? ex + 1 : ex, vertical ? ey : ey + 1, 0.5);
        if (!vertical && i % 18 === 4) for (let y = Y + across - 3; y < Y + across; y++) pen.pset(X + i, y, R.wood[0]);
      }
    },
  };
}

/**
 * a low earth step across a row of cells, seen from above and in front: a wavy grass lip with blades
 * hanging over, an earth face lit at the top and dark at its foot, the odd stone and root, and a shadow
 * cast on the ground below. its ends curve down into the grass. you hop down it.
 */
export function ledge(cx0: number, cx1: number, cy: number, seed: number): Thing {
  const Y = cy * TILE;
  return {
    base: Y + 14,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      const x0 = cx0 * TILE;
      const x1 = cx1 * TILE + TILE - 1;
      const foot = Y + 13;
      for (let x = x0; x <= x1; x++) {
        const fromEnd = Math.min(x - x0, x1 - x);
        const fade = fromEnd < 8 ? (8 - fromEnd) / 8 : 0;
        const lip = Y + 5 + Math.round((P.noise(x * 0.12, Y, seed) - 0.5) * 4 + fade * fade * 8);
        // the plateau's lit edge, just behind the lip
        for (let y = lip - 4; y < lip - 1; y++) if ((x + y) % 2 === 0 || y === lip - 2) pen.pset(x, y, R.marsh[3]);
        if (lip >= foot - 1) continue;
        pen.pset(x, lip - 1, R.marsh[3]);
        pen.pset(x, lip, R.marsh[2]);
        for (let y = lip + 1; y < foot; y++) {
          const depth = (y - lip - 1) / Math.max(1, foot - lip - 2);
          const crack = hash(x, 0, seed) < 0.14 && depth > 0.3 && depth < 0.35 + hash(x, 1, seed) * 0.4;
          const lower = depth > 0.55 || (depth > 0.35 && (x + y) % 2 === 0);
          pen.pset(x, y, crack ? R.earth[0] : lower ? R.earth[1] : R.earth[2]);
        }
        pen.pset(x, foot, R.earth[0]);
        // turf hanging over the lip, in clumps
        const clump = Math.floor(P.noise(x * 0.5, Y, seed + 4) * 4) - 1;
        for (let k = 1; k <= clump; k++) pen.pset(x, lip + k, k === clump ? R.marsh[1] : R.marsh[2]);
        // the shadow it casts on the ground below
        const fadeShadow = 1 - fade;
        pen.shade(x, foot + 1, 0.55 * fadeShadow);
        pen.shade(x, foot + 2, 0.45 * fadeShadow);
        if ((x + foot) % 2 === 0) pen.shade(x, foot + 3, 0.35 * fadeShadow);
        if ((x + foot) % 2 === 1 && fade === 0) pen.shade(x, foot + 4, 0.2);
      }
      // stones and roots showing in the face
      const r = P.rng(seed);
      for (let i = 0; i < Math.max(1, cx1 - cx0 + 1); i++) {
        const sx = Math.round(x0 + 8 + r() * (x1 - x0 - 16));
        if (r() < 0.55) {
          pen.pset(sx, foot - 3, R.stone[3]);
          pen.pset(sx + 1, foot - 3, R.stone[2]);
          pen.pset(sx, foot - 2, R.stone[1]);
          pen.pset(sx + 1, foot - 2, R.stone[1]);
        } else for (let k = 0; k < 5; k++) pen.pset(sx + k, foot - 5 + (k >> 1), k === 0 ? R.wood[2] : R.wood[1]);
      }
    },
  };
}

/** a low shrub at the forest's edge */
export function shrub(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const rx = 3 + r() * 2.5;
  const ry = 2.2 + r() * 1.5;
  const ramp =
    r() < 0.5
      ? [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3]]
      : [R.night[0], R.night[1], R.marsh[0], R.marsh[1], R.marsh[2]];
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      shadow(pen, x + 0.5, base + 0.5, rx, 1.2, 0.35);
      lump(pen, x, base - ry, rx, ry, ramp, seed, 0.3);
    },
  };
}

/** a clump of sedge in tall grass; the front row is drawn over whoever stands in it too */
export function sedge(cx: number, base: number, height: number, seed: number, front: boolean): Thing {
  const r = P.rng(seed);
  const spread = r() < 0.3 ? [-1, 0, 1] : r() < 0.5 ? [-2, -1, 0, 1] : [-2, -1, 0, 1, 2];
  const blades = spread.map((dx) => ({ dx, h: height - Math.abs(dx) - Math.floor(r() * 2), tip: r() }));
  // most sedge is green; some has gone over, yellow at the tips
  const body = r() < 0.75 ? [R.marsh[2], R.marsh[3]] : [R.marsh[2], R.reed[2]];
  const paint = (pen: Pen) => {
    for (const { dx, h, tip } of blades) {
      const lean = dx < 0 ? -1 : dx > 0 ? 1 : 0;
      for (let k = 0; k < h; k++) {
        const x = cx + dx + (k > h * 0.5 ? lean : 0);
        const lit = dx <= 0 ? body[1] : body[0];
        const c = k < 2 ? R.marsh[1] : k < h - 2 ? lit : k === h - 1 ? (tip < 0.4 ? R.reed[3] : R.marsh[4]) : body[1];
        pen.pset(x, base - k, c);
      }
    }
  };
  return {
    base,
    draw(canvas) {
      paint(canvas.pen(ALL_GROUND));
      if (front) paint(canvas.pen(ALL_OVER));
    },
  };
}
