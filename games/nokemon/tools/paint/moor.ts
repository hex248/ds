// the moor's things, for route 2: laid hedges and their field gates, gorse, yews, the standing stone,
// stacks of drying turves, the mended bridge, the drowned planks of the bog's old way, and the heather
// and cotton grass that grow in clumps. each stands on its footprint; what rises above its footprint's
// top row is drawn over the actors.

import { brighten, type Canvas, type Colour, fbm, hash, lump, noise, P, type Pen, pick, R, shadow } from "./kit.ts";
import { type Thing, TILE } from "./things.ts";

const ALL_GROUND = Number.NEGATIVE_INFINITY;
const ALL_OVER = Number.POSITIVE_INFINITY;
const rowTop = (y: number) => Math.floor(y / TILE) * TILE;

export function fossil(cx: number, cy: number): Thing {
  const x = cx * TILE + 8;
  const y = cy * TILE + 8;
  return {
    base: y,
    draw(canvas) {
      const p = canvas.pen(ALL_GROUND);
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -6; dx <= 6; dx++) {
          const d = Math.hypot(dx / 6, dy / 4);
          if (d <= 1) p.pset(x + dx, y + dy, R.stone[d > 0.8 || dy > 2 ? 2 : 3]);
        }
      const spiral = [
        [-4, 0],
        [-3, -2],
        [-1, -3],
        [2, -2],
        [3, 0],
        [2, 2],
        [-1, 2],
        [-2, 1],
        [-1, 0],
        [0, 0],
      ];
      for (let i = 1; i < spiral.length; i++) {
        const [ax, ay] = spiral[i - 1];
        const [bx, by] = spiral[i];
        p.line(x + ax, y + ay, x + bx, y + by, R.earth[2]);
      }
    },
  };
}

export function fishingRod(cx: number, cy: number): Thing {
  const x = cx * TILE + 13;
  const y = cy * TILE + 12;
  return {
    base: y,
    draw(canvas) {
      const p = canvas.pen(ALL_GROUND);
      p.line(x, y, x + 13, y - 11, R.wood[1]);
      p.line(x + 3, y - 3, x + 13, y - 12, R.wood[4]);
      p.line(x + 13, y - 11, x + 16, y + 1, R.fog[1]);
      p.pset(x + 16, y + 2, R.lantern[2]);
      p.pset(x + 17, y + 2, R.bone[3]);
    },
  };
}

// --- hedges --------------------------------------------------------------------------------------------

const HEDGE_TOP = [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3]];
const HEDGE_FACE = [R.night[0], R.night[1], R.marsh[0], R.marsh[1], R.marsh[2]];

/**
 * one cell of a laid hedge (hawthorn and hazel), joined to the neighbours it has: a leafy top seen from
 * above, standing half a cell over the row behind it, and where nothing continues below it a darker
 * front face with the laid stems showing at its foot and a shadow on the ground
 */
export function hedgeCell(cx: number, cy: number, n: boolean, e: boolean, s: boolean, w: boolean, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const r = P.rng(seed + cx * 131 + cy * 17);
  const left = w ? X : X + 1;
  const right = e ? X + TILE - 1 : X + TILE - 2;
  const top = n ? Y - 2 : Y - 8;
  const faceTop = s ? Number.POSITIVE_INFINITY : Y + 3;
  const bottom = s ? Y + TILE + 4 : Y + 13;
  const clumps: [number, number][] = [];
  for (let y = top + 2; y < Math.min(bottom - 1, faceTop + 1); y += 4)
    for (let x = left + 1 - (w ? 3 : 0); x <= right + (e ? 3 : 0); x += 5)
      clumps.push([x + Math.floor(r() * 3) - 1, y + Math.floor(r() * 2)]);
  return {
    base: Y + 13,
    draw(canvas) {
      const pen = canvas.pen(Y);
      if (!s)
        for (let x = left - 1; x <= right + 1; x++) {
          pen.shade(x, Y + 14, 0.5);
          if ((x + Y) % 2 === 0) pen.shade(x, Y + 15, 0.35);
        }
      // the body: ragged where it ends, the top lit from the top left, the face darkening to its foot
      for (let y = top; y <= bottom; y++)
        for (let x = left - 1; x <= right + 1; x++) {
          const ragged = (noise(x * 0.4, y * 0.4, seed) - 0.5) * 4;
          if (!w && x - left + ragged < 0) continue;
          if (!e && right - x + ragged < 0) continue;
          if (!n && y - top + ragged < 0) continue;
          const grain = (noise(x * 0.5, y * 0.6, seed + 1) - 0.5) * 0.4;
          if (y >= faceTop) {
            const k = (y - faceTop) / (bottom - faceTop);
            pen.pset(x, y, pick(HEDGE_FACE, 0.62 - k * 0.6 + grain, x, y));
          } else pen.pset(x, y, pick(HEDGE_TOP, 0.5 + grain - (x - left) * 0.01, x, y));
        }
      // leafy clumps over the top
      for (const [i, [x, y]] of clumps.entries())
        lump(pen, x, y, 3.2, 2.6, HEDGE_TOP, seed + i * 7 + cx * 3 + cy * 11, 0.4);
      if (s) return;
      // the face: darker clumps, and the laid stems slanting at its foot
      for (let x = left + 1; x <= right; x += 5)
        lump(pen, x + (hash(x, Y, seed) < 0.5 ? 0 : 1), faceTop + 4, 3, 2.4, HEDGE_FACE, seed + x, 0.35);
      for (let x = left + 1; x < right - 1; x += 4)
        for (let k = 0; k < 3; k++) pen.pset(x + k, Y + 12 - k, k === 2 ? R.wood[2] : R.wood[1]);
      for (let x = left; x <= right; x++) pen.pset(x, Y + 13, hash(x, Y, seed + 2) < 0.3 ? R.wood[0] : R.night[0]);
      // haws, a few, dark red on the top
      for (let k = 0; k < 2; k++) {
        const hx = left + 2 + Math.floor(hash(X + k, Y, seed + 3) * (right - left - 3));
        const hy = top + 3 + Math.floor(hash(X, Y + k, seed + 4) * 6);
        if (hash(X + k, Y + k, seed + 5) < 0.6) pen.pset(hx, hy, R.lantern[0]);
      }
    },
  };
}

