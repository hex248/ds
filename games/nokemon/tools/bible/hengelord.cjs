// hengelord (#35, cairnstack's evolution), 96x96, three-quarters on and from a little above: a ring
// of seven standing stones walking as one body, low and wide, the far stones small and high, the near
// ones big and low, all leaning in a little like something hunched. two lintels, one each side. the
// same gritstone as the line, the lichen only in touches now. the front stone is missing: through the
// gap, in the dark inside the ring, stands its heart, a little cairn as it once was, with the line's
// pale eyes in its gap. the two front stones have stubby pebble toes, one lifted mid-step. from
// behind: down into the ring, the heart staring back over the near stones, the gap at the far side.
const { P, RAMPS: R } = require("./palette.cjs");
const { grit, stone, gap, eye, pebble } = require("./cairnlet.cjs");
const S = 96;
const O = R.outline[0];

/** eight places round an ellipse, a = pi/2 nearest us, less the missing one; each leans in towards the middle */
function ring({ cx, cy, rx, ry, missing, hMin, hMax, wMin, wMax, seed }) {
  const out = [];
  for (let i = 0; i < 8; i++) {
    if (i === missing) continue;
    const a = Math.PI / 2 + (i / 8) * Math.PI * 2;
    const near = (Math.sin(a) + 1) / 2;
    out.push({
      i,
      a,
      near,
      gx: cx + Math.cos(a) * rx,
      gy: cy + Math.sin(a) * ry,
      h: hMin + (hMax - hMin) * near + (P.hash(i, 1, seed) - 0.5) * 3,
      w: wMin + (wMax - wMin) * near,
      lean: -Math.cos(a) * 0.16 + (P.hash(i, 3, seed) - 0.5) * 0.06,
      lift: 0,
    });
  }
  return out;
}

function standing(b, s, seed) {
  const gy = s.gy - s.lift;
  stone(b, {
    x: s.gx + Math.sin(s.lean) * s.h * 0.5,
    y: gy - s.h / 2,
    rx: s.w,
    ry: s.h / 2 + 1.5,
    rot: s.lean,
    p: 3.4,
    taper: 0.22,
    seed: seed + s.i * 13,
    lichen: 0.12,
    cracks: P.hash(s.i, 4, seed) > 0.5 ? 1 : 0,
    dark: (1 - s.near) * 0.12,
    floor: gy,
  });
}

/** stubby pebble toes under a stone's foot */
function toes(b, s, seed) {
  const gy = s.gy - s.lift;
  pebble(b, s.gx - s.w * 0.55, gy + 1.5, s.w * 0.5, seed);
  pebble(b, s.gx + s.w * 0.6, gy + 1.5, s.w * 0.45, seed + 1);
}

const topOf = (s) => [s.gx + Math.sin(s.lean) * s.h, s.gy - s.lift - s.h];

function lintel(b, s0, s1, seed) {
  const [x0, y0] = topOf(s0), [x1, y1] = topOf(s1);
  stone(b, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 1, rx: Math.hypot(x1 - x0, y1 - y0) / 2 + 3, ry: 2.6 + s0.near * 1.5, rot: Math.atan2(y1 - y0, x1 - x0), p: 3.2, seed, lichen: 0.25, cracks: 0 });
}

/** the little cairn at its heart, three stones as it once was, its eyes in the gap under the capstone */
function heart(b, x, y, k, look) {
  stone(b, { x, y: y - 3 * k, rx: 7.5 * k, ry: 3.6 * k, p: 3, seed: 301, lichen: 0.4, cracks: 0 });
  gap(b, x + 1, y - 6.5 * k, 5.5 * k, 1.6 * k);
  stone(b, { x: x - 1, y: y - 9.5 * k, rx: 6 * k, ry: 3.2 * k, rot: -0.1, p: 2.4, seed: 302, lichen: 0.5, cracks: 0 });
  gap(b, x, y - 14 * k, 5.5 * k, 2.4 * k);
  stone(b, { x: x + 0.5, y: y - 18 * k, rx: 4.5 * k, ry: 3 * k, rot: 0.15, p: 2.3, seed: 303, lichen: 0.8, cracks: 0 });
  const ey = Math.round(y - 14 * k);
  eye(b, Math.round(x - 1 - 3 * k), ey, look);
  eye(b, Math.round(x + 1 + k), ey, look);
}

/** the dark inside the ring */
function hollow(b, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) b.pset(x, y, O);
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 48, cy = 71;
  const stones = ring({ cx, cy, rx: 39, ry: 14, missing: 0, hMin: 18, hMax: 30, wMin: 4.6, wMax: 7.4, seed: 5 });
  const byI = Object.fromEntries(stones.map((s) => [s.i, s]));
  // the near right one lifted mid-step; the far one stepped aside, so it doesn't stand over the heart
  byI[7].lift = 3;
  byI[4].gx += 9;
  byI[4].h -= 2;
  hollow(b, cx, cy, 35, 12.5);
  const sorted = stones.slice().sort((p, q) => p.gy - q.gy);
  for (const s of sorted.filter((s) => s.near < 0.5)) standing(b, s, 11);
  lintel(b, byI[2], byI[3], 403);
  lintel(b, byI[5], byI[6], 405);
  // the heart, looking out through the gap
  heart(b, cx, cy + 11, 1.4, -1);
  for (const s of sorted.filter((s) => s.near >= 0.5)) {
    if (s.near > 0.8) toes(b, s, 700 + s.i * 3);
    standing(b, s, 11);
  }
  return P.selout(b, grit[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: down into the ring, the near stones big at the bottom, the heart staring
  // back over them, the gap at the far side under no lintel
  const cx = 32, cy = 41;
  const stones = ring({ cx, cy, rx: 27, ry: 16, missing: 4, hMin: 15, hMax: 21, wMin: 3.6, wMax: 5.4, seed: 9 });
  const byI = Object.fromEntries(stones.map((s) => [s.i, s]));
  hollow(b, cx, cy, 25, 14.5);
  const sorted = stones.slice().sort((p, q) => p.gy - q.gy);
  for (const s of sorted.filter((s) => s.near < 0.5)) standing(b, s, 21);
  lintel(b, byI[2], byI[3], 602);
  lintel(b, byI[5], byI[6], 605);
  heart(b, cx, cy + 1, 1.05, 0);
  for (const s of sorted.filter((s) => s.near >= 0.5)) standing(b, s, 21);
  return P.selout(b, grit[1], O);
}

module.exports = { hengelord: front(), hengelordBack: back() };
