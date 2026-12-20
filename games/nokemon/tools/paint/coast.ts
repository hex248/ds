// the coast's things: a cliff face along rows, the beached wreck, the dark lighthouse and the coastal
// pine. each stands on its footprint (solid); what rises above the footprint's top row is drawn over
// the actors, so they pass behind it.

import { type Colour, hash, lump, noise, P, type Pen, pick, R, shadow } from "./kit.ts";
import { type Thing, TILE } from "./things.ts";

const ALL_GROUND = Number.NEGATIVE_INFINITY;

/** the cliff's slab under column x: where it starts, how wide it is, and where it's fractured */
function slabAt(x: number, seed: number) {
  // slabs of 5 to 11 px, laid end to end from a fixed origin so neighbouring maps agree
  let x0 = Math.floor(x / 64) * 64;
  for (;;) {
    const w = 5 + Math.floor(hash(x0, 0, seed + 11) * 7);
    if (x < x0 + w) return { x0, w, fracture: 6 + Math.floor(hash(x0, 1, seed + 11) * 14) };
    x0 += w;
  }
}

/**
 * a rock face filling its rectangle: a lip of grass or sand along the top with tufts hanging over,
 * then weathered rock in big masses split by dark crevices, lit from the top left and darkening to its
 * foot, with a shadow on the ground below
 */
export function cliff(X: number, Y: number, W: number, H: number, seed: number, lip: Colour[]): Thing {
  return {
    base: Y + H - 1,
    draw(canvas) {
      const pen = canvas.pen(ALL_GROUND);
      for (let x = X; x < X + W; x++) {
        const top = Y + 3 + Math.round((noise(x * 0.15, Y, seed) - 0.5) * 3);
        for (let y = Y; y < top; y++) pen.pset(x, y, pick(lip, 0.6 + (y - Y) * 0.06, x, y));
        // tufts hanging over the edge
        const tuft = hash(x, Y, seed + 7) < 0.3 ? 1 + Math.floor(hash(x, Y, seed + 8) * 3) : 0;
        for (let k = 0; k < tuft; k++) pen.pset(x, top + k, k === tuft - 1 ? lip[0] : lip[1]);
        // the face: upright slabs of rock, each lit down its left edge and shadowed down its right,
        // a fracture across one now and then, the whole darkening to the foot
        const slab = slabAt(x, seed);
        const u = (x - slab.x0) / slab.w;
        for (let y = top + tuft; y < Y + H; y++) {
          const depth = (y - top) / (Y + H - top);
          const fracture = y - top === slab.fracture && depth > 0.2;
          let c: Colour;
          if (x === slab.x0 + slab.w - 1) c = R.stone[0];
          else if (fracture) c = u < 0.5 ? R.stone[1] : R.stone[0];
          else if (y - top === slab.fracture + 1 && depth > 0.2) c = R.stone[3];
          else {
            const v =
              0.78 -
              u * 0.4 -
              depth * 0.45 +
              (noise(x * 0.3, y * 0.2, seed + 3) - 0.5) * 0.18 +
              (y === top + tuft ? 0.25 : 0);
            c = x === slab.x0 ? R.stone[4] : pick(R.stone.slice(0, 5), v, x, y, 0.2);
          }
          pen.pset(x, y, c);
        }
        pen.shade(x, Y + H, 0.5);
        if ((x + Y) % 2 === 0) pen.shade(x, Y + H + 1, 0.35);
      }
    },
  };
}

/**
 * the wreck: an old fishing boat run aground on its keel and half sunk in the sand, its bow raised to
 * the left, its stern torn open to the ribs, a stump of mast still standing. fills its rectangle.
 */
