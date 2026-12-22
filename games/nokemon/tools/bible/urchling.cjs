// urchling (#21), 96x96, three-quarters on: a small hedgehog whose spines are gorse, a round coat of
// dark bottle-green needles in clumps, swept back off a rose-buff face with a pointed snout, a black
// nose and beady eyes. a few tight yellow buds in the coat. stuck on its spines, things it doesn't
// remember picking up: an old brass key, a letter and a child's red shoe.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const gorse = P.hueRamp(5, { hue: 150, shift: 40, sat: 0.36, satDrop: 0.25, light: [0.08, 0.44] }).map(snap);
const skin = P.hueRamp(4, { hue: 16, shift: 20, sat: 0.34, satDrop: 0.25, light: [0.22, 0.68] }).map(snap);
const bloom = P.hueRamp(3, { hue: 48, shift: 14, sat: 0.82, satDrop: 0.2, light: [0.4, 0.74] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const LIGHT = norm([-0.55, -0.65, 0.52]);

/**
 * one clump of needles: a tapering wedge from its root along a screen direction, its lit side and
 * tip a tone up, its root a tone down; `tone` is the clump's shade on the ramp
 */
function spike(b, x, y, dx, dy, len, w, tone, ramp = gorse) {
  const px = -dy, py = dx;
  const litSide = Math.sign(px * LIGHT[0] + py * LIGHT[1]) || 1;
  for (let t = 0; t <= len; t += 0.3) {
    const f = t / len;
    const half = (w / 2) * (1 - f);
    for (let s = -half; s <= half + 0.01; s += 0.3) {
      let i = tone + (f > 0.62 ? 1 : f < 0.18 ? -1 : 0) + (s * litSide > half * 0.25 && half > 0.6 ? 1 : 0);
      i = Math.max(0, Math.min(ramp.length - 1, i));
      b.pset(Math.round(x + dx * t + px * s), Math.round(y + dy * t + py * s), ramp[i]);
    }
  }
}

/** evenly spread points on the unit sphere, jittered */
function sphere(n, seed) {
  const rng = P.rng(seed);
  const pts = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2 + (rng() - 0.5) * (1.2 / n);
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * ga + (rng() - 0.5) * 0.5;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r, rng()]);
  }
  return pts;
}

/**
 * a coat of gorse over an ellipsoid (x right, y down, z towards us): clumps rooted over its surface
 * where `keep(u)` says, swept along `sweep`, drawn far to near so the near ones lie over the rest.
 * the body under them is a darker solid, so the gaps between clumps read as depth. `buds(u, r)`
 * returns a flower size to dot on a clump's tip, or null; `bias(x, y)` lightens or darkens clumps by
 * where they are on the whole figure. returns the tips.
 */
function coat(b, { cx, cy, rx, ry, rz, n, len, w, sweep, keep = () => true, seed = 1, buds = () => null, base = true, bias = () => 0 }) {
  if (base) P.solid(b, [P.ell(cx, cy, rx * 0.96, ry * 0.94)], [gorse[0], gorse[0], gorse[1], gorse[2]], { k: 1.6 });
  const clumps = [];
  for (const [ux, uy, uz, r] of sphere(n, seed)) {
    if (uz < -0.25 || !keep([ux, uy, uz], r)) continue;
    const nrm = norm([ux / rx, uy / ry, uz / rz]);
    const d = norm([nrm[0] + sweep[0], nrm[1] + sweep[1], nrm[2] + sweep[2]]);
    const lit = nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1] + nrm[2] * LIGHT[2];
    clumps.push({ x: cx + ux * rx * 0.92, y: cy + uy * ry * 0.92, z: uz * rz, d, lit, r, u: [ux, uy, uz] });
  }
  clumps.sort((p, q) => p.z - q.z);
  const tips = [];
  for (const c of clumps) {
    const sl = Math.hypot(c.d[0], c.d[1]) || 1;
    const l = len * (0.8 + c.r * 0.45) * Math.max(0.45, sl);
    const v = clamp(0.36 + c.lit * 0.62 + (c.r - 0.5) * 0.18 + bias(c.x, c.y));
    const tone = Math.max(1, Math.min(3, Math.round(v * 3.4)));
    spike(b, c.x, c.y, c.d[0] / sl, c.d[1] / sl, l, w * (0.85 + c.r * 0.3), tone);
    const tx = Math.round(c.x + (c.d[0] / sl) * l * 0.8), ty = Math.round(c.y + (c.d[1] / sl) * l * 0.8);
    tips.push({ x: tx, y: ty, z: c.z, lit: c.lit });
    const f = buds(c.u, c.r);
    if (f) flower(b, tx, ty, c.lit, f);
  }
  return tips;
}

