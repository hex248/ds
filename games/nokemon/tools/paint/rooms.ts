// interiors: a room is a back wall two tiles high, a floor of boards, and a front edge with gaps for
// its doors; furniture stands in it. the floorboards are laid one by one, each its own length and tone.

import { type Canvas, type Colour, hash, lump, P, type Pen, pick, R, shadow } from "./kit.ts";
import { type Thing, TILE } from "./things.ts";

export const VOID = R.night[0];

/** a floorboard's colour at a point: rows of boards 4 px wide, of different lengths and tones */
function plank(x: number, y: number, seed: number) {
  const row = Math.floor(y / 4);
  const offset = Math.floor(hash(row, 0, seed) * 24);
  // boards are 16 to 32 px long, from a per-row stride
  const length = 16 + Math.floor(hash(row, 1, seed) * 3) * 8;
  const board = Math.floor((x + offset) / length);
  const start = board * length - offset;
  if (y % 4 === 3 || x === start) return R.wood[1];
  // a knot now and then
  if (hash(board, row, seed + 3) < 0.15 && x === start + 5 + Math.floor(hash(board, row, seed + 4) * (length - 10)))
    return R.wood[1];
  // each board one tone, a few pale ones, with a sparse darker grain
  const tone = hash(board, row, seed + 2);
  const base = tone < 0.08 ? R.wood[4] : tone < 0.55 ? R.wood[3] : R.wood[2];
  if (y % 4 === 1 && hash(x >> 2, row, seed + 5) < 0.18) return R.wood[2] === base ? R.wood[1] : R.wood[2];
  return base;
}

/** limewashed plaster, darker towards the floor; y counts from the wall's top */
const plaster = (x: number, y: number, top: number, seed: number) =>
  pick(R.bone.slice(0, 3), 0.55 + (P.fbm(x * 0.12, y * 0.12, 3, seed) - 0.5) * 0.4 - (y - top) * 0.006, x, y);

export interface RoomSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  /** door columns on the bottom row, in tiles from the left */
  doors: number[];
  seed: number;
}

export function room(spec: RoomSpec): Thing {
  const { x: X, y: Y, w: W, h: H, seed } = spec;
  return {
    base: Y,
    draw(canvas) {
      const pen = canvas.pen(Number.NEGATIVE_INFINITY);
      const front = Y + H - TILE;
      for (let y = Y; y < Y + H; y++)
        for (let x = X; x < X + W; x++) {
          const door = spec.doors.some((d) => x >= X + d * TILE && x < X + (d + 1) * TILE);
          let c: Colour;
          if (y < Y + TILE * 2) {
            const skirting = y - Y - TILE;
            c = skirting >= 13 ? (skirting === 13 ? R.wood[3] : R.wood[1]) : plaster(x, y, Y, seed);
          } else if (y >= front && !door) {
            const k = y - front;
            c = k < 5 ? plank(x, y, seed) : k === 5 ? R.wood[0] : k < 9 ? R.bone[1] : VOID;
          } else c = plank(x, y, seed);
          pen.pset(x, y, c);
        }
      // the floor's shadowed edges under the walls
      for (let x = X; x < X + W; x++) pen.shade(x, Y + TILE * 2, 0.35);
      for (let y = Y + TILE * 2; y < front + 5; y++) {
        pen.shade(X, y, 0.4);
        pen.shade(X + W - 1, y, 0.4);
      }
    },
  };
}

function box(pen: Pen, x0: number, y0: number, x1: number, y1: number, ramp: Colour[]) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      pen.pset(x, y, edge ? ramp[0] : y === y0 + 1 ? ramp[ramp.length - 1] : ramp[Math.min(ramp.length - 2, 2)]);
    }
}

export const FURNITURE = [
  "bed",
  "table",
  "chair",
  "shelf",
  "hearth",
  "rug",
  "plant",
  "mat",
  "window",
  "clock",
  "switch",
] as const;
export type Furniture = (typeof FURNITURE)[number];