/**
 * a field gate in a gap in a hedge, a post at the hedge's end on either side. in a hedge running down
 * the map (`across` false) the gate can stand swung back open against the hedge into the cell `leaf`
 * (diagonally beside the gap: its row says which post it hangs from), seen side on; in a hedge running
 * across the map it can stand `shut` across the gap, seen face on. bars and a brace between two stiles.
 */
export function gate(
  cx: number,
  cy: number,
  spec: { leaf: [number, number] | null; across: boolean; shut: boolean },
  seed: number,
): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const post = (canvas: Canvas, x: number, foot: number) => {
    const pen = canvas.pen(rowTop(foot));
    for (let y = foot - 15; y <= foot; y++) {
      pen.pset(x, y, y === foot - 15 ? R.wood[4] : R.wood[3]);
      pen.pset(x + 1, y, y === foot - 15 ? R.wood[3] : R.wood[2]);
      pen.pset(x + 2, y, R.wood[0]);
    }
    pen.shade(x + 3, foot, 0.4);
  };
  // a gate panel from x0 along dir for length, standing on foot
  const panel = (canvas: Canvas, x0: number, dir: number, length: number, foot: number) => {
    const pen = canvas.pen(rowTop(foot));
    for (let k = 0; k < length; k++) {
      const x = x0 + k * dir;
      pen.shade(x, foot + 1, 0.4);
      for (const bar of [1, 4, 7, 10]) {
        if (bar === 1 && hash(x, foot, seed) < 0.08) continue;
        pen.pset(x, foot - bar, bar === 10 ? R.wood[4] : R.wood[3]);
        pen.pset(x, foot - bar + 1, R.wood[1]);
      }
    }
    for (const k of [0, 1, length - 2, length - 1])
      for (let y = foot - 11; y <= foot; y++)
        pen.pset(x0 + k * dir, y, k === 0 || k === length - 2 ? R.wood[3] : R.wood[1]);
    for (let k = 2; k < length - 2; k++)
      pen.pset(x0 + k * dir, foot - 1 - Math.round(((k - 2) * 9) / (length - 4)), R.wood[2]);
  };
  return {
    base: Y + TILE + 14,
    draw(canvas) {
      if (spec.across) {
        post(canvas, X - 1, Y + 12);
        post(canvas, X + TILE - 2, Y + 12);
        if (spec.shut) panel(canvas, X + 2, 1, TILE - 4, Y + 12);
        return;
      }
      // the posts stand at the hedge's ends, on the side the gate swings to
      const dir = spec.leaf && spec.leaf[0] < cx ? -1 : 1;
      const px = dir > 0 ? X + 12 : X + 1;
      const north = Y - 2;
      const south = Y + TILE + 12;
      post(canvas, px, north);
      post(canvas, px, south);
      if (!spec.leaf) return;
      panel(canvas, dir > 0 ? X + TILE : X - 1, dir, TILE - 1, spec.leaf[1] < cy ? north : south);
    },
  };
}

/** an oak standing in a hedge: a stout trunk and a broad, heavy crown, lighter than the willows */
export function oak(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const size = 15 + r() * 3;
  const ramp = [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3]];
  const lumps = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + r() * 0.5;
    return [Math.cos(a) * size * 0.6, Math.sin(a) * size * 0.32 - size * 0.15, size * (0.38 + r() * 0.12)];
  });
  return {
    base: base + 1,
    draw(canvas) {
      const pen = canvas.pen(rowTop(base));
      shadow(canvas.pen(ALL_GROUND), x + 3, base + 1, size * 0.8, 2.4, 0.45);
      for (let y = Math.round(base - size * 1.1); y <= base; y++)
        for (let k = -2; k <= 2; k++)
          pen.pset(x + k, y, k === -2 ? R.wood[2] : k === 2 ? R.wood[0] : (k + y) % 4 === 0 ? R.wood[0] : R.wood[1]);
      const cy = base - size * 1.55;
      lump(pen, x, cy, size, size * 0.72, ramp, seed, 0.3);
      for (const [i, [dx, dy, rr]] of lumps.entries())
        lump(pen, x + dx, cy + dy, rr, rr * 0.8, ramp, seed + 3 + i, 0.35);
      lump(pen, x - 2, cy - size * 0.45, size * 0.55, size * 0.4, ramp, seed + 20, 0.3);
    },
  };
}

