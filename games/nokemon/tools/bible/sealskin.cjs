// sealskin (#43, selpup's evolution), 96x96, three-quarters on: a grey seal propped up on its fore
// flippers, chest to you, its body sweeping back to curled rear flippers. the fluff has gone and its
// skin hangs loose like a coat a size too big: dappled, sagging in folds round its neck and belly.
// down its chest runs a seam with horn buttons, the bottom ones done up, the top ones undone, and in
// the gap the skin parts on something pale and smooth underneath. the same person's eyes, heavier-
// lidded now. from behind, the coat is slipping off one shoulder.
const { P } = require("./palette.cjs");
const { FUR, IRIS, PINK, hexes, form, stamp, eye } = require("./selpup.cjs");
const S = 96;
const O = require("./palette.cjs").RAMPS.outline[0];

// the coat: a cool grey, navy in the shadows and lichen-warm in the light
const GREY = hexes(["#262e46", "#3c4862", "#5a687e", "#8492a0", "#b6bebc"]);
// what's underneath: pale and bloodless
const BARE = [PINK[0], PINK[1], ...hexes(["#e2c4ae"])];

/** dapples: soft dark blots on the coat, two tones down, a tone down round their edge */
const dapple = (seed, scale = 0.26, amt = 0.26) => (x, y, i) => {
  const n = P.noise(x * scale, y * scale * 1.2, seed);
  return n < amt ? i - 2 : n < amt + 0.06 ? i - 1 : i;
};

/** a fold of loose skin along a curve: a dark crease with a lit lip below it */
function fold(b, pts, ramp) {
  for (const [x, y] of pts) {
    if (!(b.get(x, y) >>> 24)) continue;
    b.pset(x, y, ramp[0]);
    if (b.get(x, y + 1) >>> 24) b.pset(x, y + 1, ramp[3]);
  }
}
const arc = (x0, x1, y, sag, tilt = 0) => {
  const out = [];
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0 || 1);
    out.push([x, Math.round(y + Math.sin(u * Math.PI) * sag + (u - 0.5) * tilt)]);
  }
  return out;
};

/** rear flippers: fans off the hips at [angle, length], a dark crease between the toes */
function flippers(b, x, y, fans, o = {}) {
  for (const [a, l] of fans) {
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    form(b, [P.cap(x, y, ex, ey, 3.2, 1.6), P.ell(x + Math.cos(a) * l * 0.8, y + Math.sin(a) * l * 0.8, 4, 2.6, a + Math.PI / 2)], GREY, { k: 1, ...o });
    for (let k = 0.6; k <= 0.95; k += 0.08) b.pset(Math.round(x + Math.cos(a) * l * k), Math.round(y + Math.sin(a) * l * k), GREY[1]);
  }
}

/** a horn button: a lit dome on a dark rim */
function button(b, x, y) {
  stamp(b, x, y, [" ii ", "iIIO", "iIIO", " OO "], { i: IRIS[1], I: IRIS[0], O });
  b.pset(x + 1, y + 1, IRIS[1]);
}