/** how furniture behaves underfoot: rugs and mats are walked on, a table is a counter */
export const furnitureBehaviour = (item: Furniture) =>
  item === "rug" || item === "mat" ? "walk" : item === "table" ? "counter" : "solid";

/** a piece of furniture filling its rectangle (world pixels, on the grid) */
export function furniture(item: Furniture, X: number, Y: number, W: number, H: number, seed: number): Thing {
  const flat = item === "rug" || item === "mat";
  return {
    base: flat ? Y : Y + H - 1,
    draw(canvas) {
      const pen = canvas.pen(Number.NEGATIVE_INFINITY);
      const r = P.rng(seed);
      switch (item) {
        case "rug":
          for (let y = Y + 3; y < Y + H - 3; y++)
            for (let x = X + 3; x < X + W - 3; x++) {
              const u = x - X;
              const v = y - Y;
              const edge = u < 5 || u > W - 6 || v < 5 || v > H - 6;
              const diamond = (Math.abs((u % 12) - 6) + Math.abs((v % 12) - 6)) % 6 === 0;
              // worn thin in the middle
              const worn = hash(x, y, seed) < 0.08 && !edge;
              pen.pset(
                x,
                y,
                edge ? R.shoe[0] : worn ? R.abyss[0] : diamond ? R.bone[2] : v % 4 === 0 ? R.shoe[0] : R.abyss[0],
              );
            }
          break;
        case "mat":
          for (let y = Y + 3; y < Y + 14; y++)
            for (let x = X + 2; x < X + 14; x++) pen.pset(x, y, (x + y) % 2 ? R.shoe[0] : R.earth[2]);
          break;
        case "bed":
          for (let x = X + 1; x < X + W - 1; x++) for (const y of [Y + H - 2, Y + H - 1]) pen.shade(x, y, 0.45);
          box(pen, X + 1, Y + 1, X + W - 2, Y + H - 3, R.wood);
          for (let y = Y + 3; y < Y + 9; y++)
            for (let x = X + 3; x < X + W - 3; x++) pen.pset(x, y, y === Y + 3 ? R.bone[4] : R.bone[3]);
          for (let y = Y + 10; y < Y + H - 4; y++)
            for (let x = X + 2; x < X + W - 2; x++)
              pen.pset(x, y, y === Y + 10 ? R.shirt[2] : (x + y) % 6 === 0 ? R.shirt[0] : R.shirt[1]);
          break;
        case "table":
          for (let x = X + 1; x < X + W - 1; x++) pen.shade(x, Y + 15, 0.4);
          box(pen, X + 1, Y + 2, X + W - 2, Y + 10, R.wood);
          for (const x of [X + 2, X + W - 3]) for (let y = Y + 11; y < Y + 15; y++) pen.pset(x, y, R.wood[0]);
          // the radio: a box with a dial and a grille
          box(pen, X + 6, Y, X + 15, Y + 7, R.earth);
          for (let y = Y + 2; y < Y + 6; y++)
            for (let x = X + 7; x < X + 11; x++) if ((x + y) % 2) pen.pset(x, y, R.earth[0]);
          pen.pset(X + 13, Y + 3, R.lantern[2]);
          pen.pset(X + 13, Y + 4, R.bone[4]);
          break;
        case "chair":
          for (let x = X + 4; x < X + 12; x++) pen.shade(x, Y + 14, 0.4);
          box(pen, X + 4, Y + 2, X + 11, Y + 6, R.wood);
          box(pen, X + 4, Y + 7, X + 11, Y + 11, R.wood);
          for (const x of [X + 4, X + 11]) for (let y = Y + 12; y < Y + 14; y++) pen.pset(x, y, R.wood[0]);
          break;
        case "shelf": {
          box(pen, X + 1, Y + 2, X + W - 2, Y + H - 2, R.wood);
          const spines = [R.shoe[0], R.shirt[0], R.denim[0], R.earth[2], R.bone[1]];
          for (let shelf = Y + 4; shelf + 8 < Y + H; shelf += 8) {
            let x = X + 3;
            while (x < X + W - 3) {
              const w = 1 + Math.floor(r() * 2);
              const h = 5 + Math.floor(r() * 2);
              const c = spines[Math.floor(r() * spines.length)];
              for (let y = shelf + 7 - h; y < shelf + 7; y++)
                for (let i = 0; i < w && x + i < X + W - 3; i++) pen.pset(x + i, y, c);
              x += w + (r() < 0.3 ? 1 : 0);
            }
            for (let x2 = X + 2; x2 < X + W - 2; x2++) pen.pset(x2, shelf + 7, R.wood[0]);
          }
          break;
        }
        case "hearth":
          for (let y = Y + 2; y < Y + H; y++)
            for (let x = X + 2; x < X + W - 2; x++) {
              const row = Math.floor((y - Y) / 4);
              const stone = Math.floor((x - X) / 6 + (row % 2) * 0.5);
              const c = hash(stone, row, seed) < 0.5 ? R.stone[2] : R.stone[3];
              pen.pset(x, y, (y - Y) % 4 === 3 ? R.stone[1] : c);
            }
          for (let y = Y + 2; y < Y + 5; y++) for (let x = X; x < X + W; x++) pen.pset(x, y, R.stone[1]);
          for (let y = Y + 14; y < Y + H - 2; y++) for (let x = X + 8; x < X + W - 8; x++) pen.pset(x, y, R.night[0]);
          lump(pen, X + W / 2, Y + H - 7, 6, 4, R.lantern.slice(0, 5), seed, 0.4);
          for (let x = X + 9; x < X + W - 9; x++) pen.pset(x, Y + H - 3, R.wood[1]);
          break;
        case "plant":
          shadow(pen, X + 8, Y + 14.5, 4, 1.2);
          box(pen, X + 5, Y + 9, X + 10, Y + 14, R.earth);
          lump(pen, X + 8, Y + 6, 5, 4.5, R.marsh.slice(0, 5), seed, 0.4);
          break;
        case "window":
          for (let y = Y + 2; y <= Y + 10; y++)
            for (let x = X + 2; x <= X + 13; x++) {
              const frame = x === X + 2 || x === X + 13 || y === Y + 2 || y === Y + 10 || x === X + 7 || x === X + 8;
              pen.pset(x, y, frame ? R.wood[0] : pick(R.fog, 0.8 - (y - Y) * 0.06, x, y));
            }
          for (let x = X + 1; x <= X + 14; x++) pen.pset(x, Y + 11, R.wood[3]);
          break;
        case "clock":
          for (let y = Y; y < Y + 16; y++)
            for (let x = X; x < X + 16; x++) {
              const d = Math.hypot(x - X - 7.5, y - Y - 6.5);
              if (d >= 4.5) continue;
              // the hands: both at the twelve, stopped
              pen.pset(x, y, d > 3.6 ? R.wood[0] : x === X + 7 && y >= Y + 3 && y <= Y + 6 ? R.outline[0] : R.bone[4]);
            }
          break;
        case "switch":
          // a fuse box: a grey steel case lit from the left, its lever down, a warning stripe across the top
          for (let y = Y + 1; y <= Y + 13; y++)
            for (let x = X + 3; x <= X + 12; x++) {
              const edge = x === X + 3 || x === X + 12 || y === Y + 1 || y === Y + 13;
              const stripe = y === Y + 3 && (x + y) % 3 !== 0;
              pen.pset(x, y, edge ? R.outline[0] : stripe ? R.lantern[2] : R.stone[x < X + 6 ? 4 : x < X + 10 ? 3 : 2]);
            }
          for (let y = Y + 6; y <= Y + 11; y++) pen.pset(X + 8, y, y < Y + 8 ? R.stone[1] : R.bone[3]);
          pen.pset(X + 7, Y + 11, R.bone[4]);
          pen.pset(X + 9, Y + 11, R.bone[2]);
          break;
      }
    },
  };
}