// --- small things ------------------------------------------------------------------------------------

const GORSE = [R.night[0], R.marsh[0], R.marsh[1], R.reed[1], R.marsh[2]];

/** a gorse clump: a dense, spiny mound, dark green, its top starred with yellow flowers */
export function gorse(cx: number, cy: number, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const r = P.rng(seed);
  const wide = 6 + r() * 1.5;
  return {
    base: Y + 13,
    draw(canvas) {
      const pen = canvas.pen(Y);
      shadow(canvas.pen(ALL_GROUND), X + 9, Y + 14, wide + 1, 1.8, 0.5);
      lump(pen, X + 8, Y + 9, wide, 5, GORSE, seed, 0.5);
      lump(pen, X + 5 + r() * 2, Y + 5, 4, 3.5, GORSE, seed + 1, 0.55);
      lump(pen, X + 10 + r() * 2, Y + 4 + r() * 2, 4, 3.5, GORSE, seed + 2, 0.55);
      // spines catching the light round its rim, and the flowers on its lit side
      for (let k = 0; k < 14; k++) {
        const a = r() * Math.PI;
        const x = Math.round(X + 8 - Math.cos(a) * (wide + 0.5));
        const y = Math.round(Y + 8 - Math.sin(a) * 6);
        pen.pset(x, y, R.marsh[0]);
      }
      for (let k = 0; k < 16; k++) {
        const x = X + 2 + Math.floor(r() * 12);
        const y = Y + 1 + Math.floor(r() * 9);
        if (pen.get(x, y) === 0 || r() < x * 0.025) continue;
        pen.pset(x, y, r() < 0.3 ? R.lantern[3] : R.reed[4]);
      }
    },
  };
}

const YEW = [R.night[0], R.night[1], R.marsh[0], R.marsh[1]];

/**
 * a churchyard yew: a short, fluted red trunk under a dense, nearly black crown, spreading in drooping
 * tiers from a wide skirt to a blunt point
 */
export function yew(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const height = 38 + r() * 8;
  const wide = 13 + r() * 3;
  const tiers = 6;
  return {
    base,
    draw(canvas) {
      const pen = canvas.pen(rowTop(base));
      shadow(canvas.pen(ALL_GROUND), x + 3, base + 1, wide, 2.8, 0.55);
      for (let y = base - 7; y <= base; y++)
        for (let k = -2; k <= 2; k++)
          pen.pset(x + k, y, k === -2 ? R.wood[3] : k === 2 ? R.wood[0] : (k + y) % 3 === 0 ? R.wood[1] : R.wood[2]);
      pen.pset(x - 3, base, R.wood[2]);
      pen.pset(x + 3, base, R.wood[0]);
      // the tiers, the top first, so each lower one hangs in front of the one above
      for (let t = tiers - 1; t >= 0; t--) {
        const u = t / tiers;
        const y = base - 8 - u * (height - 14);
        const half = wide * (1 - u) ** 0.75 + 2;
        for (let k = -2; k <= 2; k++) {
          const lx = x + (k / 2) * half * 0.75 + (r() - 0.5) * 2;
          lump(pen, lx, y - 2, half * 0.42 + 1.5, 3.6, YEW, seed + t * 7 + k, 0.4);
        }
        // the drooping fringe under the tier, a shade darker
        for (let dx = -half; dx <= half; dx++)
          if (hash(x + dx, y, seed) < 0.6)
            pen.pset(Math.round(x + dx), Math.round(y + 2 + hash(dx, t, seed) * 1.5), R.night[0]);
      }
      // a few red berries, deep in it
      for (let k = 0; k < 4; k++) {
        const bx = Math.round(x + (r() - 0.5) * wide);
        const by = Math.round(base - 10 - r() * height * 0.6);
        if (pen.get(bx, by) !== 0) pen.pset(bx, by, R.lantern[0]);
      }
    },
  };
}