/** a gorse flower: a little pea-flower of yellow, lit on its top left, a dark eye under it */
function flower(b, x, y, lit, size = 1) {
  const hi = lit > 0.15 ? 2 : 1;
  if (size === "bud") {
    b.pset(x, y, bloom[2]);
    return;
  }
  b.pset(x, y - 1, bloom[hi]);
  b.pset(x - 1, y, bloom[hi]);
  b.pset(x, y, bloom[2]);
  b.pset(x + 1, y, bloom[1]);
  b.pset(x, y + 1, bloom[0]);
  if (size > 1) {
    b.pset(x + 1, y - 1, bloom[hi]);
    b.pset(x + 1, y + 1, bloom[0]);
    b.pset(x - 1, y + 1, bloom[1]);
  }
}

/** a pixel-by-pixel fill over a box: `inside(x, y)` and `colour(x, y)` */
function fill(b, x0, y0, x1, y1, inside, colour) {
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x, y)) b.pset(x, y, colour(x, y));
}

/** a beady eye: glossy black, a glint up on its left */
function bead(b, x, y, r = 1.6) {
  fill(b, x - 4, y - 4, x + 4, y + 4, (xx, yy) => Math.hypot(xx - x + 0.5, (yy - y + 0.5) * 0.8) <= r, () => O);
  b.pset(x - Math.round(r * 0.5), y - Math.round(r * 0.7), R.fog[2]);
}

/** an old key: a round bow, a shaft and its bit, from (x, y) along angle a */
function key(b, x, y, a, l = 7, ramp = [skin[1], skin[3]]) {
  const c = Math.cos(a), s = Math.sin(a);
  fill(b, x - 3, y - 3, x + 3, y + 3, (xx, yy) => Math.abs(Math.hypot(xx - x, yy - y) - 1.8) < 0.75, (xx, yy) => (xx - x + yy - y < 0 ? ramp[1] : ramp[0]));
  for (let k = 2.5; k <= l; k += 0.5) b.pset(Math.round(x + c * k), Math.round(y + s * k), ramp[k < l - 2 ? 1 : 0]);
  for (const k of [l - 0.5, l - 2]) for (let j = 1; j <= 2; j++) b.pset(Math.round(x + c * k - s * j), Math.round(y + s * k + c * j), ramp[0]);
}

/** a letter: a pale envelope tipped at angle a, its flap's crease, a corner torn by the spine through it */
function letter(b, x, y, w, h, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const local = (xx, yy) => [(xx - x) * c + (yy - y) * s, -(xx - x) * s + (yy - y) * c];
  fill(
    b,
    x - w - 2,
    y - w - 2,
    x + w + 2,
    y + w + 2,
    (xx, yy) => {
      const [u, v] = local(xx, yy);
      return Math.abs(u) <= w / 2 && Math.abs(v) <= h / 2;
    },
    (xx, yy) => {
      const [u, v] = local(xx, yy);
      const flap = Math.abs(v + h / 2 - (w / 2 - Math.abs(u)) * (h / w)) < 0.6;
      return flap || v > h / 2 - 1 || u > w / 2 - 1 ? R.fog[0] : R.fog[2];
    },
  );
}

/** a little pixel sprite from rows of keys into `pal`, mirrored when `flip`; "." is clear */
function stamp(b, x, y, rows, pal, flip = false) {
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === ".") return;
      b.pset(flip ? x + row.length - 1 - i : x + i, y + j, pal[ch]);
    }),
  );
}

/** a child's shoe in profile, toe to the right: a red upper, the dark opening, a strap and its button, a pale sole */
const SHOE = [
  ".LL........",
  ".LDOOO.....",
  ".LDOOOOO...",
  "LLLLLOOSL..",
  "LLHLLLLWLL.",
  "DLLLLLLSLLL",
  "DDDDDDDDDDD",
  ".WWWWWWWWW.",
];
const shoe = (b, x, y, flip = false) =>
  stamp(b, x - 5, y - 4, SHOE, { L: R.shoe[1], D: R.shoe[0], O, S: O, H: R.fog[2], W: R.fog[2] }, flip);

