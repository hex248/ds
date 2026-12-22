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

/** a fir: a dark spire of drooping tiers, each lit on its left and shading the one below */
export function fir(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const height = 21 + Math.floor(r() * 8);
  const tiers = 4 + Math.floor(r() * 2);
  const wide = 7.5 + r() * 2.5;
  const ramp =
    r() < 0.6 ? [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2]] : [R.marsh[0], R.marsh[1], R.marsh[1], R.marsh[3]];
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(rowTop(base));
      shadow(pen, x + 0.5, base + 1, wide * 0.8, 2.2);
      for (let y = base - 5; y <= base; y++) {
        pen.pset(x, y, R.wood[1]);
        pen.pset(x + 1, y, R.wood[0]);
      }
      const span = height - 3;
      const step = span / tiers;
      // from the bottom up, each tier a skirt of boughs drooping to its points, over the one below
      for (let tier = tiers - 1; tier >= 0; tier--) {
        const half = Math.round((wide * (tier + 1.1)) / tiers);
        const top = base - height + Math.round(tier * step) - (tier ? 3 : 0);
        for (let dx = -half; dx <= half; dx++) {
          const out = Math.abs(dx) / (half + 0.5);
          const from = top + Math.round(out * step * 1.05);
          const to = top + Math.round(step + 3 + out * 1.5) - (Math.abs(dx + tier) % 3 === 0 ? 2 : 0);
          for (let y = from; y <= to; y++) {
            const v = 0.7 - (dx / half) * 0.42 - ((y - from) / Math.max(4, to - from)) * 0.35;
            const c = y === to ? R.night[0] : y === from && dx < half * 0.3 ? ramp[3] : pick(ramp, v, x + dx, y, 0.1);
            pen.pset(x + dx, y, c);
          }
        }
      }
      pen.pset(x, base - height - 1, ramp[2]);
    },
  };
}

/** a birch: a pale, flecked trunk and a light, airy crown */
export function birch(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const height = 20 + Math.floor(r() * 5);
  const lean = Math.round((r() - 0.5) * 3);
  const ramp =
    r() < 0.7
      ? [R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3], R.marsh[4]]
      : [R.marsh[1], R.reed[1], R.marsh[3], R.reed[3]];
  const crown = Array.from({ length: 6 }, (_, i) => [(r() - 0.5) * 10, 0.5 + (i / 6) * 0.55, 3 + r() * 2]);
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(rowTop(base));
      shadow(pen, x + 0.5, base + 1, 5.5, 2);
      const at = (k: number) => x + Math.round((k / height) * lean);
      const trunk = (from: number, to: number) => {
        for (let k = from; k < to; k++) {
          const fleck = hash(k, 0, seed) < 0.25;
          pen.pset(at(k), base - k, fleck ? R.slate[1] : R.bone[3]);
          pen.pset(at(k) + 1, base - k, fleck && k % 2 ? R.slate[1] : R.stone[3]);
        }
      };
      trunk(0, Math.floor(height * 0.8));
      for (const [i, [dx, up, size]] of crown.entries())
        lump(pen, at(height) + dx, base - height * up, size + 1, size * 0.85, ramp, seed + i, 0.4);
      // the trunk again, glimpsed through the leaves
      trunk(Math.floor(height * 0.5), Math.floor(height * 0.62));
    },
  };
}

