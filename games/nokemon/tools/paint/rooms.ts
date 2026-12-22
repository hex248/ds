// interiors: a room is a back wall two tiles high, a floor, and a front edge with gaps for its doors.
// each room has its own wall (plaster, wallpaper, timber panelling, stone, brick, concrete or tile, with
// a dado below a rail where it fits) and floor (boards in several woods, flagstones, tiles, checkered
// linoleum, sheet linoleum, carpet or concrete). windows are set into the back wall, openings go through
// it to a room behind, and the light comes from the top left: the floor is shadowed under the back wall
// and in the corners. furniture stands in it (furniture.ts).

import { brighten, type Canvas, type Colour, darker, fbm, hash, lighter, noise, type Pen, pick, R } from "./kit.ts";
import { type Thing, TILE } from "./things.ts";

export const VOID = R.night[0];
const OL = R.outline[0];
const WALL_H = TILE * 2;

/** the colours a room may be tinted with, darkest first */
export const TINTS: Record<string, Colour[]> = {
  bone: R.bone,
  stone: R.stone.slice(1),
  slate: R.slate,
  wood: R.wood,
  earth: R.earth.slice(1),
  marsh: R.marsh,
  reed: R.reed,
  water: R.water.slice(1),
  fog: [R.stone[3], ...R.fog],
  night: R.night,
  green: [R.marsh[0], ...R.shirt, R.marsh[4]],
  blue: [OL, ...R.denim, R.water[4]],
  red: [R.abyss[0], R.shoe[0], R.shoe[1], R.lantern[1]],
  wine: [OL, R.abyss[0], R.shoe[0], R.shoe[1]],
  cream: [R.bone[2], R.bone[3], R.shoe[2], R.bone[4]],
  teal: R.water.slice(1),
  mustard: R.reed,
  plum: R.slate,
};
export const tint = (name: string | undefined, fallback: string) => {
  const t = TINTS[name ?? fallback];
  if (!t) throw new Error(`unknown tint "${name}"`);
  return t;
};

export const WALLS = ["plaster", "wallpaper", "panelling", "stone", "brick", "concrete", "tile"] as const;
export const FLOORS = ["boards", "flagstones", "tiles", "checker", "linoleum", "carpet", "concrete"] as const;
export const PAPERS = ["stripe", "sprig", "damask", "trellis"] as const;
export const DADOS = ["none", "panelling", "tile", "paint"] as const;
export const WOODS: Record<string, Colour[]> = {
  oak: [R.wood[0], R.wood[1], R.wood[2], R.wood[3], R.wood[4]],
  pine: [R.wood[1], R.earth[2], R.earth[3], R.earth[4], R.earth[5]],
  grey: [R.stone[0], R.stone[1], R.stone[2], R.stone[3], R.stone[4]],
  dark: [OL, R.wood[0], R.wood[1], R.wood[2], R.wood[3]],
};

type Wall = (typeof WALLS)[number];
type Floor = (typeof FLOORS)[number];
type Paper = (typeof PAPERS)[number];
type Dado = (typeof DADOS)[number];

export interface RoomSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  /** door columns on the bottom row, in tiles from the left */
  doors: number[];
  /** columns where an open doorway goes through the back wall, to the room behind */
  openings: number[];
  /** window columns in the back wall */
  windows: number[];
  wall: Wall;
  wallTint: Colour[];
  paper: Paper;
  dado: Dado;
  dadoTint: Colour[];
  floor: Floor;
  floorTint: Colour[];
  /** 0 to 1: water stains, rising damp, peeling */
  damp: number;
  /** the wood of the skirting, rails and frames */
  trim: Colour[];
  seed: number;
}

const pickOne = <T extends string>(v: string | undefined, all: readonly T[], fallback: T, what: string): T => {
  const out = (v ?? fallback) as T;
  if (!all.includes(out)) throw new Error(`a room's ${what} "${v}" isn't one of ${all.join(", ")}`);
  return out;
};