function front() {
  const b = new P.Buf(S, S);
  const coat = { mod: dapple(7) };
  // the far fore flipper and the rear flippers curled up behind
  form(b, [P.cap(52, 80, 58, 88, 3.4, 2.6)], GREY, { k: 1, bias: -0.15 });
  flippers(b, 74, 81, [[-0.7, 13], [-0.05, 14]], { bias: -0.08 });
  // the body: raised chest, a sagging belly, the hips sweeping back
  form(b, [P.ell(40, 71, 12.5, 12), P.ell(55, 80, 15, 8.5, -0.1), P.ell(71, 81, 8, 5, -0.2), P.cap(38, 56, 40, 66, 9, 11.5), P.ell(42, 82, 11, 5.5)], GREY, {
    k: 2.4,
    gain: 1.1,
    bias: -0.06,
    ...coat,
  });
  // the head, turned to you, the long sloped muzzle of a grey seal
  form(b, [P.ell(39, 50, 10.5, 9.5), P.cap(36, 53, 26, 57, 6, 4.2)], GREY, { k: 2, gain: 1.05, ...coat });
  // the loose skin: folds bunched round the neck like a collar, sagging over the belly
  fold(b, arc(30, 49, 59, 2.5, 2), GREY);
  fold(b, arc(50, 62, 86, -1), GREY);
  // unbuttoned: the coat parted down the chest, its lapels turned back, the pale skin underneath
  const cx = (y) => 39 + (y - 62) * 0.12;
  const half = (y) => (y < 62 ? 0 : 5 * (1 - (y - 62) / 13));
  const gap = (x, y) => y >= 62 && y <= 75 && Math.abs(x - cx(y)) <= half(y);
  for (let y = 61; y <= 76; y++)
    for (let x = 30; x <= 50; x++) {
      const d = x - cx(y), h = half(y);
      if (gap(x, y)) b.pset(x, y, Math.abs(d) > h - 0.8 && d > 0 ? GREY[0] : BARE[P.band(0.9 - (d + h) / (2 * h + 1) * 0.6 - (y - 62) / 26, 3, x, y, 0.3)]);
      // the lapels: a lit flap folded out each side, widest at the top
      else if (y < 70 && Math.abs(d) <= h + 3 - (y - 62) * 0.25 && b.get(x, y) >>> 24) b.pset(x, y, d < 0 ? GREY[Math.abs(d) > h + 1.5 ? 3 : 4] : GREY[Math.abs(d) > h + 1.5 ? 1 : 2]);
    }
  // the seam below it, done up with horn buttons; button holes gaping empty above
  for (let y = 75; y <= 86; y++) b.pset(Math.round(cx(y)), y, GREY[0]);
  button(b, 40, 76);
  button(b, 41, 81);
  for (const y of [64, 68]) stamp(b, Math.round(cx(y) - half(y) - 3), y, ["OO"], { O: GREY[0] });
  // the near fore flipper, planted
  form(b, [P.cap(32, 74, 27, 86, 4.2, 3.2), P.ell(26, 87, 5, 2.2, -0.2)], GREY, { k: 1.2, ...coat });
  for (const x of [22, 24, 26]) b.pset(x, 88, GREY[0]);
  // the face: heavy-lidded person's eyes, a dark nose at the muzzle's tip, whisker spots
  eye(b, 26, 44, "heavy", { ring: GREY[1], crease: GREY[2] });
  eye(b, 40, 44, "heavySmall", { ring: GREY[1], crease: GREY[2] });
  stamp(b, 21, 54, [" OO", "OOO", " O "], { O });
  stamp(b, 23, 59, ["O   ", " OOO"], { O: GREY[0] });
  for (const [x, y] of [[26, 56], [28, 57], [30, 56], [29, 58]]) b.pset(x, y, GREY[3]);
  return P.selout(b, GREY[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  const coat = { mod: dapple(9, 0.36) };
  // from behind and above, sitting up: its broad back, the rear flippers curled at you, the head
  // turned back over its shoulder; the coat slipping off its right shoulder in a loose fold
  flippers(b, 24, 55, [[2.2, 12], [2.75, 14]], { bias: -0.06 });
  form(b, [P.ell(54, 46, 7, 3, 0.5)], GREY, { k: 1, bias: -0.1 });
  form(b, [P.ell(32, 44, 19, 15), P.ell(33, 30, 15, 10), P.ell(26, 56, 11, 6)], GREY, { k: 2.8, gain: 1.1, bias: -0.06, ...coat });
  // the coat slipped off its right shoulder: a loose fold of skin drooping down its side and past it,
  // a thin sliver of the pale underneath showing above the fold's rolled edge
  const flap = new P.Buf(64, 64);
  form(flap, [P.cap(36, 27, 52, 40, 4, 5.5), P.ell(55, 45, 5, 6.5, 0.4), P.cap(52, 40, 58, 50, 5, 3.5)], GREY, { k: 1.6, bias: -0.04, ...coat });
  for (let x = 34; x <= 63; x++) {
    let ty = -1;
    for (let y = 0; y < 64; y++) if (flap.get(x, y) >>> 24) { ty = y; break; }
    if (ty < 0) continue;
    for (const d of [1, 2]) if (b.get(x, ty - d) >>> 24 && (d === 1 || P.hash(x, ty, 3) < 0.6)) b.pset(x, ty - d, BARE[d === 1 ? 1 : 2]);
    flap.pset(x, ty, GREY[4]);
    if (flap.get(x, ty + 1) >>> 24) flap.pset(x, ty + 1, GREY[3]);
  }
  // drape lines hanging down the fold
  for (const [x0, y0, x1, y1] of [[43, 32, 50, 42], [48, 34, 56, 47], [54, 43, 56, 51]])
    for (let k = 0; k <= 1; k += 0.1) {
      const x = Math.round(x0 + (x1 - x0) * k), y = Math.round(y0 + (y1 - y0) * k);
      if (flap.get(x, y) >>> 24) flap.pset(x, y, GREY[1]);
    }
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (flap.get(x, y) >>> 24) b.pset(x, y, flap.get(x, y));
  fold(b, arc(16, 40, 51, 3, -1), GREY);
  // the head, turned back to look at you over its other shoulder
  form(b, [P.ell(28, 17, 11, 10), P.cap(24, 20, 13, 24, 5.5, 4)], GREY, { k: 2.2, gain: 1.05, ...coat });
  fold(b, arc(20, 38, 26, 2, 1), GREY);
  eye(b, 17, 11, "heavy", { ring: GREY[1], crease: GREY[2] });
  stamp(b, 10, 21, [" OO", "OOO", " O "], { O });
  return P.selout(b, GREY[1], O);
}

module.exports = { sealskin: front(), sealskinBack: back(), GREY, BARE, dapple, fold, arc, button, flippers };