/** a headstone, worn and leaning, lichen on its shoulders; some are crosses */
export function gravestone(cx: number, cy: number, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const r = P.rng(seed);
  const cross = r() < 0.25;
  const w = 8 + Math.floor(r() * 3);
  const h = 11 + Math.floor(r() * 5);
  const lean = r() < 0.5 ? 0 : r() < 0.5 ? -1 : 1;
  const x0 = X + Math.floor((TILE - w) / 2);
  const foot = Y + 12;
  return {
    base: foot,
    draw(canvas) {
      const pen = canvas.pen(Y);
      shadow(canvas.pen(ALL_GROUND), X + 10, foot + 1, w * 0.7, 1.6, 0.5);
      for (let y = foot - h; y <= foot; y++) {
        const t = (foot - y) / h;
        const dx = Math.round(lean * t * 2);
        for (let x = x0; x < x0 + w; x++) {
          const u = (x - x0) / (w - 1);
          if (cross) {
            const arm = y >= foot - h + 3 && y <= foot - h + 5;
            if (!arm && Math.abs(u - 0.5) > 0.2) continue;
          } else {
            // a rounded top
            const ry = foot - h + 3;
            if (y < ry && ((u - 0.5) * 2) ** 2 + ((ry - y) / 3) ** 2 > 1) continue;
          }
          let c = u < 0.2 ? R.stone[4] : u > 0.8 ? R.stone[1] : pick([R.stone[2], R.stone[3]], 0.7 - u * 0.5, x, y);
          if (y === foot - h || (cross && y === foot - h + 3)) c = R.stone[4];
          if (foot - y < 2) c = R.stone[1];
          pen.pset(x + dx, y, c);
        }
      }
      // the inscription, worn to a few dark marks
      if (!cross)
        for (let k = 0; k < 3; k++)
          for (let x = x0 + 2; x < x0 + w - 2; x++)
            if (hash(x, k, seed) < 0.5) pen.pset(x + Math.round(lean * 0.5), foot - h + 5 + k * 2, R.stone[1]);
    },
  };
}

/**
 * one cell of a dry-stone wall, joined to the neighbours it has: rough courses of gritstone, each stone
 * lit on top, coping stones set on edge along its top, moss in the joints
 */
export function wallCell(cx: number, cy: number, n: boolean, e: boolean, s: boolean, w: boolean, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const left = w ? X : X + 2;
  const right = e ? X + TILE - 1 : X + TILE - 3;
  const top = n ? Y - 4 : Y + 1;
  const faceTop = s ? Number.POSITIVE_INFINITY : Y + 5;
  const bottom = s ? Y + TILE + 2 : Y + 13;
  return {
    base: Y + 13,
    draw(canvas) {
      const pen = canvas.pen(Y);
      if (!s) for (let x = left; x <= right + 1; x++) pen.shade(x, Y + 14, 0.5);
      for (let y = top; y <= bottom; y++) {
        const face = y >= faceTop;
        const row = Math.floor((y - (face ? faceTop : top)) / 3);
        const v = (y - (face ? faceTop : top)) % 3;
        for (let x = left; x <= right; x++) {
          let c: Colour;
          if (!face) {
            // the coping seen from above: rough stones in short courses, dark in the joints, darker at the sides
            const course = Math.floor((y + 64) / 4);
            const off = Math.floor(hash(course, cx, seed + 4) * 4);
            const stone = Math.floor((x + off) / 4);
            const joint = (x + off) % 4 === 0 || (y + 64) % 4 === 0;
            const tone = hash(stone, course, seed + 5);
            c = joint ? R.stone[1] : tone < 0.3 ? R.stone[2] : tone < 0.75 ? R.stone[3] : R.stone[4];
            if (x === left && !w) c = R.stone[1];
            if (x === right && !e) c = R.stone[0];
          } else {
            const off = hash(row, cy, seed) * 6;
            const stone = Math.floor((x + off) / (4 + Math.floor(hash(row, cx, seed + 1) * 3)));
            const edge = Math.floor((x + 1 + off) / (4 + Math.floor(hash(row, cx, seed + 1) * 3))) !== stone;
            const tone = hash(stone, row + cy * 9, seed + 2);
            c =
              v === 2 || edge
                ? R.stone[0]
                : v === 0
                  ? tone < 0.5
                    ? R.stone[3]
                    : R.stone[4]
                  : tone < 0.3
                    ? R.stone[1]
                    : R.stone[2];
            if (y >= bottom - 1 && !edge) c = R.stone[1];
          }
          pen.pset(x, y, c);
        }
      }
    },
  };
}

/**
 * the standing stone: a weathered grey slab about two and a half cells tall on a slight rise, lit
 * down its left, crusted with lichen and mossy at its foot, a ring of white pebbles laid round it
 */