/** a room's spec from its shape's properties */
export function roomSpec(
  rect: { x: number; y: number; w: number; h: number },
  props: Record<string, string>,
  seed: number,
  columns: (s: string | undefined) => number[],
): RoomSpec {
  const wall = pickOne(props.wall, WALLS, "plaster", "wall");
  const floor = pickOne(props.floor, FLOORS, "boards", "floor");
  const wallDefault: Record<Wall, string> = {
    plaster: "bone",
    wallpaper: "blue",
    panelling: "wood",
    stone: "stone",
    brick: "earth",
    concrete: "stone",
    tile: "fog",
  };
  const floorDefault: Record<Floor, string> = {
    boards: "oak",
    flagstones: "stone",
    tiles: "bone",
    checker: "bone",
    linoleum: "green",
    carpet: "wine",
    concrete: "stone",
  };
  const floorTint =
    floor === "boards"
      ? (WOODS[props.floor_tint ?? "oak"] ??
        (() => {
          throw new Error(`a room's wood "${props.floor_tint}" isn't one of ${Object.keys(WOODS).join(", ")}`);
        })())
      : tint(props.floor_tint, floorDefault[floor]);
  return {
    ...rect,
    doors: columns(props.doors),
    openings: columns(props.openings),
    windows: columns(props.windows),
    wall,
    wallTint: tint(props.wall_tint, wallDefault[wall]),
    paper: pickOne(props.paper, PAPERS, "stripe", "paper"),
    dado: pickOne(props.dado, DADOS, "none", "dado"),
    dadoTint: props.dado_tint ? tint(props.dado_tint, "wood") : WOODS[props.trim ?? "oak"],
    floor,
    floorTint,
    damp: Number(props.damp ?? 0),
    trim: WOODS[props.trim ?? (wall === "concrete" || wall === "tile" ? "grey" : "oak")] ?? WOODS.oak,
    seed,
  };
}

// --- walls -------------------------------------------------------------------------------------------

