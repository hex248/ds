// bogwarden (#26, mirehulk's evolution), 96x96, head-on: the hulk risen upright, a tall figure of the
// same wet red-brown peat, skinned with turf across its broad shoulders. its cotton grass has grown
// into long white hair hanging down over its shoulders, its face in shadow but for two cold points of
// light. its long arms are still cut sods, reaching to the ground; the one hand is still held open, and
// now it holds only a little light. its chest is hollow: a ragged dark cavity in the peat, deep inside it
// a soft cold glow, fine roots hanging across its mouth. below the waist it stands in its own bank, a cut face of peat
// that frays into roots. from behind the hollow goes right through, and the glow shows in its back.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { hexes, peat, lump, cotton, stem, texture } = require("./peatlet.cjs");
const { turf, sod, over, turfCap } = require("./mirehulk.cjs");
const S = 96;
const O = R.outline[0];
const glow = hexes(["#2e7066", "#6cbca4", "#d4f4e0"]);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a drooping stalk of cotton grass: up out of the crown, arching over and hanging, the head at its end */
function droop(b, x, y, dx, rise, fall, r = 2.6, long = 3.2) {
  const pts = [];
  for (let t = 0; t <= 1; t += 0.02) {
    const u = 1 - t;
    // a quadratic arc: up to the bend, then down
    const px = u * u * x + 2 * u * t * (x + dx * 0.6) + t * t * (x + dx);
    const py = u * u * y + 2 * u * t * (y - rise * 2) + t * t * (y + fall);
    pts.push([Math.round(px), Math.round(py)]);
  }
  pts.forEach(([px, py], k) => b.pset(px, py, k % 4 === 0 ? stem[0] : stem[1]));
  const [hx, hy] = pts[pts.length - 1];
  const seed = x * 5 + dx * 3 + fall;
  // a long hanging head, ragged at its tip
  const L = r * long;
  for (let yy = hy - 1; yy <= hy + L; yy++)
    for (let xx = Math.floor(hx - r - 2); xx <= hx + r + 2; xx++) {
      const t = (yy - hy) / L;
      // swaying a little as it hangs
      const sx = hx + Math.sin(t * 2.4) * (dx > 0 ? 1 : -1);
      const w = r * (t < 0.25 ? 0.6 + t * 1.6 : 1 - (t - 0.25) * 1.15) + (P.hash(xx, yy, seed) - 0.5) * 0.9;
      if (Math.abs(xx - sx) > w) continue;
      const lit = -(xx - sx) / r - t * 0.8;
      b.pset(xx, yy, lit > -0.4 ? cotton[1] : cotton[0]);
    }
}

/** the mane: locks of cotton grass from root points along the crown, each [root dx, reach, fall, r] */
function mane(b, cx, cy, locks) {
  for (const [rx, dx, fall, r] of locks) droop(b, cx + rx, cy + Math.abs(rx) * 0.25, dx - rx, 2, fall, r);
}

/**
 * the hollow: a ragged cavity torn in the peat, deep and dark. a soft cold glow sits at the back of
 * it, brightest low in the middle and dithering out to the dark well before the edges; the top lip
 * overhangs it in shadow, and the cut edge of the lower lip catches the light
 */
function hollowChest(b, cx, cy, rx, ry, { rim = 2 } = {}) {
  const inside = (x, y) => {
    const top = y < cy ? (y - cy) / ry : (y - cy) / (ry * 0.9);
    const k = y < cy ? Math.abs(x - cx) / (rx * (1 - ((cy - y) / ry) * 0.2)) : Math.abs(x - cx) / rx;
    return Math.hypot(k, top) + (P.noise(x * 0.9, y * 0.9, 97) - 0.5) * 0.38 + (P.hash(x, y, 98) - 0.5) * 0.1;
  };
  const deep = [peat[0], glow[0], glow[1], glow[2]];
  for (let y = Math.floor(cy - ry - rim - 2); y <= cy + ry + rim + 2; y++)
    for (let x = Math.floor(cx - rx - rim - 2); x <= cx + rx + rim + 2; x++) {
      const d = inside(x, y);
      if (d <= 1) {
        // the glow: soft, from a point at the back a little below the middle
        const g = Math.hypot((x - cx) / (rx * 0.95), (y - cy - ry * 0.2) / (ry * 0.85));
        let v = clamp(1 - g) ** 0.85;
        // under the top lip, in its shadow, and dark round the walls
        let under = 0;
        for (let k = 1; k <= 4; k++) if (inside(x, y - k) > 1) under = Math.max(under, (5 - k) / 4);
        v *= (1 - under * 0.85) * clamp((1 - d) * 2.5);
        b.pset(x, y, deep[P.band(v, 4, x, y, 1)]);
      } else if (d <= 1 + rim / Math.min(rx, ry) && peat.includes(b.get(x, y))) {
        // the lip: the cut edge lit along the bottom, the overhang dark along the top
        const lower = y > cy + ry * 0.15;
        const near = d < 1 + 1.1 / Math.min(rx, ry);
        if (lower) b.pset(x, y, near ? peat[4] : peat[3]);
        else if (y < cy - ry * 0.3) b.pset(x, y, near ? peat[1] : peat[2]);
      }
    }
}