export function wreck(X: number, Y: number, W: number, H: number, seed: number): Thing {
  const keel = Y + H - 5;
  // the rail, a sheer rising to the bow; the hull's foot, curving up into the stem
  const rail = (u: number) => Y + 12 + u * 6 - Math.max(0, 0.22 - u) * 40;
  const foot = (u: number) => keel - Math.max(0, 0.18 - u) * 60;
  const broken = 0.66;
  const mast = 0.4;
  return {
    base: keel,
    draw(canvas) {
      const pen = canvas.pen(Y + TILE);
      const ground = canvas.pen(ALL_GROUND);
      shadow(ground, X + W / 2 + 3, keel + 2, W / 2, 3.5, 0.5);
      const x0 = X + 3;
      const x1 = X + W - 3;
      for (let x = x0; x < x1; x++) {
        const u = (x - x0) / (x1 - x0);
        const top = Math.round(rail(u));
        const bottom = Math.round(foot(u));
        // the break: the hull's side jagged down to a low stump of planking
        const torn = u > broken ? Math.round(keel - 9 + noise(x * 0.5, 0, seed) * 6) : top;
        for (let y = Math.min(top, torn); y <= bottom; y++) {
          if (u > broken && y < torn) {
            // inside the open stern: sand drifted in, darker under the far side
            if (y > top + 3)
              pen.pset(x, y, y > torn - 4 ? R.stone[3] : hash(x, y, seed + 9) < 0.5 ? R.stone[2] : R.wood[0]);
            continue;
          }
          const from = u > broken ? torn : top;
          // planks run along the sheer: strakes four rows deep, seams dark, the top strake the rail
          const k = y - from;
          const strake = Math.floor(k / 4);
          const v =
            0.62 -
            ((y - top) / (keel - top + 1)) * 0.5 +
            (hash(Math.floor(x / 11) + strake * 5, strake, seed) - 0.5) * 0.2;
          let c =
            k % 4 === 3
              ? R.wood[0]
              : k === 0
                ? R.wood[4]
                : k === 1
                  ? R.wood[3]
                  : pick(R.wood.slice(0, 4), v, x, y, 0.15);
          // a rotten plank here and there
          if (strake > 0 && hash(Math.floor(x / 6), strake, seed + 3) < 0.07 && k % 4 !== 3) c = R.night[0];
          // weed and barnacles low down
          if (y > keel - 5 && hash(x, y, seed + 4) < 0.25) c = hash(x, y, seed + 5) < 0.5 ? R.marsh[1] : R.bone[2];
          pen.pset(x, y, c);
        }
        // the stem post up the bow's edge
        if (u < 0.03) for (let y = top - 2; y < bottom; y++) pen.pset(x, y, R.wood[1]);
        // sand drifted up its side
        const drift = Math.round(2 + noise(x * 0.12, 0, seed + 6) * 4);
        for (let y = bottom - drift; y <= bottom + 1; y++)
          ground.pset(x, y, pick([R.stone[3], R.stone[4], R.earth[5]], 0.45 + (bottom - y) * 0.08, x, y));
      }
      // the ribs standing out of the open stern, each a curve leaning outward as it rises
      for (let rx = Math.ceil(x0 + (x1 - x0) * broken) + 3; rx < x1 - 1; rx += 7) {
        const u = (rx - x0) / (x1 - x0);
        const top = Math.round(rail(u)) - 2 - Math.floor(hash(rx, 1, seed) * 4);
        if (hash(rx, 0, seed) < 0.15) continue;
        for (let y = top; y <= keel - 6; y++) {
          const bend = Math.round(((keel - 6 - y) / (keel - 6 - top)) ** 2 * 3);
          pen.pset(rx + bend, y, R.wood[2]);
          pen.pset(rx + bend + 1, y, R.wood[0]);
        }
      }
      // the mast's stump with its crossbeam, and a trailing scrap of rope
      const mx = Math.round(x0 + (x1 - x0) * mast);
      const mBase = Math.round(rail(mast));
      for (let y = mBase; y > mBase - 30; y--) {
        const x = mx + Math.round(((mBase - y) / 30) * 3);
        pen.pset(x, y, R.wood[2]);
        pen.pset(x + 1, y, R.wood[0]);
      }
      for (let k = -6; k <= 7; k++)
        pen.pset(mx + 2 + k, mBase - 22 - Math.round(k * 0.15), k < 0 ? R.wood[2] : R.wood[1]);
      for (let k = 0; k < 10; k++)
        pen.pset(mx + 8 + Math.round(k * 0.3), mBase - 21 + k, k % 3 ? R.earth[2] : R.earth[1]);
    },
  };
}

/**
 * the lighthouse: a tapered stone tower in pale bands on a stone foot, its lantern room dark, a railed
 * gallery round it, and a door at the front. its footprint is the rectangle's bottom; the tower rises
 * far above it.
 */