/** the wall's surface at a point; v counts down from the wall's top, u across from the room's left */
function wallField(s: RoomSpec, x: number, y: number, u: number, v: number): Colour {
  const t = s.wallTint;
  const n = t.length;
  const seed = s.seed;
  switch (s.wall) {
    case "plaster": {
      const m = fbm(x * 0.09, y * 0.12, 3, seed) - 0.5;
      return pick(t.slice(Math.max(0, n - 4), n - 1), 0.62 + m * 0.5 - v * 0.008, x, y, 0.15);
    }
    case "wallpaper": {
      const base = t[n - 2];
      const dark = t[n - 3];
      const light = t[n - 1];
      const faded = fbm(x * 0.05, y * 0.05, 2, seed + 9) > 0.62;
      switch (s.paper) {
        case "stripe": {
          const k = (u + 64) % 8;
          if (k === 0) return dark;
          if (k === 3 || k === 4) return faded ? base : light;
          if (k === 6 && v % 3 === 0) return dark;
          return base;
        }
        case "sprig": {
          const gx = (u + 64) % 8;
          const gy = (v + (Math.floor((u + 64) / 8) % 2) * 4) % 8;
          if ((gx === 3 && gy >= 2 && gy <= 4) || (gy === 3 && (gx === 2 || gx === 4))) return gy === 2 ? light : dark;
          return faded && (x + y) % 2 ? light : base;
        }
        case "damask": {
          const cx = ((u + 64) % 10) - 5;
          const row = Math.floor(v / 12);
          const cy = (v % 12) - 6;
          const sx = row % 2 ? ((u + 69) % 10) - 5 : cx;
          const d = Math.abs(sx) * 1.3 + Math.abs(cy) * 0.7;
          if (d > 3.2 && d < 4.4) return dark;
          if (d < 1.4) return dark;
          return faded ? light : base;
        }
        default: {
          const a = (u + v + 64) % 8;
          const b = (u - v + 64) % 8;
          if (a === 0 || b === 0) return (u + v) % 8 === 0 && (u - v) % 8 === 0 ? light : dark;
          return base;
        }
      }
    }
    case "panelling": {
      // tongue and groove, boards 6 px wide
      const board = Math.floor((u + 64) / 6);
      const k = (u + 64) % 6;
      if (k === 0) return t[Math.max(0, n - 5)];
      if (k === 1) return t[n - 2];
      return hash(board, 0, seed) < 0.3 ? t[n - 3] : (t[n - 2 - (v > 20 ? 1 : 0)] ?? t[n - 3]);
    }
    case "stone": {
      const course = Math.floor(v / 6);
      const off = Math.floor(hash(course, 1, seed) * 10);
      const len = 7 + Math.floor(hash(course, Math.floor((u + off) / 9), seed) * 5);
      const block = Math.floor((u + off + 64) / len);
      const k = (u + off + 64) % len;
      if (v % 6 === 5 || k === 0) return t[0 + 1];
      const tone = hash(block, course, seed + 2);
      const c = tone < 0.3 ? t[n - 3] : tone < 0.8 ? t[n - 2] : t[n - 1];
      if (v % 6 === 0 || k === 1) return lighter(c, 0.1);
      return c;
    }
    case "brick": {
      const course = Math.floor(v / 4);
      const off = course % 2 ? 4 : 0;
      const k = (u + off + 64) % 8;
      if (v % 4 === 3 || k === 0) return R.stone[2];
      const tone = hash(Math.floor((u + off + 64) / 8), course, seed);
      return tone < 0.25 ? t[n - 4] : tone < 0.85 ? t[n - 3] : t[n - 2];
    }
    case "concrete": {
      // breeze blocks, 16 by 8, painted
      const course = Math.floor(v / 8);
      const off = course % 2 ? 8 : 0;
      const k = (u + off + 64) % 16;
      if (v % 8 === 7 || k === 0) return t[n - 4];
      const pores = hash(x, y, seed) < 0.06;
      return pores ? t[n - 3] : pick([t[n - 3], t[n - 2]], 0.6 + (fbm(x * 0.2, y * 0.2, 2, seed) - 0.5) * 0.6, x, y);
    }
    default: {
      // glazed tiles, 6 px, a shine on each
      const k = (u + 64) % 6;
      const j = v % 6;
      if (k === 0 || j === 5) return t[Math.max(0, n - 4)];
      if (k === 1 && j === 0) return t[n - 1];
      const cracked = hash(Math.floor((u + 64) / 6), Math.floor(v / 6), seed) < 0.06 && k === j;
      return cracked ? t[Math.max(0, n - 4)] : t[n - 2];
    }
  }
}

/** the lower part of the wall, below the dado rail */
function dadoField(s: RoomSpec, x: number, y: number, u: number, v: number): Colour {
  const t = s.dadoTint;
  const n = t.length;
  switch (s.dado) {
    case "panelling": {
      // framed panels 24 px wide
      const k = (u + 64) % 24;
      const j = v - 21;
      if (k === 0 || j === 0 || j === 5) return t[n - 4];
      if (k === 1 || j === 1) return t[n - 1];
      if (k === 2 || k === 23) return t[n - 3];
      return t[n - 2];
    }
    case "tile": {
      const k = (u + 64) % 4;
      if (k === 0 || (v - 21) % 4 === 3) return t[Math.max(0, n - 4)];
      return k === 1 ? t[n - 1] : t[n - 2];
    }
    case "paint":
      return pick([t[n - 3], t[n - 2]], 0.6 + (fbm(x * 0.15, y * 0.15, 2, s.seed + 4) - 0.5) * 0.5, x, y);
    default:
      return wallField(s, x, y, u, v);
  }
}