export function standingStone(cx: number, cy: number, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  const base = Y + 13;
  const height = 40;
  const r = P.rng(seed);
  const slope = (r() - 0.5) * 0.5;
  return {
    base,
    draw(canvas) {
      const ground = canvas.pen(ALL_GROUND);
      // the rise: the ground lifts a little round the stone, catching the light on its top and shadowed
      // along its lower edge
      for (let y = Y - 22; y < Y + 32; y++)
        for (let x = X - 30; x < X + 46; x++) {
          const d = ((x + 0.5 - (X + 8)) / 34) ** 2 + ((y + 0.5 - (Y + 9)) / 22) ** 2;
          if (d > 1) continue;
          const c = canvas.get(x, y);
          if (!c) continue;
          if (y > Y + 9 && d > 0.7 && (d > 0.82 || (x + y) % 2 === 0)) ground.shade(x, y, 0.25);
          else if (y < Y + 6 && d < 0.6 && hash(x, y, seed) < 0.35) ground.pset(x, y, brighten(c));
        }
      shadow(ground, X + 11, base + 1, 9, 2.6, 0.55);
      // the ring of pebbles round its foot, each face turned in
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + r() * 0.2;
        const px = Math.round(X + 8 + Math.cos(a) * 13);
        const py = Math.round(base - 1 + Math.sin(a) * 6);
        ground.pset(px, py, R.bone[4]);
        ground.pset(px + 1, py, R.bone[3]);
        ground.pset(px, py + 1, R.bone[1]);
      }
      const pen = canvas.pen(Y);
      const half = (y: number) => 6.5 - ((base - y) / height) * 1.5 + (noise(0, y * 0.3, seed) - 0.5) * 1.4;
      for (let x = X; x < X + 16; x++) {
        const top = Math.round(base - height + (x - X - 8) * slope + (noise(x * 0.5, 0, seed + 1) - 0.5) * 3);
        for (let y = top; y <= base; y++) {
          const h = half(y);
          const l = X + 8 - h;
          const rr = X + 8 + h;
          if (x < Math.round(l) || x > Math.round(rr)) continue;
          const u = (x - l) / (rr - l);
          const t = (base - y) / height;
          let c: Colour;
          if (x === Math.round(rr)) c = R.stone[0];
          else if (y <= top + 1) c = y === top ? R.stone[4] : R.stone[3];
          else if (x === Math.round(l)) c = R.stone[4];
          else {
            const v = 0.82 - u * 0.62 + t * 0.12 + (noise(x * 0.4, y * 0.25, seed + 2) - 0.5) * 0.25;
            c = pick(R.stone.slice(1, 5), v, x, y, 0.2);
          }
          // a crack down it, lichen in crusts, moss at its foot
          if (Math.abs(x - (X + 7 + Math.round(Math.sin(y * 0.3 + seed) * 1.2))) < 0.5 && t > 0.25 && t < 0.7)
            c = R.stone[1];
          const lichen = fbm(x * 0.25, y * 0.2, 2, seed + 3);
          if (lichen > 0.66 && x !== Math.round(rr)) c = lichen > 0.72 ? R.reed[3] : R.reed[2];
          else if (hash(x, y, seed + 4) < 0.04 && u < 0.7) c = R.bone[3];
          if (base - y < 4 && noise(x * 0.6, y, seed + 5) > 0.4) c = base - y < 2 ? R.marsh[1] : R.marsh[2];
          pen.pset(x, y, c);
        }
      }
    },
  };
}

/** a stack of cut turves left to dry: blocks of peat laid crosswise in a little pyramid */
export function turfStack(cx: number, cy: number, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  return {
    base: Y + 13,
    draw(canvas) {
      const pen = canvas.pen(Y);
      shadow(canvas.pen(ALL_GROUND), X + 9, Y + 14, 8, 1.8, 0.5);
      const layers = 4;
      for (let l = 0; l < layers; l++) {
        const y0 = Y + 13 - (l + 1) * 3;
        const inset = l * 2;
        const across = l % 2 === 1;
        for (let x = X + 1 + inset; x < X + 15 - inset; x++) {
          const u = x - (X + 1 + inset);
          const seam = across ? u % 3 === 2 : u % 5 === 4;
          const tone = hash(Math.floor(u / (across ? 3 : 5)), l, seed);
          for (let k = 0; k < 3; k++) {
            const c = seam
              ? R.earth[0]
              : k === 0
                ? tone < 0.3
                  ? R.earth[4]
                  : R.earth[3]
                : k === 1
                  ? tone < 0.5
                    ? R.earth[2]
                    : R.wood[2]
                  : R.earth[1];
            pen.pset(x, y0 + k, c);
          }
        }
        pen.pset(X + 14 - inset, y0 + 1, R.earth[0]);
        pen.pset(X + 14 - inset, y0 + 2, R.earth[0]);
      }
    },
  };
}

/**
 * stone steps set into a bank: worn slabs a tread each, lit along their noses over dark risers, a path
 * worn up their middle, and the bank's turf and rock along either side
 */
export function steps(X: number, Y: number, W: number, H: number, seed: number): Thing {
  return {
    base: Y,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      const rise = 6;
      for (let y = Y - 2; y < Y + H; y++) {
        const k = (y - Y + 2) % rise;
        const tread = Math.floor((y - Y + 2) / rise);
        for (let x = X; x < X + W; x++) {
          const fromSide = Math.min(x - X, X + W - 1 - x);
          const cheek = fromSide < 3 + Math.round(noise(x * 0.3, y * 0.3, seed) * 2);
          // two or three slabs a tread, of different widths
          const cut = 9 + Math.floor(hash(tread, 0, seed) * 6);
          const joint = (x - X + tread * 5) % cut === 0;
          const worn = Math.abs(x - (X + W / 2)) < 5;
          let c: Colour;
          if (cheek)
            c =
              fromSide === 0
                ? R.marsh[1]
                : pick([R.marsh[1], R.marsh[2], R.earth[1]], 0.5 + (noise(x * 0.4, y * 0.4, seed + 1) - 0.5), x, y);
          else if (k === 0) c = worn ? R.stone[3] : R.stone[4];
          else if (k >= rise - 2) c = k === rise - 1 ? R.night[1] : R.stone[1];
          else if (joint) c = R.stone[1];
          else
            c =
              worn && k === 1
                ? R.earth[3]
                : pick(
                    [R.stone[2], R.stone[3]],
                    0.5 + (hash(Math.floor((x - X + tread * 5) / cut), tread, seed + 2) - 0.5) * 0.6 - k * 0.06,
                    x,
                    y,
                  );
          if (!cheek && !worn && k > 0 && k < rise - 2 && hash(x, y, seed + 3) < 0.05) c = R.marsh[2];
          pen.pset(x, y, c);
        }
      }
    },
  };
}

