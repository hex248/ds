// the town's things: the radio tower, and the poles that carry wires between them. the tower stands on
// its footprint; what rises above its top row is drawn over the actors. the wires run overhead, over
// everything.

import { type Colour, hash, type Pen, R, shadow } from "./kit.ts";
import { type Thing, TILE } from "./things.ts";

const ALL_GROUND = Number.NEGATIVE_INFINITY;
const ALL_OVER = Number.POSITIVE_INFINITY;
const POLE_HEIGHT = 40;
/** where a pole's two wires hang from: either end of its crossarm */
const ARM = 6;

/**
 * the radio tower: a steel lattice on a concrete pad, its two legs narrowing to the top, braced with
 * crossed struts between bars, a platform partway up and a dead beacon at the top
 */
export function radioTower(X: number, Y: number, W: number, H: number, height: number): Thing {
  const foot = Y + H - 3;
  const cx = X + W / 2;
  const top = foot - height;
  const half = (y: number) => 3 + ((y - top) / height) ** 1.4 * (W / 2 - 5);
  return {
    base: foot,
    draw(canvas) {
      const pen = canvas.pen(Y + TILE);
      const ground = canvas.pen(ALL_GROUND);
      shadow(ground, cx + 4, foot + 1, W / 2, 3, 0.5);
      // the pad
      for (let y = foot - 3; y <= foot + 1; y++)
        for (let x = X + 2; x < X + W - 2; x++)
          ground.pset(
            x,
            y,
            y === foot + 1 ? R.stone[1] : y === foot - 3 ? R.stone[4] : x < cx ? R.stone[3] : R.stone[2],
          );
      const strut = (x0: number, y0: number, x1: number, y1: number, c: Colour) => pen.line(x0, y0, x1, y1, c);
      // bars every so often, closer near the top; crossed struts between them
      const bars: number[] = [];
      for (let y = foot - 2; y > top + 4; y -= Math.max(7, Math.round(((y - top) / height) * 16))) bars.push(y);
      bars.push(top + 4);
      for (let i = 0; i + 1 < bars.length; i++) {
        const [a, b] = [bars[i], bars[i + 1]];
        strut(cx - half(a), a, cx + half(b), b, R.night[1]);
        strut(cx + half(a), a, cx - half(b), b, R.night[1]);
      }
      for (const y of bars) {
        strut(cx - half(y), y, cx + half(y), y, R.stone[3]);
        strut(cx - half(y), y + 1, cx + half(y), y + 1, R.night[0]);
      }
      // the legs, two pixels each: the left lit, the right in shade
      for (let y = top + 4; y <= foot - 2; y++) {
        const l = Math.round(cx - half(y));
        const r = Math.round(cx + half(y));
        pen.pset(l - 1, y, R.stone[4]);
        pen.pset(l, y, R.stone[2]);
        pen.pset(r, y, R.stone[2]);
        pen.pset(r + 1, y, R.night[0]);
      }
      // the platform, a third of the way up
      const deck = Math.round(foot - height * 0.36);
      for (let x = Math.round(cx - half(deck) - 4); x <= cx + half(deck) + 4; x++) {
        pen.pset(x, deck, R.stone[3]);
        pen.pset(x, deck + 1, R.stone[0]);
        if (x % 3 === 0) for (let y = deck - 4; y < deck; y++) pen.pset(x, y, R.stone[1]);
        pen.pset(x, deck - 4, R.stone[2]);
      }
      // the mast above the lattice, and the beacon, unlit
      for (let y = top - 10; y < top + 4; y++) pen.pset(Math.round(cx), y, R.stone[2]);
      for (const [dx, dy, c] of [
        [-1, -13, R.lantern[0]],
        [0, -13, R.lantern[1]],
        [1, -13, R.lantern[0]],
        [-1, -12, R.lantern[0]],
        [0, -12, R.lantern[0]],
        [1, -12, R.night[1]],
        [0, -14, R.stone[1]],
      ] as const)
        pen.pset(Math.round(cx) + dx, top + dy, c);
    },
  };
}

/** a wooden pole with a crossarm and two insulators; its wires hang from the arm's ends */
export function pole(cx: number, cy: number, seed: number): Thing {
  const x = cx * TILE + 7;
  const base = cy * TILE + 13;
  const top = base - POLE_HEIGHT;
  const tilt = hash(cx, cy, seed) < 0.3 ? 1 : 0;
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(cy * TILE);
      shadow(canvas.pen(ALL_GROUND), x + 2, base + 1, 4, 1.4);
      for (let y = top; y <= base; y++) {
        const dx = y < top + 14 ? tilt : 0;
        pen.pset(x + dx, y, R.wood[2]);
        pen.pset(x + 1 + dx, y, R.wood[0]);
      }
      for (let dx = -ARM - 1; dx <= ARM + 1; dx++) {
        pen.pset(x + tilt + dx, top + 4, R.wood[1]);
        pen.pset(x + tilt + dx, top + 5, R.wood[0]);
      }
      for (const side of [-ARM, ARM]) {
        pen.pset(x + tilt + side, top + 3, R.bone[3]);
        pen.pset(x + tilt + side, top + 2, R.bone[4]);
      }
      // a fuse box partway down, on some
      if (hash(cx, cy, seed + 1) < 0.4)
        for (let y = top + 16; y < top + 21; y++)
          for (let dx = -2; dx <= 0; dx++) pen.pset(x + dx, y, dx === -2 ? R.stone[3] : R.stone[1]);
    },
  };
}

/** the wires between two poles' cells: two sagging lines, overhead */
export function wires(a: [number, number], b: [number, number]): Thing {
  const end = ([cx, cy]: [number, number], side: number): [number, number] => [
    cx * TILE + 7 + side,
    cy * TILE + 13 - POLE_HEIGHT + 2,
  ];
  return {
    base: Number.POSITIVE_INFINITY,
    draw(canvas) {
      const pen: Pen = canvas.pen(ALL_OVER);
      for (const side of [-ARM, ARM]) {
        const [x0, y0] = end(a, side);
        const [x1, y1] = end(b, side);
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        const sag = Math.min(9, 3 + Math.hypot(x1 - x0, y1 - y0) / 16);
        for (let k = 0; k <= steps; k++) {
          const t = k / steps;
          pen.pset(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t + 4 * sag * t * (1 - t)), R.night[0]);
        }
      }
    },
  };
}
