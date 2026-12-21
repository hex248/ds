// selpup (#42), 96x96, three-quarters on: a round white seal pup lying on its belly on the rocks, its
// big head raised and turned to you, a fat soft body tapering back to fanned rear flippers, a stubby
// fore flipper on the ground. all fluff: a cool white with a grey-blue shadow, ragged at its edges.
// a dark ring round each eye, as pups have; but the eyes inside them are a person's: almond-shaped,
// whites showing, a hazel iris, lids and a crease. from behind, it has turned its head to look back
// over its shoulder at you with one of them.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const hexes = (list) =>
  list.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  });
// the line's colours: the pup's cool white fur, the grown seal's grey coat, the dapples that darken
// it, and the eyes' hazel iris and the warm pink of a lid, a lip and what shows under the coat
const FUR = hexes(["#4e5a74", "#7a8aa2", "#a6b6c2", "#cfdad8", "#eff1e6"]);
const IRIS = hexes(["#4a3022", "#86623e"]);
const PINK = hexes(["#9a6266", "#c8968a"]);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** fill whatever the test says with whatever the shade says */
function fill(b, x0, y0, x1, y1, inside, shade) {
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x, y)) b.pset(x, y, shade(x, y));
}

/**
 * a body of blended shapes lit from the top left, banded into `ramp`; `gain`/`bias` push the light,
 * and `mod(x, y, i)` may move a pixel's tone (dapples, creases)
 */
function form(b, prims, ramp, { k = 1.4, gain = 1, bias = 0, strip = 0.28, ambient = 0.2, mod } = {}) {
  const n = 16;
  const marks = Array.from({ length: n }, (_, i) => [i + 1, 0, 0]);
  const t = new P.Buf(b.w, b.h);
  P.solid(t, prims, marks, { k, ambient });
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const p = t.get(x, y);
      if (!(p >>> 24)) continue;
      const v = (P.unpack(p)[0] - 1) / (n - 1);
      let i = P.band(clamp(v * gain + bias), ramp.length, x, y, strip);
      if (mod) i = mod(x, y, i);
      b.pset(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, i))]);
    }
}

/** fluff: a ragged fringe of the colour next door round what's drawn in the box, twice over */
function fluff(b, x0, y0, x1, y1, seed = 0, amt = 0.35) {
  const add = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (b.get(x, y) >>> 24) continue;
      const n = [b.get(x + 1, y), b.get(x - 1, y), b.get(x, y + 1)].find((c) => c >>> 24);
      // in soft clumps rather than single hairs
      if (n && n !== O && P.noise(x * 0.5, y * 0.5, 71 + seed) < amt) add.push([x, y, n]);
    }
  for (const [x, y, c] of add) b.pset(x, y, c);
}

/** a tuft of fur: soft little curls of a lit tip over a shadowed underside, scattered over the box */
function tufts(b, ramp, x0, y0, x1, y1, seed = 0, density = 0.08) {
  const marks = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = ramp.indexOf(b.get(x, y)), j = ramp.indexOf(b.get(x, y + 1));
      if (P.hash(x, y, 91 + seed) < density && i > 0 && i < ramp.length - 1 && j > 0) marks.push([x, y, i, j]);
    }
  for (const [x, y, i, j] of marks) {
    b.pset(x, y + 1, ramp[j - 1]);
    b.pset(x, y, ramp[i + 1]);
  }
}

/** stamp a template: each character looks itself up in `ink`, spaces are left alone */
function stamp(b, x0, y0, rows, ink, flip = false) {
  rows.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== " " && b.pset(flip ? x0 + row.length - 1 - dx : x0 + dx, y0 + dy, ink[ch])));
}