/**
 * a boardwalk over the bog, a plank wide: weathered grey-brown boards laid across it with thin gaps, a
 * stringer down each side, piles showing at its edges, and its shadow on the water
 */
export function walkway(X: number, Y: number, W: number, H: number, seed: number): Thing {
  const vertical = H >= W;
  const along = vertical ? H : W;
  const across = vertical ? W : H;
  const c0 = vertical ? 1 : 2;
  const c1 = across - (vertical ? 2 : 3);
  const at = (a: number, c: number): [number, number] => (vertical ? [X + c, Y + a] : [X + a, Y + c]);
  return {
    base: Y + H - 1,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      // the shadow it casts on the water, to its right and below
      for (let a = 0; a <= along + 1; a++)
        for (let d = 1; d <= 3; d++) {
          const [x, y] = vertical ? at(a + 1, c1 + d) : at(a + 1, c1 + d);
          if (d < 3 || (x + y) % 2 === 0) pen.shade(x, y, 0.45);
        }
      for (let a = 0; a < along; a++) {
        const plank = Math.floor(a / 4);
        const k = a % 4;
        const tone = hash(plank, 0, seed);
        const short0 = hash(plank, 1, seed) < 0.3 ? 1 : 0;
        const short1 = hash(plank, 2, seed) < 0.3 ? 1 : 0;
        for (let c = c0 + short0; c <= c1 - short1; c++) {
          const [x, y] = at(a, c);
          let col: Colour;
          if (k === 3) col = R.wood[1];
          else if (k === 0) col = tone < 0.35 ? R.wood[4] : R.wood[3];
          else
            col = pick(
              [R.wood[2], R.wood[3]],
              0.45 + (tone - 0.5) * 0.7 + (noise(x * 0.3, y * 0.6, seed) - 0.5) * 0.3,
              x,
              y,
            );
          if (c === c1 - short1 && k !== 3) col = R.wood[1];
          pen.pset(x, y, col);
        }
        // the stringers under the boards' ends
        for (const c of [c0 - 1, c1 + 1]) {
          const [x, y] = at(a, c);
          pen.pset(x, y, c < c0 ? R.wood[2] : R.wood[0]);
        }
      }
      // piles at the sides, every cell
      for (let a = 6; a < along; a += TILE)
        for (const c of [c0 - 1, c1 + 1]) {
          const [x, y] = at(a, c);
          for (let d = 0; d < 3; d++) {
            const [px, py] = vertical ? [x, y + d] : [x + d - 1, y];
            pen.pset(px, py, d === 0 ? R.wood[3] : R.wood[1]);
          }
        }
    },
  };
}

/**
 * a rocky bank filling its rectangle: a lit turf lip along the top, a steep grassy face going dark to
 * its foot, streaked with hanging grass, and outcrops of gritstone breaking through it (a lit top, a
 * bedded face, a dark side). its ends fall away into the grass, and it throws a shadow below.
 */
export function bank(X: number, Y: number, W: number, H: number, seed: number): Thing {
  const r = P.rng(seed);
  const count = Math.max(2, Math.round(W / 16));
  const rocks = Array.from({ length: count }, (_, i) => {
    const w = 14 + Math.floor(r() * 10);
    const x = Math.round(X + ((i + 0.2 + r() * 0.6) * W) / count - w / 2);
    const h = 10 + Math.floor(r() * 8);
    return { x, w, h, top: Y + 2 + Math.floor(r() * (H - h - 4)) };
  });
  return {
    base: Y + H - 1,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      const foot = Y + H - 1;
      for (let x = X; x < X + W; x++) {
        const fromEnd = Math.min(x - X, X + W - 1 - x);
        // the lip drops towards the bank's ends, so they fall away into the grass
        const fall = fromEnd < 8 ? Math.round(((8 - fromEnd) / 8) ** 1.5 * (H - 8)) : 0;
        const lip = Y + 4 + Math.round((noise(x * 0.15, Y, seed) - 0.5) * 4) + fall;
        for (let y = lip - 2; y < lip; y++) pen.pset(x, y, (x + y) % 3 ? R.marsh[3] : R.marsh[2]);
        const hang = hash(x, Y, seed + 7) < 0.45 ? 1 + Math.floor(hash(x, Y, seed + 8) * 4) : 0;
        for (let y = lip; y <= foot; y++) {
          const t = (y - lip) / Math.max(1, foot - lip);
          const streak = noise(x * 0.9, y * 0.08, seed + 2) - 0.5;
          let c: Colour;
          if (y < lip + hang) c = R.marsh[2];
          else c = pick([R.marsh[0], R.marsh[1], R.marsh[2]], 0.8 - t * 0.85 + streak * 0.5, x, y);
          if (y === foot) c = R.marsh[0];
          pen.pset(x, y, c);
        }
        if (fromEnd >= 3) {
          pen.shade(x, foot + 1, 0.5);
          if ((x + foot) % 2 === 0 && fromEnd >= 6) pen.shade(x, foot + 2, 0.5);
        }
      }
      for (const [i, rk] of rocks.entries()) {
        const topDepth = 3 + Math.floor(hash(i, 0, seed + 4) * 2);
        for (let x = rk.x; x < rk.x + rk.w; x++) {
          const u = (x - rk.x) / (rk.w - 1);
          const end = (Math.abs(u - 0.5) * 2) ** 2.5;
          // a top that steps and slumps along it, rounded off at the ends, a ragged bottom
          const top = rk.top + Math.round((noise(x * 0.15, i * 7, seed + 5) - 0.5) * 3.5 + end * 4);
          const bottom = Math.min(foot, rk.top + rk.h - Math.round(end * 3 + hash(x, i, seed + 6) * 1.5));
          for (let y = top; y <= bottom; y++) {
            const t = (y - top) / Math.max(1, bottom - top);
            const k = y - top;
            let c: Colour;
            if (k < topDepth) c = k === 0 ? R.stone[4] : pick([R.stone[3], R.stone[4]], 0.4, x, y);
            else if (k === topDepth) c = R.stone[1];
            else if (u > 0.8) c = R.stone[0];
            else if ((k - topDepth + Math.floor(hash(Math.floor(x / 6), i, seed) * 3)) % 4 === 3) c = R.stone[1];
            else c = pick([R.stone[1], R.stone[2], R.stone[3]], 0.75 - u * 0.5 - t * 0.2, x, y);
            pen.pset(x, y, c);
          }
          if (bottom + 1 <= foot) pen.pset(x, bottom + 1, R.marsh[0]);
        }
      }
    },
  };
}