/** the back wall's colour at a point: its top, a cornice, the field, a dado and the skirting */
export function wallAt(s: RoomSpec, x: number, y: number): Colour {
  const u = x - s.x;
  const v = y - s.y;
  const tr = s.trim;
  // the wall's top, seen from above, a cornice under it in its shadow
  if (v === 0) return OL;
  if (v <= 3) return v === 1 ? tr[1] : tr[v === 2 ? 2 : 1];
  if (v === 4) return OL;
  const wood = s.wall !== "concrete" && s.wall !== "tile" && s.wall !== "stone" && s.wall !== "brick";
  if (wood && v === 5) return tr[3];
  if (wood && v === 6) return tr[2];
  // the skirting
  if (v >= 28) return v === 28 ? tr[3] : v === 31 ? OL : tr[2 - (v === 30 ? 1 : 0)];
  if (s.dado !== "none" && v >= 19) {
    if (v === 19) return tr[3];
    if (v === 20) return tr[1];
    return dadoField(s, x, y, u, v);
  }
  let c = wallField(s, x, y, u, v);
  // under the cornice, and into the corners, the wall's in shadow
  if (v <= 6 + (wood ? 1 : 0) || (v === 7 + (wood ? 1 : 0) && (x + y) % 2 === 0)) c = darker(c, 0.3);
  return c;
}

// --- floors ------------------------------------------------------------------------------------------

/** the floor's colour at a point; u, v from the floor's top left */
function floorAt(s: RoomSpec, x: number, y: number, u: number, v: number): Colour {
  const t = s.floorTint;
  const n = t.length;
  const seed = s.seed;
  switch (s.floor) {
    case "boards": {
      // boards 5 px wide running across, each its own length and tone; the seam a step darker
      const row = Math.floor(v / 5);
      const offset = Math.floor(hash(row, 0, seed) * 40);
      const length = 24 + Math.floor(hash(row, 1, seed) * 3) * 8;
      const board = Math.floor((u + offset) / length);
      const start = board * length - offset;
      if (v % 5 === 4 || u === start) return t[1];
      const tone = hash(board, row, seed + 2);
      const base = tone < 0.08 ? t[3] : t[2];
      // a faint grain, worn paler where people walk, the odd nail
      if (v % 5 === 1 && hash(x >> 3, row * 7 + board, seed + 5) < 0.12 && (x & 3) !== 0)
        return tone < 0.12 ? t[2] : t[1];
      if (v % 5 === 2 && (u === start + 2 || u === start + length - 3)) return t[1];
      return base;
    }
    case "flagstones": {
      // slabs on a jittered grid, mortar between, worn smooth
      const size = 14;
      let best = 1e9;
      let second = 1e9;
      let id = 0;
      const gx = Math.floor(u / size);
      const gy = Math.floor(v / (size - 3));
      for (let j = gy - 1; j <= gy + 1; j++)
        for (let i = gx - 1; i <= gx + 1; i++) {
          const px = i * size + hash(i, j, seed) * size * 0.8;
          const py = j * (size - 3) + hash(i, j, seed + 1) * (size - 3) * 0.8;
          const d = Math.abs(u - px) + Math.abs(v - py) * 1.2;
          if (d < best) {
            second = best;
            best = d;
            id = i * 131 + j;
          } else if (d < second) second = d;
        }
      if (second - best < 1.2) return t[n - 5] ?? t[0];
      const tone = hash(id, 3, seed);
      const c = tone < 0.35 ? t[n - 4] : t[n - 3];
      // each slab's top left edge catches the light
      if (second - best < 2.2) return hash(id, 4, seed) < 0.5 ? brighten(c) : c;
      return hash(x, y, seed + 4) < 0.02 ? t[n - 4] : c;
    }
    case "tiles": {
      const k = u % 8;
      const j = v % 8;
      if (k === 7 || j === 7) return t[Math.max(0, n - 4)];
      const tone = hash(Math.floor(u / 8), Math.floor(v / 8), seed);
      if (k === 0 && j === 0) return t[n - 1];
      return tone < 0.2 ? t[n - 3] : t[n - 2];
    }
    case "checker": {
      const a = (Math.floor(u / 8) + Math.floor(v / 8)) % 2;
      const worn = fbm(x * 0.06, y * 0.06, 2, seed) > 0.64 && (x + y) % 2 === 0;
      const light = worn ? t[n - 4] : t[n - 3];
      const dark = R.stone[2];
      if (u % 8 === 7 || v % 8 === 7) return a ? R.stone[1] : t[n - 3];
      return a ? (worn ? R.stone[3] : dark) : light;
    }
    case "linoleum": {
      // sheet lino, faintly marbled, its seams 32 px apart
      if (u % 32 === 31) return t[Math.max(0, n - 4)];
      const m = fbm(x * 0.08, y * 0.25, 3, seed);
      return pick([t[n - 3], t[n - 2]], 0.55 + (m - 0.5) * 1.1, x, y, 0.1);
    }
    case "carpet": {
      // fitted carpet with a small repeating figure, the pile faintly flecked
      const gx = u % 12;
      const gy = v % 12;
      const fig = Math.abs(gx - 6) + Math.abs(gy - 6) === 3 || (gx === 6 && gy === 6);
      if (fig) return t[n - 1];
      if (hash(x, y, seed) < 0.02) return t[n - 3];
      return t[n - 2];
    }
    default: {
      // poured concrete in bays 48 px square, no two the same grey: a patch here and there, cracks, oil
      const bay = hash(Math.floor(u / 48), Math.floor(v / 48), seed);
      const j = u % 48;
      const k = v % 48;
      if (j === 47 || k === 47) return t[n - 4];
      if (j === 0 || k === 0) return t[n - 2];
      // a patch of newer concrete, squared off by whoever dug it up
      const px = 10 + Math.floor(bay * 16);
      const py = 8 + Math.floor(((bay * 7) % 1) * 18);
      if (bay > 0.86 && j >= px && j <= px + 15 && k >= py && k <= py + 11)
        return j === px || k === py || j === px + 15 || k === py + 11
          ? t[n - 4]
          : hash(x, y, seed + 4) < 0.1
            ? t[n - 3]
            : t[n - 2];
      // a crack wandering across the bay
      const crack = 24 + (noise(j * 0.12, bay * 99, seed + 6) - 0.5) * 40;
      if (bay < 0.3 && Math.abs(k - crack) < 0.7) return t[n - 5] ?? t[n - 4];
      if (bay < 0.3 && Math.abs(k - crack - 1) < 0.6) return t[n - 2];
      const m = fbm(x * 0.03, y * 0.03, 3, seed);
      const oil = fbm(x * 0.055, y * 0.07, 2, seed + 8);
      if (oil < 0.24) return oil < 0.21 && noise(x * 0.25, y * 0.5, seed) > 0.72 ? t[n - 3] : t[n - 4];
      if (hash(x, y, seed + 1) < 0.01) return t[n - 4];
      return pick([t[n - 4], t[n - 3], t[n - 3], t[n - 2]], 0.42 + (m - 0.5) * 1.1 + (bay - 0.5) * 0.3, x, y, 0.2);
    }
  }
}