/** fine roots hanging down into the hollow from its top lip, dark against the glow */
function roots(b, list) {
  for (const [x, y, len, sway] of list)
    for (let k = 0; k < len; k++) {
      const px = Math.round(x + Math.sin(k * 0.5) * sway), py = y + k;
      if (glow.includes(b.get(px, py))) b.pset(px, py, k < len - 2 ? peat[1] : peat[2]);
      else if (b.get(px, py) === peat[0] && k > 1) b.pset(px, py, peat[2]);
    }
}

/** the open hand, empty but for a little light: a palm out to the side, the blunt fingers, two motes over it */
function lightHand(b, x, y, k = 1) {
  P.solid(b, [P.ell(x, y, 5 * k, 2.4 * k)], lump, { k: 1, ambient: 0.35 });
  const fingers = [];
  for (let i = 0; i < 3; i++) fingers.push(P.cap(x + (2.5 + i * 0.4) * k, y - (1.8 - i * 1.6) * k, x + (5 + i * 0.6) * k, y - (3 - i * 1.6) * k, 1.4 * k, 1.2 * k));
  P.solid(b, fingers, lump, { k: 0.6, ambient: 0.3 });
  for (const [dx, dy, c] of [[-1, -5, 2], [-1, -4, 1], [-2, -5, 1], [0, -5, 1], [-1, -6, 1], [1, -9, 1], [2, -11, 0]])
    b.pset(Math.round(x + dx * k), Math.round(y + dy * k), glow[c]);
}

