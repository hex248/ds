// palowl (#13), 96x96, head-on: a round barn owlet, one soft pear of cream down with no neck, tufts
// of down breaking its outline, stubby buff wings tucked against its sides and a buff cap over its
// crown. the subtraction: its heart-shaped face disc is a blank, shallow dish, with no eyes at all
// (until it blinks), only a tiny beak. the back: its head turned over its shoulder, the blank face
// showing at the side.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

// shared with ghowl
const down = P.hueRamp(4, { hue: 42, shift: 22, sat: 0.18, satDrop: 0.2, light: [0.46, 0.9] }).map(snap);
const buff = P.hueRamp(4, { hue: 32, shift: 18, sat: 0.36, satDrop: 0.25, light: [0.22, 0.66] }).map(snap);
// the owlet's own down, a longer ramp for softer shading
const cream = P.hueRamp(5, { hue: 42, shift: 24, sat: 0.18, satDrop: 0.2, light: [0.4, 0.92] }).map(snap);
const toe = P.hueRamp(2, { hue: 350, shift: 10, sat: 0.2, satDrop: 0.1, light: [0.5, 0.68] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));
const L = [-0.55, -0.65, 0.52];

/** the heart-shaped face disc: two lobes at the brow, a shallow notch between, narrowing to the chin */
function inHeart(x, y, cx, cy, w, h) {
  const u = Math.abs(x - cx) / w;
  const v = (y - cy) / h;
  if (u > 1) return false;
  const top = -1 + 0.6 * (u - 0.5) ** 2;
  const bot = 1 - 1.25 * u ** 1.6;
  return v >= top && v <= bot;
}

/** a face drawn head-on at x = 32 in t, turned three-quarters onto b: squashed across to w (of full), clipped to the head */
function turned(b, t, cx, w, full) {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const sx = Math.round(32 + ((x - cx) * full) / w);
      const p = sx >= 0 && sx < t.w ? t.get(sx, y) : 0;
      if (p >>> 24 && b.get(x, y) >>> 24) b.pset(x, y, p);
    }
}

/** lambert light on an ellipsoid's surface at (dx, dy), each in -1..1 */
function lit(dx, dy, amb = 0.3) {
  const nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
  return amb + (1 - amb) * Math.max(0, L[0] * dx + L[1] * dy + L[2] * nz);
}

/**
 * the owlet: one soft pear of down, narrower at the crown, a ragged fluffy edge and tufts sticking
 * out; shaded on the cream ramp with a buff cap over the crown down to `cap`
 */
function owlet(b, { cx, cy, rx, ry, cap, tufts, seed }) {
  const inside = (x, y) => {
    const dy = (y - cy) / ry;
    const w = rx * (0.96 + 0.08 * dy);
    const fluff = (P.noise(Math.atan2(y - cy, x - cx) * 6, 0, seed) - 0.5) * 0.08;
    return ((x - cx) / w) ** 2 + dy * dy <= 1 + fluff;
  };
  for (let y = cy - ry - 2; y <= cy + ry + 2; y++)
    for (let x = cx - rx - 3; x <= cx + rx + 3; x++) {
      if (!inside(x, y)) continue;
      const dx = clamp(((x - cx) / rx + 1) / 2) * 2 - 1;
      const dy = (y - cy) / ry;
      const v = lit(dx * 0.95, dy * 0.8, 0.5);
      const edge = cap(x);
      if (y < edge) b.pset(x, y, buff[P.band(clamp(v * 1.05 - 0.05), 3, x, y, 0.35) + 1]);
      else b.pset(x, y, cream[P.band(clamp(v), 5, x, y, 0.3)]);
    }
  // tufts: little wedges of down breaking the outline, in the colour of the down where they grow
  for (const [x, y, ex, ey] of tufts) {
    const n = Math.max(Math.abs(ex), Math.abs(ey));
    const col = b.get(x, y) >>> 24 ? b.get(x, y) : cream[2];
    for (let k = 0; k <= n; k++) {
      const px = Math.round(x + (ex * k) / n);
      const py = Math.round(y + (ey * k) / n);
      const half = Math.round(((n - k) / n) * 1.5);
      for (let j = -half; j <= half; j++) b.pset(px + (Math.abs(ey) >= Math.abs(ex) ? j : 0), py + (Math.abs(ey) >= Math.abs(ex) ? 0 : j), col);
    }
  }
}