/** a bush in the undergrowth, where a wood thins out at its edge */
export function bush(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const rx = 5 + r() * 3;
  const ry = 3.6 + r() * 1.8;
  const ramp = CANOPIES[r() < 0.55 ? 0 : r() < 0.75 ? 1 : 2];
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      shadow(pen, x + 1, base + 0.5, rx, 1.6, 0.4);
      lump(pen, x, base - ry, rx, ry, ramp, seed, 0.3);
      lump(pen, x - rx * 0.35, base - ry * 1.45, rx * 0.55, ry * 0.6, ramp, seed + 1, 0.3);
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

export const HOUSE_STYLES = ["home", "lab", "shut", "shop", "substation", "station", "chapel", "pumphouse"] as const;
export type HouseStyle = (typeof HOUSE_STYLES)[number];

export interface HouseSpec {
  /** in world pixels, on the grid */
  x: number;
  y: number;
  w: number;
  h: number;
  style: HouseStyle;
  /** the door's column and the windows', in tiles from the left, on the bottom row */
  door: number;
  windows: number[];
  seed: number;
  name: string;
}

interface Look {
  roof: Colour[];
  /** weatherboard, stone blocks, bare vertical planks, or brick */
  walls: "boards" | "blocks" | "planks" | "brick";
  wall: Colour[];
  lit: boolean;
  /** how much moss has taken the roof, 0 to 1 */
  moss: number;
  /** slates gone from the roof, 0 to 1 */
  missing: number;
  /** what stands on the roof: a chimney, insulators (the substation), an aerial (the station)... */
  top: "chimney" | "insulators" | "aerial" | "belfry" | "stack";
  /** a wooden door, or a steel one */
  steel: boolean;
}

const LOOKS: Record<HouseStyle, Look> = {
  home: {
    roof: R.slate,
    walls: "boards",
    wall: R.stone,
    lit: true,
    moss: 0.25,
    missing: 0.03,
    top: "chimney",
    steel: false,
  },
  lab: {
    roof: R.wood,
    walls: "blocks",
    wall: R.stone,
    lit: true,
    moss: 0.12,
    missing: 0.01,
    top: "chimney",
    steel: false,
  },
  shut: {
    roof: R.slate,
    walls: "planks",
    wall: R.slate,
    lit: false,
    moss: 0.6,
    missing: 0.1,
    top: "chimney",
    steel: false,
  },
  shop: {
    roof: R.wood,
    walls: "boards",
    wall: R.wood,
    lit: true,
    moss: 0.08,
    missing: 0.01,
    top: "chimney",
    steel: false,
  },
  substation: {
    roof: R.slate,
    walls: "blocks",
    wall: R.stone,
    lit: false,
    moss: 0.05,
    missing: 0,
    top: "insulators",
    steel: true,
  },
  station: {
    roof: R.slate,
    walls: "blocks",
    wall: R.slate,
    lit: false,
    moss: 0.3,
    missing: 0.04,
    top: "aerial",
    steel: true,
  },
  chapel: {
    roof: R.slate,
    walls: "blocks",
    wall: R.stone,
    lit: false,
    moss: 0.28,
    missing: 0.02,
    top: "belfry",
    steel: false,
  },
  pumphouse: {
    roof: R.slate,
    walls: "brick",
    wall: R.wood,
    lit: true,
    moss: 0.12,
    missing: 0,
    top: "stack",
    steel: true,
  },
};

/**
 * the pump house's works: a tall brick stack, a louvred vent along the ridge, and the outfall, a fat iron
 * pipe out of its right-hand wall and down into the sea
 */
function pumpStack(pen: Pen, X: number, Y: number, W: number, ridge: number, footing: number, seed: number) {
  const vent = X + Math.round(W * 0.42);
  for (let y = ridge - 7; y <= ridge + 1; y++)
    for (let x = vent; x < vent + 46; x++) {
      const end = x === vent || x === vent + 45;
      const slat = (y - ridge + 7) % 3;
      const roof = y < ridge - 4;
      pen.pset(x, y, roof ? R.slate[y === ridge - 7 ? 4 : 3] : end ? R.wood[1] : slat === 0 ? R.stone[2] : R.night[1]);
    }
  const sx = X + Math.round(W * 0.16);
  const top = Y - 34;
  for (let y = top; y < ridge + 14; y++) {
    // it tapers, with a corbelled lip and two iron bands
    const lip = y < top + 5;
    const half = lip ? 8 : 6 + Math.floor((y - top) / 26);
    for (let dx = -half; dx < half; dx++) {
      const course = Math.floor((y - top) / 3);
      const joint = (y - top) % 3 === 2 || (dx + 20 + (course % 2) * 3) % 7 === 0;
      const band = y === top + 14 || y === top + 32;
      const level = dx < -half + 3 ? 3 : dx > half - 4 ? 1 : 2;
      const soot = y < top + 9 && hash(sx + dx, y, seed + 11) < 0.55;
      const c = band
        ? R.stone[level]
        : joint
          ? R.wood[0]
          : soot
            ? R.wood[0]
            : R.wood[level + (hash(Math.floor((dx + 20) / 7), course, seed) < 0.2 ? 1 : 0)];
      pen.pset(sx + dx, y, dx === -half || dx === half - 1 ? R.night[1] : c);
    }
  }
  for (let dx = -8; dx < 8; dx++) pen.pset(sx + dx, top, dx < 4 ? R.wood[4] : R.wood[2]);
  // the outfall
  const px = X + W - 2;
  const py = footing - 15;
  const shade = [R.stone[4], R.stone[3], R.stone[3], R.stone[2], R.stone[2], R.stone[1], R.night[1]];
  for (let x = px; x < px + 17; x++) for (let k = 0; k < 7; k++) pen.pset(x, py + k, shade[k]);
  for (let y = py + 1; y < footing + 6; y++)
    for (let k = 0; k < 7; k++) if (y - py >= k * 0.6) pen.pset(px + 17 - 6 + k + 3, y, shade[k]);
  for (const x of [px + 3, px + 4]) for (let k = -1; k < 8; k++) pen.pset(x, py + k, k < 1 ? R.stone[4] : R.stone[1]);
  for (const y of [py + 12, py + 13])
    for (let k = -1; k < 8; k++) pen.pset(px + 14 + k, y, k < 2 ? R.stone[4] : R.stone[1]);
}

const WINDOW_W = 12;
const DOOR_W = 10;

/**
 * a house filling its rectangle: a hipped roof of slates or tiles with a ridge, moss and gaps, a chimney,
 * eaves shading the wall, walls of weatherboard, stone or bare planks on a stone footing, and a door and
 * windows on its front, each inside the walls. the shut house is boarded up.
 */
export function house(spec: HouseSpec): Thing {
  const { x: X, y: Y, w: W, h: H, seed } = spec;
  const look = LOOKS[spec.style];
  const r = P.rng(seed);
  // the walls stand 2 px in from the rectangle; the roof overhangs them to its edges
  const x0 = X + 2;
  const x1 = X + W - 2;
  const foot = Y + H - 1;
  const footing = foot - 3;
  const wallTop = Y + H - 30;
  const ridge = Y + 6;
  const eave = wallTop + 2;
  // where the door and windows go: centred in their column, nudged inside the walls
  const slot = (col: number, w: number, what: string) => {
    if (col < 0 || col >= W / TILE) throw new Error(`house "${spec.name}": its ${what} column ${col} is outside it`);
    return Math.max(x0 + 2, Math.min(x1 - 2 - w, X + col * TILE + Math.floor((TILE - w) / 2)));
  };
  const door = slot(spec.door, DOOR_W, "door");
  const windows = spec.windows.map((c) => {
    if (c === spec.door) throw new Error(`house "${spec.name}": a window and the door share column ${c}`);
    return slot(c, WINDOW_W, "window");
  });
  const chimney = r() < 0.5 ? x0 + 8 + Math.floor(r() * 6) : x1 - 16 - Math.floor(r() * 6);
  const ivy = look.moss > 0.4 || r() < 0.4 ? (r() < 0.5 ? x0 : x1 - 1) : -1;
  return {
    base: foot,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      // its shadow on the ground in front
      for (let x = X; x < X + W; x++) {
        pen.shade(x, foot + 1, 0.5);
        if ((x + foot) % 2 === 0) pen.shade(x, foot + 2, 0.35);
      }

      // walls
      for (let y = wallTop; y < footing; y++)
        for (let x = x0; x < x1; x++) {
          const u = x - x0;
          const v = y - wallTop;
          let c: Colour;
          if (look.walls === "boards") {
            // weatherboard: 4 px boards, each lit along its top and shadowed under its lip
            const board = Math.floor(v / 4);
            const tone = hash(Math.floor((u + board * 11) / 23), board, seed) - 0.5;
            c =
              v % 4 === 3
                ? look.wall[1]
                : v % 4 === 0
                  ? look.wall[4]
                  : pick(look.wall.slice(2, 4), 0.55 + tone * 0.6, x, y);
          } else if (look.walls === "blocks") {
            const course = Math.floor(v / 5);
            const block = Math.floor((u + (course % 2) * 5) / 10);
            const mortar = v % 5 === 4 || (u + (course % 2) * 5) % 10 === 0;
            const tone = hash(block, course, seed) - 0.5;
            c = mortar ? look.wall[1] : pick(look.wall.slice(2, 5), 0.5 + tone * 0.6 - v * 0.008, x, y);
          } else if (look.walls === "brick") {
            const course = Math.floor(v / 3);
            const along = u + (course % 2) * 3;
            const tone = hash(Math.floor(along / 7), course, seed) - 0.5;
            // sooty under the eaves, and salt-bleached towards the ground
            c =
              v % 3 === 2 || along % 7 === 0
                ? look.wall[0]
                : v > 16 && hash(x, y, seed + 9) < 0.08
                  ? R.bone[1]
                  : pick(look.wall.slice(1, 4), 0.42 + tone * 0.7 + v * 0.008, x, y, 0);
          } else {
            // bare planks, weathered and gapped
            const plank = Math.floor(u / 5);
            const gap = u % 5 === 0;
            const tone = hash(plank, 0, seed) - 0.5;
            c = gap
              ? R.night[0]
              : pick(look.wall.slice(1, 4), 0.55 + tone * 0.5 + (P.noise(x * 0.4, y * 0.15, seed) - 0.5) * 0.4, x, y);
          }
          pen.pset(x, y, c);
        }
      // the corners: posts catching the light on the left, in shade on the right
      for (let y = wallTop; y < footing; y++) {
        pen.pset(x0, y, look.walls === "blocks" ? look.wall[4] : R.wood[2]);
        pen.pset(x1 - 1, y, look.walls === "blocks" ? look.wall[1] : R.wood[0]);
      }
      // the footing: rough stones
      for (let y = footing; y <= foot; y++)
        for (let x = x0; x < x1; x++) {
          const row = y - footing;
          const stone = Math.floor((x - x0 + row * 3) / 5);
          const edge = (x - x0 + row * 3) % 5 === 0 || y === foot;
          pen.pset(x, y, edge ? R.slate[0] : hash(stone, row, seed + 1) < 0.5 ? R.stone[2] : R.slate[2]);
        }

      // the roof: hipped, so it narrows to its ridge; rows of slates, lit from the top left
      for (let y = ridge; y <= eave; y++) {
        const t = (y - ridge) / (eave - ridge);
        const inset = Math.round((1 - t) * 7);
        const row = Math.floor((y - ridge) / 4);
        const line = (y - ridge) % 4;
        for (let x = X + inset; x < X + W - inset; x++) {
          // overlapping slates: each course's foot shades the next, a joint only nicks its lower half, and
          // neighbours share a tone, so it reads as slate and not as brick
          const u = x + (row % 2) * 4;
          const slate = Math.floor(u / 7);
          const joint = u % 7 === 0 && line >= 1;
          const gone = hash(slate, row, seed + 2) < look.missing;
          const tone =
            (hash(slate, row, seed + 3) - 0.5) * 0.22 + (P.fbm(x * 0.05, row * 0.35, 2, seed + 5) - 0.5) * 0.5;
          const side = x < X + inset + 2 ? 0.15 : x >= X + W - inset - 2 ? -0.2 : 0;
          const level = 1 + Math.max(0, Math.min(3, Math.floor((0.84 - t * 0.46 + tone + side) * 4)));
          let c = gone ? look.roof[0] : look.roof[line === 3 ? Math.max(0, level - 2) : joint ? level - 1 : level];
          const moss = P.fbm(x * 0.09, y * 0.12, 3, seed + 4);
          if (!gone && moss > 1 - look.moss * 0.55)
            c = line === 3 ? R.marsh[0] : moss > 1 - look.moss * 0.4 ? R.marsh[2] : R.marsh[1];
          pen.pset(x, y, c);
        }
      }
      for (let x = X + 7; x < X + W - 7; x++) {
        pen.pset(x, ridge, look.roof[4]);
        pen.pset(x, ridge + 1, look.roof[3]);
      }
      // the eaves: a dark fascia, and their shadow on the wall
      for (let x = X; x < X + W; x++) pen.pset(x, eave + 1, R.wood[0]);
      for (let x = x0; x < x1; x++) {
        pen.pset(x, eave + 2, R.night[1]);
        if ((x + eave) % 2 === 0) pen.shade(x, eave + 3, 0.4);
      }

      // on the roof: insulators on their bushings, with wires running off them
      if (look.top === "insulators")
        for (let k = 0; k < 3; k++) {
          const ix = X + Math.round(W * (0.3 + k * 0.2));
          for (let y = ridge - 9; y < ridge + 2; y++)
            pen.pset(ix, y, y < ridge - 6 ? R.stone[1] : (y - ridge) % 2 ? R.bone[2] : R.bone[4]);
          pen.pset(ix - 1, ridge - 6, R.bone[3]);
          pen.pset(ix + 1, ridge - 6, R.bone[1]);
        }
      // the station's aerial: a mast with three crossbars
      if (look.top === "aerial") {
        const ax = X + Math.round(W * 0.7);
        for (let y = Y - 18; y < ridge + 4; y++) pen.pset(ax, y, R.stone[1]);
        for (const [dy, w] of [
          [-16, 2],
          [-10, 4],
          [-4, 6],
        ])
          for (let x = ax - w; x <= ax + w; x++) pen.pset(x, Y + dy, R.stone[0]);
      }
      // the chimney, standing up through the roof
      if (look.top === "chimney")
        for (let y = Y; y < ridge + 10; y++)
          for (let x = chimney; x < chimney + 8; x++) {
            const course = Math.floor((y - Y) / 3);
            const mortar = (y - Y) % 3 === 2 || (x - chimney + (course % 2) * 2) % 4 === 0;
            const c =
              y < Y + 2
                ? R.stone[0]
                : x === chimney
                  ? R.stone[4]
                  : x === chimney + 7
                    ? R.stone[1]
                    : mortar
                      ? R.stone[1]
                      : R.stone[3];
            pen.pset(x, y, c);
          }
      if (look.top === "chimney") for (let x = chimney - 1; x < chimney + 9; x++) pen.pset(x, Y + 2, R.stone[2]);
      if (look.top === "stack") pumpStack(pen, X, Y, W, ridge, footing, seed);
      if (look.top === "belfry") {
        const cx = Math.floor(door + DOOR_W / 2);
        for (let y = ridge - 28; y <= ridge + 12; y++) {
          const roof = y < ridge - 17;
          const half = roof ? Math.floor(((y - ridge + 28) * 12) / 11) : 10;
          for (let dx = -half; dx <= half; dx++) {
            const arch = Math.abs(dx + 2) <= 4 && y >= ridge - 12 + Math.abs(dx + 2) && y <= ridge;
            const joint = (y - ridge) % 5 === 0 || (dx + 20 + 4 * Math.floor(y / 5)) % 10 === 0;
            const tone = roof ? R.slate[dx < 0 ? 3 : 1] : R.stone[dx < 4 ? (joint ? 2 : 4) : 2];
            pen.pset(cx + dx, y, arch ? R.night[1] : tone);
          }
        }
        pen.line(cx, ridge - 34, cx, ridge - 28, R.stone[3]);
        pen.line(cx - 2, ridge - 32, cx + 2, ridge - 32, R.stone[3]);
        pen.line(cx - 4, ridge - 3, cx, ridge - 3, R.wood[3]);
      }

      // the substation's hazard band: a yellow and black stripe along the wall
      if (spec.style === "substation")
        for (let y = footing - 4; y < footing - 1; y++)
          for (let x = x0 + 1; x < x1 - 1; x++) pen.pset(x, y, Math.floor((x + y) / 3) % 2 ? R.lantern[2] : R.night[0]);

      // windows
      for (const wx of windows) {
        const wy = wallTop + 8;
        for (let y = wy; y < wy + 11; y++)
          for (let x = wx; x < wx + WINDOW_W; x++) {
            if (look.top === "stack") {
              // round-headed iron windows, the pump room's lamps behind them
              const dx = Math.abs(x - wx - 5.5);
              const dy = y - wy;
              if (dy < 4 && dx > 5.6 - (3 - dy) * 0.9 - (dy === 0 ? 1 : 0)) continue;
              const rim = dx > 4.5 || dy === 10 || (dy < 4 && dx > 4.6 - (3 - dy) * 0.9 - (dy === 0 ? 6 : 0));
              const bar = dx < 1 || dy === 4 || dy === 7;
              pen.pset(x, y, rim ? R.stone[3] : bar ? R.wood[0] : R.lantern[dy < 6 ? 3 : 2]);
              continue;
            }
            if (look.top === "belfry") {
              const dx = Math.abs(x - wx - 5);
              const dy = y - wy;
              if (dx > 4 || dy < dx - 1) continue;
              const glass = dx === 4 || dx === 0 || dy === 5 || dy === 10 ? R.stone[1] : R.night[dx < 3 ? 3 : 2];
              pen.pset(x, y, glass);
              continue;
            }
            const frame = x === wx || x === wx + WINDOW_W - 1 || y === wy || y === wy + 10;
            const bar = x === wx + WINDOW_W / 2 || y === wy + 5;
            const glass = look.lit
              ? pick(R.lantern.slice(1, 4), 0.8 - (y - wy) * 0.05 - (x - wx) * 0.01, x, y)
              : pick(R.night.slice(0, 3), 0.55 - (y - wy) * 0.05, x, y);
            pen.pset(x, y, frame ? R.wood[0] : bar ? (look.lit ? R.lantern[0] : R.wood[0]) : glass);
          }
        for (let x = wx - 1; x <= wx + WINDOW_W; x++) {
          pen.pset(x, wy + 11, R.wood[3]);
          pen.pset(x, wy + 12, R.wood[1]);
        }
        // shutters, when there's wall for them
        if (spec.style === "home")
          for (const sx of [wx - 3, wx + WINDOW_W]) {
            if (sx < x0 + 1 || sx + 3 > x1 - 1) continue;
            for (let y = wy; y < wy + 11; y++)
              for (let x = sx; x < sx + 3; x++) pen.pset(x, y, x === sx + 1 && y % 3 !== 0 ? R.wood[1] : R.wood[2]);
          }
        // boarded up
        if (spec.style === "shut")
          for (const [ax, ay, bx, by] of [
            [wx - 1, wy + 1, wx + WINDOW_W, wy + 9],
            [wx - 1, wy + 9, wx + WINDOW_W, wy + 2],
          ]) {
            pen.line(ax, ay, bx, by, R.wood[2]);
            pen.line(ax, ay + 1, bx, by + 1, R.wood[0]);
          }
      }

      // the door, under a stone lintel, with a step
      const dy = footing - 17;
      for (let x = door - 1; x <= door + DOOR_W; x++) pen.pset(x, dy - 1, R.stone[3]);
      for (let y = dy; y < footing; y++)
        for (let x = door; x < door + DOOR_W; x++) {
          const frame = x === door || x === door + DOOR_W - 1 || y === dy;
          if (look.steel)
            pen.pset(
              x,
              y,
              frame ? R.stone[0] : (y - dy) % 6 === 0 ? R.stone[1] : x < door + 3 ? R.stone[3] : R.stone[2],
            );
          else
            pen.pset(x, y, frame ? R.wood[0] : (x - door) % 3 === 0 ? R.wood[1] : y < dy + 3 ? R.wood[3] : R.wood[2]);
        }
      // a bolt on the substation's door
      if (spec.style === "substation")
        for (const [bx, by] of [
          [4, 3],
          [5, 4],
          [4, 5],
          [5, 5],
          [6, 5],
          [5, 6],
          [4, 7],
        ])
          pen.pset(door + bx, dy + by, R.lantern[3]);
      pen.pset(door + DOOR_W - 3, dy + 9, spec.style === "shut" ? R.wood[0] : R.lantern[2]);
      if (spec.style === "shut") {
        pen.line(door, dy + 4, door + DOOR_W - 1, dy + 11, R.wood[3]);
        pen.line(door, dy + 5, door + DOOR_W - 1, dy + 12, R.wood[0]);
      }
      for (let x = door - 2; x < door + DOOR_W + 2; x++) {
        pen.pset(x, foot - 1, R.stone[3]);
        pen.pset(x, foot, R.stone[1]);
      }

      // the shop's sign, hanging off a bracket beside the door: a jar on a pale board
      if (spec.style === "shop") {
        const sx = door + DOOR_W + 3;
        const sy = wallTop + 4;
        for (let x = sx - 1; x < sx + 13; x++) pen.pset(x, sy, R.night[1]);
        for (const cx of [sx + 1, sx + 10]) for (let y = sy; y < sy + 3; y++) pen.pset(cx, y, R.night[1]);
        for (let y = sy + 3; y < sy + 13; y++)
          for (let x = sx - 1; x < sx + 13; x++) {
            const edge = x === sx - 1 || x === sx + 12 || y === sy + 3 || y === sy + 12;
            pen.pset(x, y, edge ? R.wood[0] : y < sy + 5 ? R.bone[3] : R.bone[2]);
          }
        // the jar: a neck and a round body
        for (const [jx, jy, c] of [
          [5, 5, R.wood[1]],
          [6, 5, R.wood[1]],
          [5, 6, R.water[3]],
          [6, 6, R.water[3]],
          [4, 7, R.water[3]],
          [5, 7, R.water[4]],
          [6, 7, R.water[3]],
          [7, 7, R.water[2]],
          [4, 8, R.water[3]],
          [5, 8, R.water[3]],
          [6, 8, R.water[2]],
          [7, 8, R.water[2]],
          [5, 9, R.water[2]],
          [6, 9, R.water[2]],
        ] as const)
          pen.pset(sx + jx, sy + jy, c);
      }
      // a drainpipe down the lab's corner
      if (spec.style === "lab")
        for (let y = eave + 1; y < foot; y++) {
          pen.pset(x1 - 4, y, R.stone[1]);
          pen.pset(x1 - 3, y, R.stone[0]);
        }

      // ivy up a corner
      if (ivy >= 0)
        for (let y = foot - 1; y > wallTop + 2 + Math.floor(r() * 8); y--) {
          const dx = Math.round(Math.sin(y * 0.7 + seed) * 1.5);
          const x = ivy + (ivy === x0 ? 1 : -1) * (1 + Math.abs(dx));
          pen.pset(x, y, R.marsh[1]);
          if (hash(x, y, seed + 5) < 0.45) pen.pset(x + (ivy === x0 ? 1 : -1), y, R.marsh[2]);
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
 * a step down across a row of cells, seen from above and in front. grass rolls over it in rounded turves,
 * lit along the lip, with bare earth in the gaps under them and a shadow on the ground below; its ends
 * curve down into the grass. you hop down it. a peat bank is cut straighter, heather on its lip and its
 * face banded in dark layers, marked by the spade.
 */
export function ledge(cx0: number, cx1: number, cy: number, seed: number, kind: "grass" | "peat" = "grass"): Thing {
  const Y = cy * TILE;
  const peat = kind === "peat";
  const lit = peat ? R.reed[2] : R.marsh[3];
  const lipColour = peat ? R.earth[3] : R.marsh[2];
  const hang = [R.slate[1], R.slate[2]];
  // where x falls in its turf, and how wide that turf is: from 7 to 11 px
  const turf = (x: number) => {
    let at = cx0 * TILE;
    for (let i = 0; ; i++) {
      const w = 7 + Math.floor(hash(i, cy, seed + 8) * 5);
      if (x < at + w) return { u: x - at, w };
      at += w;
    }
  };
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
        const lip = Y + 5 + Math.round((P.noise(x * 0.12, Y, seed) - 0.5) * (peat ? 2 : 4) + fade * fade * 8);
        // the plateau's lit edge, just behind the lip
        for (let y = lip - 4; y < lip - 1; y++) if ((x + y) % 2 === 0 || y === lip - 2) pen.pset(x, y, lit);
        if (lip >= foot - 1) continue;
        pen.pset(x, lip - 1, lit);
        pen.pset(x, lip, lipColour);
        for (let y = lip + 1; y < foot; y++) {
          const depth = (y - lip - 1) / Math.max(1, foot - lip - 2);
          if (peat) {
            // layers of peat, darker with depth, a paler seam between them; the spade's cuts down it
            const layer = y - lip + Math.round((P.noise(x * 0.08, Y, seed + 6) - 0.5) * 3);
            let c = depth < 0.3 ? R.earth[2] : depth < 0.65 ? R.earth[1] : R.earth[0];
            if (layer % 4 === 0 && depth > 0.15 && (x + y) % 2 === 0) c = depth < 0.65 ? R.earth[3] : R.earth[1];
            if ((x - x0) % 7 === 0 && depth > 0.1) c = darkerStep(c);
            pen.pset(x, y, c);
            continue;
          }
          // the turves: round lobes of uneven width, each lit on its left, hanging most of the way down
          const { u, w } = turf(x);
          const round = Math.sqrt(Math.max(0, 1 - ((u + 0.5) / w - 0.5) ** 2 * 4));
          const hem = 0.12 + round * 0.4;
          if (depth < hem) {
            const v = 0.98 - depth * 1.2 - (u / w) * 0.25;
            pen.pset(x, y, u === 0 && depth > 0.15 ? R.marsh[0] : pick(R.marsh.slice(0, 4), v, x, y, 0.1));
          } else pen.pset(x, y, depth < hem + 0.12 ? R.earth[0] : depth > 0.8 ? R.earth[1] : R.earth[2]);
        }
        pen.pset(x, foot, R.earth[0]);
        // heather hanging over the lip, in clumps
        if (!peat) {
          pen.pset(x, lip - 1, R.marsh[4]);
          pen.pset(x, lip, R.marsh[3]);
        }
        const clump = peat ? Math.floor(P.noise(x * 0.5, Y, seed + 4) * 4) - 1 : 0;
        for (let k = 1; k <= clump; k++) pen.pset(x, lip + k, k === clump ? hang[0] : hang[1]);
        // the shadow it casts on the ground below
        const fadeShadow = 1 - fade;
        pen.shade(x, foot + 1, 0.55 * fadeShadow);
        pen.shade(x, foot + 2, 0.45 * fadeShadow);
        if ((x + foot) % 2 === 0) pen.shade(x, foot + 3, 0.35 * fadeShadow);
        if ((x + foot) % 2 === 1 && fade === 0) pen.shade(x, foot + 4, 0.2);
      }
      // stones and roots showing in the face (in peat, only old roots)
      const r = P.rng(seed);
      for (let i = 0; i < Math.max(1, cx1 - cx0 + 1); i++) {
        const sx = Math.round(x0 + 8 + r() * (x1 - x0 - 16));
        if (!peat) {
          if (r() < 0.6) continue;
          pen.pset(sx, foot - 3, R.stone[3]);
          pen.pset(sx + 1, foot - 3, R.stone[2]);
          pen.pset(sx, foot - 2, R.stone[1]);
          pen.pset(sx + 1, foot - 2, R.stone[1]);
        } else for (let k = 0; k < 5; k++) pen.pset(sx + k, foot - 5 + (k >> 1), k === 0 ? R.wood[2] : R.wood[1]);
      }
    },
  };
}

/** a colour a step down its own ramp */
function darkerStep(c: Colour): Colour {
  for (const ramp of [R.earth, R.marsh, R.wood, R.stone]) {
    const i = ramp.indexOf(c);
    if (i > 0) return ramp[i - 1];
  }
  return c;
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

// a tussock of tall grass, curling out from its root: digits are the marsh ramp, dark to light
const TUSSOCK = [
  ".....4......",
  "..4..34..4..",
  "..34.33.43..",
  "4.33.32.32.4",
  "34.332332.43",
  "33.322322.32",
  ".33222322332",
  ".03212221230",
  "..021212120.",
  "...0111110..",
];
const SPRIG = ["..4..4..", "4.34.3.4", "33.3233.", ".032230."];

/**
 * a tussock of tall grass, dark at the root and pale at the tips: how tall and how pale goes with its
 * growth (0 to 1; 0 is a sprig at the patch's edge)
 */
export function tussock(cx: number, base: number, seed: number, growth: number): Thing {
  const r = P.rng(seed);
  const flip = r() < 0.5;
  const rows = growth ? TUSSOCK : SPRIG;
  // a short one loses rows from its middle, so it keeps its tips and its root; a tall one gains some
  const height = growth ? Math.round(7 + growth * 5 + (r() - 0.5) * 2) : rows.length;
  const dark = growth > 0 && growth < 0.42;
  // some has gone over, yellow at the tips
  const tip = r() < 0.12 ? R.reed[3] : dark ? R.marsh[3] : R.marsh[4];
  const paint = (pen: Pen) => {
    for (let i = 0; i < height; i++) {
      const row = rows[Math.round((i * (rows.length - 1)) / (height - 1))];
      [...row].forEach((ch, j) => {
        if (ch === ".") return;
        const x = cx - row.length / 2 + (flip ? row.length - 1 - j : j);
        const level = Number(ch);
        pen.pset(x, base - height + 1 + i, level === 4 ? tip : R.marsh[dark && level === 3 ? 2 : level]);
      });
    }
  };
  return {
    base,
    draw(canvas) {
      paint(canvas.pen(ALL_GROUND));
    },
  };
}