// --- the bridge and the drowned planks -----------------------------------------------------------------

/**
 * a timber bridge filling its rectangle, the planks laid across the way over it: old grey boards and
 * the pale new ones it was mended with, a rail on each side on its posts, and its shadow on the water
 */
export function bridge(X: number, Y: number, W: number, H: number, seed: number): Thing {
  const vertical = H > W;
  const along = vertical ? H : W;
  const across = vertical ? W : H;
  const plank = (i: number) => {
    const k = Math.floor(i / 4);
    const fresh = hash(k, 0, seed) < 0.32;
    return { k, fresh, gap: i % 4 === 3 };
  };
  // [x, y] for a point along and across the bridge
  const at = (a: number, c: number): [number, number] => (vertical ? [X + c, Y + a] : [X + a, Y + c]);
  return {
    base: Y + H,
    draw(canvas) {
      const ground = canvas.pen(ALL_GROUND);
      // its shadow on the water, downstream side and under its far end
      for (let a = -1; a <= along; a++)
        for (let c = across + 2; c < across + 6; c++) {
          const [x, y] = at(a, c);
          if (c < across + 4 || (x + y) % 2 === 0) ground.shade(x, y, 0.5);
        }
      // the beams under the deck, showing at its edges
      for (let a = 0; a < along; a++)
        for (const c of [-2, across + 1]) {
          const [x, y] = at(a, c);
          ground.pset(x, y, R.wood[0]);
        }
      // the deck
      for (let a = 0; a < along; a++) {
        const p = plank(a);
        for (let c = -1; c <= across; c++) {
          const [x, y] = at(a, c);
          const t = hash(p.k, c >> 2, seed + 1);
          let col: Colour;
          if (p.gap) col = R.wood[0];
          else if (p.fresh)
            col = a % 4 === 0 ? R.bone[3] : pick([R.wood[4], R.bone[2], R.bone[3]], 0.45 + (t - 0.5) * 0.4, x, y);
          else {
            col =
              a % 4 === 0
                ? R.stone[3]
                : pick([R.stone[1], R.slate[2], R.stone[2], R.stone[3]], 0.55 + (t - 0.5) * 0.6, x, y);
            if (hash(x, y, seed + 2) < 0.03) col = R.night[1];
          }
          // nail heads over the beams
          if (!p.gap && (c === 0 || c === across - 1) && a % 4 === 1) col = R.stone[0];
          ground.pset(x, y, col);
        }
      }
      // the rails: one on each side, a post every so often. on a bridge across the map the near rail
      // stands in front of whoever crosses it
      for (const side of [0, 1]) {
        const c = side === 0 ? -3 : across + 2;
        const near = !vertical && side === 1;
        const pen = near ? canvas.pen(ALL_OVER) : ground;
        for (let a = -2; a < along + 2; a++) {
          const [x, y] = at(a, c);
          const isPost = (a + 2) % 12 === 0 || a === along + 1;
          if (vertical) {
            pen.pset(x, y, side === 0 ? R.wood[3] : R.wood[1]);
            pen.pset(x + (side === 0 ? -1 : 1), y, side === 0 ? R.wood[2] : R.wood[0]);
            if (isPost)
              for (let k = 0; k < 3; k++)
                for (const dx of [-1, 0, 1]) pen.pset(x + dx, y + k, k === 0 ? R.wood[4] : R.wood[1]);
          } else {
            const rail = y - 6;
            pen.pset(x, rail, R.wood[3]);
            pen.pset(x, rail + 1, R.wood[1]);
            if (isPost) for (let k = 0; k < 7; k++) pen.pset(x, rail + k, k === 0 ? R.wood[4] : R.wood[2]);
          }
        }
      }
    },
  };
}