/** the eyes: two cold points of light in the shadow of the face */
function lights(b, xs, y) {
  for (const ex of xs) {
    b.pset(ex, y, glow[2]);
    b.pset(ex + 1, y, glow[1]);
    b.pset(ex, y + 1, glow[0]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 48;
  // its bank: a cut face of peat below the waist, the spade's marks down it, fraying at the bottom
  for (let y = 70; y <= 91; y++)
    for (let x = cx - 22; x <= cx + 22; x++) {
      const t = (y - 70) / 20;
      const half = 13 + t * 8 + (P.noise(y * 0.3, 0, 81) - 0.5) * 2;
      if (Math.abs(x - cx) > half) continue;
      const fray = 86 + Math.floor(P.noise(x * 0.7, 1, 82) ** 1.4 * 9) - (Math.abs(x - cx) > half - 3 ? 3 : 0);
      if (y > fray) continue;
      const col = Math.floor((x - cx + 22) / 7);
      const edge = (x - cx + 22) % 7 === 0;
      const v = 0.6 - (x - cx) / 40 - t * 0.35 + (P.noise(x * 0.15, y * 0.8, 83 + col) - 0.5) * 0.4;
      b.pset(x, y, edge && y < fray - 2 ? peat[1] : y >= fray - 1 ? peat[1] : peat[1 + P.band(clamp(v), 3, x, y, 0.25)]);
    }
  // the body: a narrow waist up to a broad chest and shoulders
  P.solid(
    b,
    [P.ell(cx, 60, 15, 14), P.ell(cx, 71, 12, 6), P.ell(cx - 12, 50, 10, 6.5), P.ell(cx + 12, 50, 10, 6.5), P.ell(cx, 49, 9, 6)],
    lump,
    { k: 2.2, ambient: 0.3 },
  );
  texture(b, 31, { glints: 0.3 });
  turfCap(b, cx - 22, cx + 22, 3, 7);
  hollowChest(b, cx, 60, 8, 10);
  roots(b, [[cx - 4, 51, 12, 0.7], [cx + 4, 51, 10, 0.9], [cx - 1, 50, 6, 0.6], [cx + 2, 51, 4, 0.5]]);
  // the long sod arms, down to the ground
  sod(b, [cx - 20, 50], [cx - 26, 66], 9, [3, -3], { seed: 1 });
  sod(b, [cx - 26, 66], [cx - 29, 81], 8, [3, -3], { seed: 2 });
  sod(b, [cx - 29, 81], [cx - 30, 90], 7, [3, -3], { seed: 3 });
  sod(b, [cx + 20, 50], [cx + 26, 64], 9, [-3, -3], { seed: 4 });
  sod(b, [cx + 26, 64], [cx + 34, 74], 8, [-3, -3], { seed: 5 });
  lightHand(b, cx + 38, 76, 1.1);
  // the head, small and sunk between the shoulders, the face in shadow
  const h = new P.Buf(S, S);
  P.solid(h, [P.ell(cx, 42, 7.5, 7)], lump, { k: 1.4, ambient: 0.2, dark: 0.75 });
  for (let y = 41; y <= 47; y++) for (let x = cx - 5; x <= cx + 5; x++) if (h.get(x, y) >>> 24 && Math.hypot((x - cx) / 5.5, (y - 45) / 4) < 1) h.pset(x, y, peat[0]);
  lights(h, [cx - 3, cx + 2], 43);
  over(b, h);
  // the hair: cotton grass out of its crown, hanging long down over its shoulders, the back ones first
  mane(b, cx, 36, [
    [-7, -17, 15, 2.6],
    [7, 18, 13, 2.6],
    [-5, -13, 10, 2.8],
    [5, 14, 12, 2.8],
    [-6, -21, 18, 2.2],
    [6, 21, 17, 2.2],
    [-3, -9, 4, 2.6],
    [3, 10, 5, 2.6],
  ]);
  for (let x = cx - 4; x <= cx + 4; x++) for (let y = 34; y <= 36; y++) if (Math.abs(x - cx) + (36 - y) * 2 < 6) b.pset(x, y, turf[1 + ((x + y) & 1)]);
  return P.selout(b, peat[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  const cx = 32;
  // from behind and above: the broad turfed shoulders, the long hair down its back, the sod arms, and
  // the hollow through it, the glow showing in its back
  for (let y = 48; y <= 64; y++)
    for (let x = cx - 18; x <= cx + 18; x++) {
      const t = (y - 48) / 16;
      if (Math.abs(x - cx) > 12 + t * 6) continue;
      const v = 0.55 - (x - cx) / 36 - t * 0.3 + (P.noise(x * 0.15, y * 0.8, 91 + Math.floor((x - cx + 18) / 6)) - 0.5) * 0.4;
      b.pset(x, y, (x - cx + 18) % 6 === 0 ? peat[1] : peat[1 + P.band(clamp(v), 3, x, y, 0.25)]);
    }
  P.solid(b, [P.ell(cx, 38, 15, 14), P.ell(cx - 12, 26, 10, 7), P.ell(cx + 12, 26, 10, 7), P.ell(cx, 27, 10, 7)], lump, { k: 2.2, ambient: 0.3 });
  texture(b, 37, { glints: 0.3 });
  turfCap(b, cx - 22, cx + 22, 4, 9);
  hollowChest(b, cx, 40, 5.5, 7);
  roots(b, [[cx - 3, 33, 9, 0.6], [cx + 3, 34, 7, 0.8], [cx, 33, 4, 0.5]]);
  sod(b, [cx - 21, 26], [cx - 26, 42], 9, [3, -3], { seed: 6 });
  sod(b, [cx - 26, 42], [cx - 28, 56], 8, [3, -3], { seed: 7 });
  sod(b, [cx + 21, 26], [cx + 26, 40], 9, [-3, -3], { seed: 8 });
  sod(b, [cx + 26, 40], [cx + 28, 52], 8, [-3, -3], { seed: 9 });
  P.solid(b, [P.ell(cx, 18, 7.5, 6.5)], lump, { k: 1.4, ambient: 0.3 });
  // the hair from behind: long locks from all over its crown, down over the back of its head and its shoulders
  for (const [rx, dx, fall, r, long] of [
    [-6, -16, 8, 2.6, 4],
    [6, 16, 8, 2.6, 4.2],
    [-4, -9, 4, 3, 5],
    [4, 10, 4, 3, 5.4],
    [-2, -3, 1, 3.2, 6],
    [2, 4, 1, 3.2, 5.6],
    [0, 0, 0, 3.4, 6.4],
  ])
    droop(b, cx + rx, 11, dx - rx, 1, fall, r, long);
  return P.selout(b, peat[2], O);
}

module.exports = { bogwarden: front(), bogwardenBack: back(), glow };