// --- windows -----------------------------------------------------------------------------------------

export type View = "fog" | "glow" | "dark";

/**
 * a window in a wall, its glass from x0 to x1 and y0 to y1: a frame and glazing bars, fog outside (or
 * the glow of a room beyond), a sill, and curtains in a tint if it has them
 */
export function windowPane(
  pen: Pen,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  view: View,
  frame: Colour[],
  seed: number,
  curtains?: Colour[],
) {
  const mid = Math.floor((x0 + x1) / 2);
  const bar = Math.floor((y0 + y1) / 2);
  for (let y = y0 - 2; y <= y1 + 2; y++)
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      const outer = x === x0 - 2 || x === x1 + 2 || y === y0 - 2 || y === y1 + 2;
      const frameIn = x === x0 - 1 || x === x1 + 1 || y === y0 - 1 || y === y1 + 1;
      let c: Colour;
      if (outer) c = OL;
      else if (frameIn) c = y === y0 - 1 || x === x0 - 1 ? frame[3] : frame[2];
      else if (x === mid || y === bar) c = x === mid && y !== bar ? frame[2] : frame[3];
      else {
        const k = (y - y0) / Math.max(1, y1 - y0);
        if (view === "fog") {
          // fog, paler at the top; the dark line of the marsh far off; a streak of condensation
          const horizon = y1 - 3 - Math.round(noise(x * 0.3, 0, seed) * 2);
          if (y >= horizon) c = y === horizon ? R.water[2] : R.marsh[1];
          else c = pick(R.fog, 0.95 - k * 0.7, x, y, 0.3);
          if ((x - y + 64) % 7 === 0 && y < bar) c = R.fog[2];
        } else if (view === "glow") {
          // a dark room beyond, the transmitter's valves glowing in it
          c = pick(
            [R.night[0], R.night[1], R.night[2]],
            0.25 + (1 - Math.abs(x - mid) / ((x1 - x0) / 2 + 1)) * 0.3,
            x,
            y,
          );
          if (y > bar && hash(x >> 1, y >> 1, seed) < 0.1) c = R.lantern[(x + y) % 2 ? 0 : 1];
          if ((x - y + 64) % 9 === 0 && y < bar) c = R.night[3];
        } else c = (x - y + 64) % 8 === 0 ? R.night[2] : R.night[1];
      }
      pen.pset(x, y, c);
    }
  // the sill
  for (let x = x0 - 3; x <= x1 + 3; x++) {
    pen.pset(x, y1 + 3, frame[3]);
    pen.pset(x, y1 + 4, frame[1]);
    pen.pset(x, y1 + 5, OL);
    if ((x + y1) % 2 === 0) pen.shade(x, y1 + 6, 0.3);
  }
  if (!curtains) return;
  // curtains gathered at the sides, a pelmet over them
  for (const [a, b] of [
    [x0 - 3, x0 + 1],
    [x1 - 1, x1 + 3],
  ])
    for (let y = y0 - 1; y <= y1 + 4; y++)
      for (let x = a; x <= b; x++) {
        const fold = (x - a + (y > y1 ? 1 : 0)) % 2;
        const edge = x === a || x === b;
        pen.pset(x, y, edge ? curtains[0] : fold ? curtains[curtains.length - 2] : curtains[curtains.length - 3]);
      }
  for (let x = x0 - 4; x <= x1 + 4; x++)
    for (let y = y0 - 4; y <= y0 - 2; y++) pen.pset(x, y, y === y0 - 2 ? OL : y === y0 - 4 ? frame[3] : frame[2]);
}