/** a stubby wing tucked against the side, its outer edge just over the body's outline, faintly barred */
function tucked(b, x, y, rx, ry, s) {
  for (let yy = y - ry; yy <= y + ry; yy++)
    for (let xx = x - rx; xx <= x + rx; xx++) {
      const dx = (xx - x) / rx;
      const dy = (yy - y) / ry;
      // a teardrop: rounded at the shoulder, pointed at the tip
      const w = dy < 0 ? 1 : 1 - dy * 0.6;
      if ((dx / w) ** 2 + dy * dy > 1) continue;
      let c = buff[P.band(clamp(lit(dx * 0.8, dy * 0.8, 0.35) + (s < 0 ? 0.1 : -0.05)), 3, xx, yy, 0.35) + 1];
      if (Math.abs(dy - 0.3) < 0.06 && Math.abs(dx) < 0.5) c = buff[1];
      b.pset(xx, yy, c);
    }
}

/** palowl's disc: the same heart as ghowl's, but softer, its brow lobes rounder and its sides curving in */
function inDisc(x, y, cx, cy, w, h) {
  const u = Math.abs(x - cx) / w;
  const v = (y - cy) / h;
  if (u > 1) return false;
  return v >= -1 + 0.25 * (1 - Math.sin(Math.PI * u)) + 0.7 * u ** 4 && v <= 1 - 1.2 * u ** 1.6;
}

/** the blank face: a shallow dish, a faint shadow inside the rim at the top, lightest in the middle */
function blankDisc(b, cx, cy, w, h) {
  for (let y = cy - h - 2; y <= cy + h + 2; y++)
    for (let x = cx - w - 2; x <= cx + w + 2; x++) {
      if (!inDisc(x, y, cx, cy, w, h)) continue;
      if (!inDisc(x, y, cx, cy, w - 1.2, h - 1.2)) {
        b.pset(x, y, x > cx + w * 0.3 && y > cy ? buff[1] : buff[2]);
        continue;
      }
      // concave: a faint shadow under the upper rim (the brow) and down the right, pale in the middle
      const brow = !inDisc(x, y + 2, cx, cy, w - 1.2, h - 1.2);
      const right = !inDisc(x + 2, y, cx, cy, w - 1.2, h - 1.2) && x > cx;
      const v = brow ? 0.1 : right ? 0.45 : 0.95 - Math.hypot((x - cx + 1) / w, (y - cy - 1) / h) * 0.4;
      b.pset(x, y, cream[P.band(clamp(v), 3, x, y, 0.15) + 2]);
    }
}

function front() {
  const b = new P.Buf(S, S);
  // feet first, pink-grey toes peeking out from the down
  for (const s of [-1, 1])
    for (const c of [-1, 0, 1]) {
      const x = 48 + s * 6 + c * 2;
      b.pset(x, 83, toe[1]);
      b.pset(x, 84, toe[c === s ? 0 : 1]);
      b.pset(x, 85, toe[0]);
    }
  owlet(b, {
    cx: 48,
    cy: 66,
    rx: 17,
    ry: 19,
    seed: 71,
    cap: (x) => 46 + 10 * Math.sqrt(Math.max(0, 1 - ((x - 48) / 15) ** 2)),
    tufts: [
      [44, 48, -1, -2],
      [48, 47, 0, -2],
      [52, 48, 1, -2],
      [33, 79, -2, 2],
      [63, 79, 2, 2],
    ],
  });
  tucked(b, 35, 71, 5, 9, -1);
  tucked(b, 61, 71, 5, 9, 1);
  // speckles in the down of its chest
  for (const [x, y] of [
    [43, 74],
    [48, 77],
    [53, 74],
    [45, 80],
    [51, 80],
  ])
    b.pset(x, y, buff[2]);
  // the face: blank, and a tiny beak
  blankDisc(b, 48, 61, 12, 10);
  for (const [x, y, c] of [
    [47, 65, 1],
    [48, 65, 1],
    [48, 66, 0],
  ])
    b.pset(x, y, toe[c]);
  return P.selout(b, cream[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the same pear of down, buff over the back of its head and shoulders, the
  // wings tucked at its sides, and the head turned over its shoulder so its blank face shows on the left
  owlet(b, {
    cx: 32,
    cy: 40,
    rx: 23,
    ry: 26,
    seed: 74,
    cap: (x) => 40 + ((x - 32) / 20) ** 2 * 8,
    tufts: [
      [29, 15, -1, -3],
      [35, 15, 1, -3],
      [9, 52, -2, 2],
      [55, 52, 2, 2],
    ],
  });
  const t = new P.Buf(64, 64);
  blankDisc(t, 32, 30, 11, 10);
  turned(b, t, 19, 8, 11);
  tucked(b, 12, 48, 6, 12, -1);
  tucked(b, 52, 48, 6, 12, 1);
  for (const [x, y] of [
    [38, 20],
    [44, 25],
    [36, 29],
    [46, 33],
    [40, 36],
    [30, 37],
  ])
    b.pset(x, y, cream[4]);
  return P.selout(b, cream[1], O);
}

module.exports = { palowl: front(), palowlBack: back(), down, buff, inHeart, turned };