/**
 * a cell of the old way across the bog: planks laid across it a hand under the water, broken and half
 * gone, dark against the dark water. `across` lays them across the map, for a way that runs up it.
 */
export function sunken(cx: number, cy: number, across: boolean, seed: number): Thing {
  const X = cx * TILE;
  const Y = cy * TILE;
  return {
    base: Y,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      for (let p = 0; p < 4; p++) {
        if (hash(cx * 4 + p, cy, seed) < 0.3) continue;
        const a0 = 1 + p * 4;
        const from = 2 + Math.floor(hash(cx, cy * 4 + p, seed + 1) * 3);
        const to = 13 - Math.floor(hash(cx * 4 + p, cy * 4, seed + 2) * 3);
        for (let a = a0; a < a0 + 3; a++)
          for (let c = from; c <= to; c++) {
            const [x, y] = across ? [X + c, Y + a] : [X + a, Y + c];
            // the water over them breaks them up
            if (hash(x, y, seed + 3) < 0.3) continue;
            const lit = a === a0 && hash(x, y, seed + 4) < 0.25;
            pen.pset(x, y, lit ? R.wood[2] : (x + y) % 3 === 0 ? R.wood[0] : R.wood[1]);
          }
      }
    },
  };
}

// --- heather and cotton grass ------------------------------------------------------------------------

const HEATHER = [R.earth[0], R.earth[1], R.reed[1], R.slate[2]];
/** heather gone over: brown and olive, no flower left on it */
const HEATHER_OVER = [R.night[1], R.earth[0], R.earth[1], R.reed[1]];

/** a clump of heather in heather tall grass (or bracken, now and then); the front row is drawn over whoever stands in it too */
export function heather(cx: number, base: number, height: number, seed: number, front: boolean): Thing {
  const r = P.rng(seed);
  const bracken = r() < 0.18;
  const wide = 2 + r() * 1.2;
  const over = r() < 0.35;
  const flowers = over
    ? []
    : Array.from({ length: Math.floor(r() * 2.4) }, () => [Math.round((r() - 0.6) * wide * 1.6), r()]);
  const paint = (pen: Pen) => {
    if (bracken) {
      // a frond: a bent stem with its leaflets either side, gone rusty
      for (let k = 0; k < height; k++) {
        const x = cx + (k > height * 0.6 ? 1 : 0);
        pen.pset(x, base - k, k < 2 ? R.earth[1] : R.wood[2]);
        if (k > 1 && k % 2 === 0) {
          pen.pset(x - 1, base - k, R.earth[3]);
          pen.pset(x + 1, base - k + 1, R.wood[3]);
          if (k < height - 2) pen.pset(x - 2, base - k + 1, R.earth[2]);
        }
      }
      return;
    }
    pen.pset(cx, base, R.earth[0]);
    pen.pset(cx - 1, base, R.wood[1]);
    lump(pen, cx, base - height * 0.55, wide, height * 0.55, over ? HEATHER_OVER : HEATHER, seed, 0.6);
    for (const [dx, t] of flowers)
      pen.pset(cx + dx, base - height + 1 + Math.floor(t * 3), t < 0.4 ? R.slate[3] : R.slate[2]);
  };
  return {
    base,
    draw(canvas: Canvas) {
      paint(canvas.pen(ALL_GROUND));
      if (front) paint(canvas.pen(ALL_OVER));
    },
  };
}

/** cotton grass: a few fine stems, each with a white tuft at its head */
export function cottonGrass(cx: number, base: number, height: number, seed: number, front: boolean): Thing {
  const r = P.rng(seed);
  const stems = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, i) => ({
    dx: i === 0 ? 0 : i === 1 ? -2 : 2,
    h: height - Math.floor(r() * 3),
    lean: r() < 0.5 ? 0 : i === 1 ? -1 : 1,
    big: r() < 0.5,
  }));
  const paint = (pen: Pen) => {
    for (const { dx, h, lean, big } of stems) {
      for (let k = 0; k < h; k++) pen.pset(cx + dx + (k > h * 0.6 ? lean : 0), base - k, k < 2 ? R.reed[1] : R.reed[2]);
      const hx = cx + dx + lean;
      const hy = base - h;
      pen.pset(hx, hy, R.bone[4]);
      pen.pset(hx, hy - 1, R.bone[4]);
      pen.pset(hx + 1, hy, R.bone[3]);
      if (big) {
        pen.pset(hx - 1, hy - 1, R.bone[4]);
        pen.pset(hx + 1, hy + 1, R.bone[2]);
        pen.pset(hx, hy - 2, R.bone[3]);
      }
    }
  };
  return {
    base,
    draw(canvas: Canvas) {
      paint(canvas.pen(ALL_GROUND));
      if (front) paint(canvas.pen(ALL_OVER));
    },
  };
}