// --- the room ------------------------------------------------------------------------------------------

export function room(spec: RoomSpec): Thing {
  const { x: X, y: Y, w: W, h: H } = spec;
  const front = Y + H - TILE;
  const floorTop = Y + WALL_H;
  const inCol = (cols: number[], x: number) => cols.some((d) => x >= X + d * TILE && x < X + (d + 1) * TILE);
  return {
    base: Y,
    draw(canvas: Canvas) {
      const pen = canvas.pen(Number.NEGATIVE_INFINITY);
      const floor = (x: number, y: number) => floorAt(spec, x, y, x - X, y - floorTop);
      // the floor runs on under the front wall's top and out of the doors
      for (let y = floorTop; y < Y + H; y++)
        for (let x = X; x < X + W; x++) {
          const k = y - front;
          const door = inCol(spec.doors, x);
          if (k >= 6 && !door)
            pen.pset(x, y, k === 6 ? OL : k <= 9 ? spec.trim[k === 7 ? 3 : 2] : k === 10 ? OL : VOID);
          else pen.pset(x, y, floor(x, y));
        }
      // the back wall, with doorways through it
      for (let y = Y; y < floorTop; y++)
        for (let x = X; x < X + W; x++) {
          const v = y - Y;
          const open = inCol(spec.openings, x);
          if (open) {
            const k = (x - X) % TILE;
            if (v <= 4 || k < 2 || k > 13) {
              const c = v <= 4 ? wallAt(spec, x, y) : k === 0 || k === 15 ? OL : spec.trim[k === 1 ? 3 : 1];
              pen.pset(x, y, c);
            } else pen.pset(x, y, darker(floor(x, y), v < 12 ? 0.6 : v < 20 ? 0.45 : 0.3));
          } else pen.pset(x, y, wallAt(spec, x, y));
        }
      // damp: stains running down from the cornice and rising from the skirting, peeling in places
      if (spec.damp > 0)
        for (let y = Y + 5; y < Y + 28; y++)
          for (let x = X; x < X + W; x++) {
            if (inCol(spec.openings, x)) continue;
            const v = y - Y;
            const run = fbm(x * 0.15, 0, 2, spec.seed + 11) - (v - 5) * 0.02;
            const rise = fbm(x * 0.08, y * 0.2, 2, spec.seed + 12) - (27 - v) * 0.035;
            if (run > 1 - spec.damp * 0.45 || rise > 0.85 - spec.damp * 0.3) pen.shade(x, y, 0.2);
            if (hash(x >> 2, y >> 2, spec.seed + 13) < spec.damp * 0.03 && v > 8 && v < 18)
              pen.pset(x, y, (x + y) % 3 ? R.bone[2] : R.bone[1]);
          }
      for (const c of spec.windows) {
        const x0 = X + c * TILE + 3;
        windowPane(pen, x0, x0 + 9, Y + 9, Y + 22, "fog", spec.trim, spec.seed + c);
      }
      // light from the windows falls on the floor in front of them
      for (const c of spec.windows) {
        const cx = X + c * TILE + 8;
        for (let y = floorTop + 3; y < floorTop + 30 && y < front; y++) {
          const k = y - floorTop;
          const half = 6 + k * 0.25;
          for (let x = Math.floor(cx - half + k * 0.3); x <= cx + half + k * 0.3; x++) {
            const edge = Math.abs(x - (cx + k * 0.3)) > half - 2 || k > 22;
            if ((x + y) % 2 || (edge && (x + y) % 4)) continue;
            pen.pset(x, y, brighten(canvas.get(x, y)));
          }
        }
      }
      // shadow under the back wall and down the sides, deepest in the corners
      for (let y = floorTop; y < front + 6; y++)
        for (let x = X; x < X + W; x++) {
          const d = y - floorTop;
          const side = Math.min(x - X, X + W - 1 - x);
          let k = 0;
          if (d === 0) k = 0.5;
          else if (d === 1) k = 0.4;
          else if (d === 2 && (x + y) % 2 === 0) k = 0.3;
          else if (d === 3 && (x + y) % 4 === 0) k = 0.25;
          if (side === 0) k = Math.max(k, 0.45);
          else if (side === 1) k = Math.max(k, 0.3);
          else if (side === 2 && (x + y) % 2 === 0) k = Math.max(k, 0.25);
          if (d < 6 && side < 4 && (x + y) % 2 === 0) k = Math.max(k, 0.45);
          if (k && !inCol(spec.openings, x)) pen.shade(x, y, k);
        }
      // the front wall's shadow on the floor behind it
      for (let x = X; x < X + W; x++)
        if (!inCol(spec.doors, x)) {
          pen.shade(x, front + 5, 0.3);
          if ((x + front) % 2) pen.shade(x, front + 4, 0.2);
        }
      // the side walls' tops, outside the room
      for (let y = Y; y < front + 11; y++) {
        const end = y === front + 10;
        for (const [x, c] of [
          [X - 1, OL],
          [X - 2, spec.trim[2]],
          [X - 3, spec.trim[2]],
          [X - 4, spec.trim[1]],
          [X - 5, OL],
          [X + W, OL],
          [X + W + 1, spec.trim[2]],
          [X + W + 2, spec.trim[1]],
          [X + W + 3, spec.trim[1]],
          [X + W + 4, OL],
        ] as [number, Colour][])
          pen.pset(x, y, end || y === Y ? OL : c);
      }
      // the doorways out: a threshold, and the jambs either side
      for (const d of spec.doors) {
        const x0 = X + d * TILE;
        for (let y = front + 6; y < Y + H; y++) {
          pen.pset(x0, y, OL);
          pen.pset(x0 + 15, y, OL);
          pen.shade(x0 + 1, y, 0.45);
          pen.shade(x0 + 14, y, 0.3);
        }
        for (let x = x0 + 1; x < x0 + 15; x++) {
          pen.pset(x, Y + H - 2, spec.trim[3]);
          pen.pset(x, Y + H - 1, spec.trim[1]);
        }
      }
    },
  };
}