/** the face, three-quarters on: a round head, a pointed snout to the left, black nose, beady eye, small ear */
function face(b, { x, y, r, snout, ear = true }) {
  const [sx, sy] = snout;
  P.solid(b, [P.ell(x, y, r, r * 0.88), P.cap(x - r * 0.3, y + r * 0.2, sx, sy, r * 0.6, r * 0.22)], skin, { k: 1.2 });
  if (ear) P.solid(b, [P.ell(x + r * 0.35, y - r * 0.8, r * 0.32, r * 0.3)], skin, { k: 0.8 });
  // the nose, a glossy black ball on the snout's tip
  fill(b, sx - 3, sy - 3, sx + 3, sy + 3, (xx, yy) => Math.hypot(xx - sx, yy - sy) <= r * 0.2 + 0.8, () => O);
  b.pset(Math.round(sx - 0.6), Math.round(sy - 0.8), skin[3]);
  // a mouth line back from the nose
  for (let k = 1; k <= r * 0.5; k++) b.pset(Math.round(sx + k * 0.9 + 1), Math.round(sy + 1.5 + k * 0.15), skin[0]);
}

function front() {
  const b = new P.Buf(S, S);
  // the coat's dark body, the buff underside in front of it, the feet peeping out under that
  P.solid(b, [P.ell(55, 71, 17, 12)], [gorse[0], gorse[0], gorse[1], gorse[2]], { k: 1.6 });
  P.solid(b, [P.ell(50, 81, 12, 4.5)], skin, { k: 1.2, dark: 0.85 });
  for (const [fx, fy] of [[44, 86], [66, 85], [58, 87]]) {
    P.solid(b, [P.ell(fx, fy, 3, 1.8)], skin, { k: 0.8 });
    for (const d of [-2, 0, 2]) b.pset(fx + d - 1, fy + 2, skin[0]);
  }
  coat(b, {
    cx: 55,
    cy: 71,
    rx: 18,
    ry: 13,
    rz: 15,
    n: 120,
    len: 10,
    w: 2.6,
    sweep: [1.1, -0.25, -0.4],
    keep: ([ux, uy]) => uy < 0.6 && !(ux < -0.55 && uy > -0.1),
    seed: 21,
    base: false,
    buds: (u, r) => (r > 0.88 && u[1] < 0.2 ? "bud" : null),
  });
  face(b, { x: 36, y: 77, r: 9.5, snout: [22, 81] });
  bead(b, 33, 75, 2);
  // the fringe of gorse coming down over its brow and crown
  for (const [x, y, a, l] of [[38, 67, -0.2, 8], [43, 66, -0.45, 8], [36, 69, 0.05, 7], [41, 70, -0.1, 7], [45, 71, -0.25, 7]])
    spike(b, x, y, Math.cos(a), Math.sin(a), l, 3, 2);
  // things it doesn't remember picking up, stuck on its spines: a letter, a shoe, a key
  letter(b, 50, 56, 11, 7, -0.3);
  spike(b, 49, 62, 0.3, -0.95, 9, 2.2, 3);
  spike(b, 66, 64, 0.3, -0.95, 8, 2.2, 2);
  shoe(b, 68, 57);
  key(b, 76, 63, 0.45, 10);
  spike(b, 72, 67, 0.92, -0.38, 7, 2.2, 2);
  return P.selout(b, gorse[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind, above and a little to its right: the round coat swept back towards you, the head
  // tucked in at the far end with its snout to the left, its finds held up on the spines
  P.solid(b, [P.ell(17, 30, 7, 6), P.cap(14, 31, 5, 32, 3.6, 1.5)], skin, { k: 1.1 });
  P.solid(b, [P.ell(20, 24, 2.6, 2.4)], skin, { k: 0.8 });
  for (const [x, y] of [[4, 31], [5, 31], [4, 32], [5, 32], [3, 32]]) b.pset(x, y, O);
  for (const [fx, fy] of [[16, 59], [46, 60]]) P.solid(b, [P.ell(fx, fy, 4, 2.4)], skin, { k: 0.8 });
  coat(b, {
    cx: 34,
    cy: 42,
    rx: 22,
    ry: 16,
    rz: 17,
    n: 240,
    len: 10,
    w: 3,
    sweep: [0.55, 0.3, 0.75],
    seed: 22,
    keep: ([ux, uy]) => uy < 0.7 && !(ux < -0.7 && uy < 0),
    buds: (u, r) => (r > 0.9 ? "bud" : null),
  });
  letter(b, 26, 28, 13, 9, -0.3);
  spike(b, 25, 35, -0.1, -1, 10, 2.6, 3);
  spike(b, 44, 38, 0.4, -0.92, 9, 2.6, 2);
  shoe(b, 46, 30);
  key(b, 51, 42, 0.5, 11);
  spike(b, 49, 46, 0.9, -0.4, 7, 2.4, 2);
  return P.selout(b, gorse[1], O);
}

module.exports = { urchling: front(), urchlingBack: back(), gorse, skin, bloom, spike, coat, flower, fill, bead, key, letter, shoe, stamp, face, sphere, LIGHT };