// a person's eye, looking straight out: a crease, a heavy upper lid, the whites, a hazel iris with a
// glint and a pupil, a pink lower lid. `ring` is the dark round the eye that seals have
const EYE = {
  big: [
    "   rrrrr   ",
    "  rsssssr  ",
    " rOOOOOOOr ",
    "rOwwIgIwwOr",
    "rlWWiPiWWlr",
    " rllWWWllr ",
    "  rrrrrrr  ",
  ],
  small: [
    "  rrrr  ",
    " rssssr ",
    "rOOOOOOr",
    "rwIgIwOr",
    "rWiPiWlr",
    " rlllllr",
    "  rrrrr ",
  ],
  // half shut: a heavier lid, the iris cut across the top
  heavy: [
    "   rrrrr   ",
    "  rsssssr  ",
    " rOOOOOOOr ",
    "rOOOOOOOOOr",
    "rlwwIgIwwlr",
    " rlWiPiWlr ",
    "  rrllllr  ",
  ],
  heavySmall: [
    "  rrrr  ",
    " rssssr ",
    "rOOOOOOr",
    "rOOOOOOr",
    "rwIgIwlr",
    " rlWiPlr",
    "  rrrrr ",
  ],
};
function eye(b, x, y, kind, { ring, crease, flip = false } = {}) {
  const ink = { r: ring, s: crease, O, w: FUR[3], W: FUR[4], I: IRIS[0], i: IRIS[1], g: FUR[4], P: O, l: PINK[1] };
  stamp(b, x, y, EYE[kind], ink, flip);
}

function front() {
  const b = new P.Buf(S, S);
  // the rear flippers, fanned behind, and the far fore flipper
  for (const [x1, y1, r] of [[77, 75, 3], [79, 82, 3.4]]) form(b, [P.cap(66, 80, x1, y1, 3.4, r)], FUR, { k: 1, bias: -0.1 });
  form(b, [P.ell(55, 86, 5, 2.6, 0.3)], FUR, { k: 1, bias: -0.2 });
  // the body: a fat round loaf, the head big and round on the front of it, raised
  form(b, [P.ell(57, 78, 13, 10, -0.15), P.ell(46, 78, 12, 11), P.ell(37, 66, 13.5, 12.5), P.ell(34, 74, 9, 7)], FUR, {
    k: 2.4,
    gain: 1.15,
    bias: -0.1,
  });
  fluff(b, 18, 50, 90, 90, 1);
  tufts(b, FUR, 30, 56, 80, 88, 2, 0.06);
  // the near fore flipper, a stubby paddle flat on the rock
  form(b, [P.ell(31, 86, 6.5, 3, -0.35)], FUR, { k: 1.2 });
  for (const x of [26, 28, 30]) b.pset(x, 88 - Math.round((x - 26) * 0.3), FUR[1]);
  // the face, turned to you: the eyes, a small dark nose, a pink mouth, whisker pads
  eye(b, 25, 60, "big", { ring: FUR[1], crease: FUR[2] });
  eye(b, 39, 60, "small", { ring: FUR[1], crease: FUR[2] });
  stamp(b, 32, 68, [" OO ", "OOOO", " O  "], { O });
  b.pset(32, 68, FUR[1]);
  stamp(b, 30, 71, ["l    l", " llll "], { l: PINK[0] });
  for (const [x, y] of [[27, 70], [28, 72], [38, 70], [37, 72]]) b.pset(x, y, FUR[1]);
  return P.selout(b, FUR[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: lying away from you up the frame to the right, towards the foe, the rear
  // flippers splayed at you, its head turned back over its shoulder to look at you with a person's eye
  for (const [x1, y1] of [[3, 58], [7, 64]]) form(b, [P.cap(14, 56, x1, y1, 3.4, 3.6)], FUR, { k: 1, bias: -0.08 });
  form(b, [P.ell(55, 46, 7, 3, 0.5)], FUR, { k: 1, bias: -0.05 });
  form(b, [P.ell(27, 50, 17, 11, -0.35), P.ell(38, 39, 15, 12, -0.5), P.ell(17, 56, 8, 6, -0.3)], FUR, { k: 2.6, gain: 1.1, bias: -0.08 });
  form(b, [P.ell(34, 56, 6, 3, 0.2)], FUR, { k: 1, bias: -0.15 });
  // the head, turned back: the round of its skull, its muzzle towards you
  form(b, [P.ell(44, 21, 12.5, 11), P.ell(35, 27, 7, 6)], FUR, { k: 2.2, gain: 1.05, bias: -0.04 });
  fluff(b, 0, 4, 63, 63, 3);
  tufts(b, FUR, 10, 10, 58, 60, 4, 0.06);
  eye(b, 34, 15, "big", { ring: FUR[1], crease: FUR[2] });
  stamp(b, 29, 26, [" OO", "OOO", "O  "], { O });
  for (const [x, y] of [[32, 30], [33, 30], [34, 29]]) b.pset(x, y, PINK[0]);
  return P.selout(b, FUR[1], O);
}

module.exports = { selpup: front(), selpupBack: back(), FUR, IRIS, PINK, hexes, fill, form, fluff, tufts, stamp, eye, EYE };