export function lighthouse(X: number, Y: number, W: number, H: number, height: number, door: number): Thing {
  const foot = Y + H - 1;
  const cx = X + W / 2;
  const top = foot - height;
  const halfAt = (y: number) => W * 0.32 - ((foot - y) / height) * W * 0.12;
  return {
    base: foot,
    draw(canvas) {
      const pen = canvas.pen(Y + TILE);
      shadow(canvas.pen(ALL_GROUND), cx + 3, foot + 1, W / 2 + 2, 3, 0.5);
      // the stone foot
      for (let y = foot - 7; y <= foot; y++)
        for (let x = X + 3; x < X + W - 3; x++) {
          const block = (y - foot) % 4 === 0 || (x + (Math.floor((y - foot) / 4) % 2) * 4) % 8 === 0;
          pen.pset(x, y, block ? R.stone[1] : x < cx ? R.stone[3] : R.stone[2]);
        }
      // the tower, banded pale and grey, lit from the left
      for (let y = top + 14; y < foot - 7; y++) {
        const half = halfAt(y);
        const band = Math.floor((y - top) / 14) % 2 === 1;
        for (let x = Math.floor(cx - half); x <= cx + half; x++) {
          const u = (x - (cx - half)) / (half * 2);
          const v = 0.85 - u * 0.65;
          const ramp = band ? R.stone.slice(1, 5) : [R.stone[2], R.stone[4], R.bone[2], R.bone[3]];
          const edge = x === Math.floor(cx - half) || x >= Math.floor(cx + half);
          pen.pset(x, y, edge ? R.stone[0] : pick(ramp, v, x, y));
        }
      }
      // a slit window halfway up
      for (let y = top + 40; y < top + 46; y++) pen.pset(Math.round(cx), y, R.night[0]);
      // the gallery and its rail
      const gallery = top + 14;
      const gw = halfAt(gallery) + 4;
      for (let x = Math.floor(cx - gw); x <= cx + gw; x++) {
        pen.pset(x, gallery, R.stone[1]);
        pen.pset(x, gallery + 1, R.stone[0]);
        if ((x - Math.floor(cx - gw)) % 3 === 0) for (let y = gallery - 4; y < gallery; y++) pen.pset(x, y, R.stone[0]);
        pen.pset(x, gallery - 4, R.stone[1]);
      }
      // the lantern room: dark glass behind its frame, unlit
      const lw = halfAt(gallery) - 1;
      for (let y = top + 3; y < gallery - 1; y++)
        for (let x = Math.floor(cx - lw); x <= cx + lw; x++) {
          const frame = x === Math.floor(cx - lw) || x >= Math.floor(cx + lw) || (x - Math.floor(cx)) % 4 === 0;
          pen.pset(x, y, frame ? R.stone[0] : y < top + 6 ? R.night[1] : R.night[0]);
        }
      // its cap, and a vane
      for (let y = top - 3; y < top + 3; y++) {
        const w = (y - (top - 3)) * 1.2 + 1;
        for (let x = Math.floor(cx - w); x <= cx + w; x++) pen.pset(x, y, x < cx ? R.slate[2] : R.slate[0]);
      }
      for (let y = top - 8; y < top - 3; y++) pen.pset(Math.round(cx), y, R.stone[0]);
      // the door
      const dx = X + door * TILE + 3;
      for (let y = foot - 13; y < foot; y++)
        for (let x = dx; x < dx + 10; x++) {
          const arch = y < foot - 11 && (x === dx || x === dx + 9);
          if (arch) continue;
          pen.pset(
            x,
            y,
            x === dx || x === dx + 9 || y === foot - 13 ? R.stone[0] : (x - dx) % 3 === 0 ? R.wood[0] : R.wood[1],
          );
        }
    },
  };
}

/** a coastal pine: a bare trunk, bent by the wind off the sea, and flat dark tiers of needles */
export function pine(x: number, base: number, seed: number): Thing {
  const r = P.rng(seed);
  const height = 26 + Math.floor(r() * 10);
  const lean = r() < 0.7 ? 1 : -1;
  const tiers = 3 + Math.floor(r() * 2);
  const needles = [R.night[0], R.night[1], R.marsh[0], R.marsh[1], R.marsh[2]];
  return {
    base,
    draw(canvas) {
      const split = Math.floor(base / TILE) * TILE;
      const pen = canvas.pen(split);
      shadow(canvas.pen(ALL_GROUND), x + 2, base + 1, 7, 2, 0.45);
      const at = (k: number) => x + Math.round((k / height) ** 2 * 5 * lean);
      for (let k = 0; k < height - 4; k++) {
        pen.pset(at(k), base - k, R.wood[1]);
        pen.pset(at(k) + 1, base - k, R.wood[0]);
      }
      // tiers from the top down, each a flattened lump swept downwind
      for (let t = 0; t < tiers; t++) {
        const k = height - 2 - t * Math.floor((height * 0.55) / tiers);
        const rx = 5 + t * 2.2;
        const ry = 2.6 + t * 0.4;
        lump(pen, at(k) + lean * (1 + t * 0.6), base - k, rx, ry, needles, seed + t, 0.45);
      }
    },
  };
}

/** marram grass on the dunes: pale, wiry blades, some gone to seed */
export function marram(cx: number, base: number, height: number, seed: number, front: boolean): Thing {
  const r = P.rng(seed);
  const spread = r() < 0.4 ? [-1, 0, 1] : [-2, -1, 0, 1, 2];
  const blades = spread.map((dx) => ({ dx, h: height - Math.abs(dx) - Math.floor(r() * 2), seeded: r() < 0.25 }));
  const paint = (pen: Pen) => {
    for (const { dx, h, seeded } of blades) {
      // the wind combs it all one way
      for (let k = 0; k < h; k++) {
        const x = cx + dx + (k > h * 0.4 ? 1 : 0) + (k > h * 0.8 ? 1 : 0);
        const c = k < 2 ? R.reed[0] : k === h - 1 ? (seeded ? R.bone[3] : R.bone[2]) : dx <= 0 ? R.reed[2] : R.reed[1];
        pen.pset(x, base - k, c);
      }
    }
  };
  return {
    base,
    draw(canvas) {
      paint(canvas.pen(ALL_GROUND));
      if (front) paint(canvas.pen(Number.POSITIVE_INFINITY));
    },
  };
}
