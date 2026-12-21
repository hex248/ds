// cairnlet (#33), 96x96, head-on: a little cairn of three stones, a broad flat base, a rounder middle
// and a small capstone, each leaning a different way. warm weathered gritstone, crusted with acid
// yellow map lichen on the tops where the light falls. in the dark gap under the capstone, two pale
// eyes, glancing aside to check nobody's looking; a third peers out of the gap below. two pebble
// feet under the base, one lifted mid-step, caught moving. from behind: the same stack, and two eyes
// in the gap at the back, staring straight at you.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const grit = P.hueRamp(5, { hue: 34, shift: 26, sat: 0.15, satDrop: 0.25, light: [0.15, 0.7] }).map(snap);
const lichen = P.hueRamp(3, { hue: 66, shift: 12, sat: 0.5, satDrop: 0.2, light: [0.34, 0.64] }).map(snap);
const EYE = [R.fog[1], R.fog[2]];
const clamp = (v) => Math.max(0, Math.min(1, v));
const LIGHT = (() => {
  const l = [-0.55, -0.65, 0.52], n = Math.hypot(...l);
  return l.map((v) => v / n);
})();

/**
 * a weathered stone: a rounded slab (a superellipse, `p` sets how square), pillowed and chipped into
 * faces by low noise, lit from the top left into the gritstone ramp, a crack or two, lichen crusting
 * the lit top (or its underside, if it's been turned over). it's laid over what's drawn with a dark
 * line wherever it crosses it, so stones in a stack stay apart. `floor` cuts it off flat where it stands, `taper` narrows it towards its top.
 */
function stone(dst, { x, y, rx, ry, rot = 0, p = 2.6, seed = 1, lichen: crust = 0.35, cracks = 1, dark = 0, flip = false, floor = Infinity, taper = 0 }) {
  const b = new P.Buf(dst.w, dst.h);
  const c = Math.cos(rot), s = Math.sin(rot);
  const loc = (px, py) => {
    const dx = px - x, dy = py - y;
    return [(dx * c + dy * s) / rx, (-dx * s + dy * c) / ry];
  };
  const shape = (px, py) => {
    if (py > floor) return 2;
    const [u0, v] = loc(px, py);
    const u = u0 / (1 + taper * v);
    const a = Math.atan2(v, u);
    const edge = 1 + (P.noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2, seed) - 0.5) * 0.14;
    return Math.pow(Math.abs(u) ** p + Math.abs(v) ** p, 1 / p) / edge;
  };
  const H = (px, py) => {
    const d = shape(px, py);
    if (d >= 1) return 0;
    const m = Math.min(rx, ry);
    return Math.sqrt(1 - d ** 3) * m * 0.9 + (P.noise(px * 0.13, py * 0.13, seed + 9) - 0.5) * m * 0.45;
  };
  const r = Math.max(rx, ry) + 2;
  for (let py = Math.floor(y - r); py <= y + r; py++)
    for (let px = Math.floor(x - r); px <= x + r; px++) {
      if (shape(px, py) >= 1) continue;
      const nx = -(H(px + 0.5, py) - H(px - 0.5, py)), ny = -(H(px, py + 0.5) - H(px, py - 0.5));
      const nl = Math.hypot(nx, ny, 1);
      const lit = (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / nl;
      const [, v] = loc(px, py);
      // a core shadow wrapping round under its belly
      let val = lit * 1.12 - 0.08 - Math.max(0, v - 0.3) * 0.45 - dark;
      b.pset(px, py, grit[P.band(clamp(val), 5, px, py, 0.25)]);
    }
  // cracks: short wandering dark lines down from its top edge
  const rng = P.rng(seed * 7 + 1);
  for (let k = 0; k < cracks; k++) {
    let cx = x + (rng() - 0.5) * rx * 1.1, cy = y - ry * 0.75;
    for (let n = 0; n < ry * 0.7; n++) {
      if (shape(Math.round(cx), Math.round(cy)) < 0.9) {
        b.pset(Math.round(cx), Math.round(cy), grit[0]);
        if (b.get(Math.round(cx) + 1, Math.round(cy)) >>> 24 && shape(Math.round(cx) + 1, Math.round(cy)) < 0.9) b.pset(Math.round(cx) + 1, Math.round(cy), grit[3]);
      }
      cy += 1;
      cx += rng() < 0.4 ? (rng() < 0.5 ? -1 : 1) : 0;
    }
  }
  // lichen: round rosettes crusting the lit top, a dark rim, paler towards the light, and specks
  const spots = Math.round(crust * rx * ry * 0.12);
  for (let k = 0; k < spots; k++) {
    const sx = x + (rng() - 0.6) * rx * 1.5, sy = y + (flip ? 1 : -1) * ry * (0.2 + rng() * 0.6), sr = 1 + rng() * Math.min(2.6, ry * 0.35);
    for (let py = Math.floor(sy - sr); py <= sy + sr; py++)
      for (let px = Math.floor(sx - sr); px <= sx + sr; px++) {
        const d = Math.hypot(px - sx, (py - sy) * 1.3) / sr;
        if (d > 1 || shape(px, py) > 0.88) continue;
        const lit = -(px - sx) - (py - sy);
        b.pset(px, py, d > 0.72 ? lichen[0] : lit > 0 ? lichen[2] : lichen[1]);
      }
  }
  for (let k = 0; k < spots * 2; k++) {
    const px = Math.round(x + (rng() - 0.5) * rx * 1.6), py = Math.round(y + (flip ? 1 : -1) * ry * rng() * 0.8);
    if (shape(px, py) < 0.85) b.pset(px, py, lichen[rng() > 0.5 ? 1 : 0]);
  }
  const lined = P.selout(b, O, O);
  for (let py = 0; py < b.h; py++)
    for (let px = 0; px < b.w; px++) {
      const q = b.get(px, py);
      if (q >>> 24) dst.pset(px, py, q);
      else if (lined.get(px + 1, py + 1) >>> 24 && dst.get(px, py) >>> 24) dst.pset(px, py, O);
    }
}

/** a dark hollow between stones, where the eyes are */
function gap(b, x, y, rx, ry) {
  for (let py = Math.floor(y - ry); py <= y + ry; py++)
    for (let px = Math.floor(x - rx); px <= x + rx; px++) if (((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 <= 1) b.pset(px, py, O);
}

/**
 * a pale eye in the dark, no pupil: three wide and two tall, its lower lid cut away on the side it
 * looks towards (-1 or 1), so it glances that way; 0 stares, wide open. `half` shuts it to a slit.
 */
function eye(b, x, y, look = -1, half = false) {
  for (let dx = 0; dx < 3; dx++) b.pset(x + dx, y, EYE[1]);
  if (half) return;
  for (let dx = 0; dx < 3; dx++) if (look === 0 || dx !== (look < 0 ? 0 : 2)) b.pset(x + dx, y + 1, EYE[0]);
}

/** a pebble: a small stone with no lichen */
const pebble = (b, x, y, r, seed) => stone(b, { x, y, rx: r, ry: r * 0.7, p: 2.2, seed, lichen: 0, cracks: 0 });

function front() {
  const b = new P.Buf(S, S);
  // feet: one planted, one lifted mid-step
  pebble(b, 39, 89, 4, 4);
  pebble(b, 58, 88, 3.6, 5);
  stone(b, { x: 48, y: 80, rx: 16, ry: 7.5, rot: 0.05, p: 3, seed: 11, lichen: 0.6 });
  gap(b, 50, 72.5, 9, 3.4);
  stone(b, { x: 46, y: 67, rx: 11.5, ry: 6.5, rot: -0.12, p: 2.3, seed: 23, lichen: 0.8, cracks: 0 });
  gap(b, 48, 60, 8.5, 3.8);
  stone(b, { x: 49, y: 53.5, rx: 8.5, ry: 5, rot: 0.16, p: 2.2, seed: 37, lichen: 1, cracks: 0 });
  // the eyes, glancing aside
  eye(b, 42, 60, -1);
  eye(b, 49, 60, -1);
  eye(b, 54, 73, -1, true);
  return P.selout(b, grit[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the same stack, its lichened tops towards us, and in the gap at the back
  // two more eyes, staring straight at you
  pebble(b, 20, 61, 4, 6);
  pebble(b, 44, 61, 4, 7);
  stone(b, { x: 32, y: 51, rx: 22, ry: 10, rot: -0.04, p: 3, seed: 12, lichen: 0.6 });
  gap(b, 31, 40, 12, 4.5);
  stone(b, { x: 33, y: 32, rx: 16, ry: 9, rot: 0.1, p: 2.3, seed: 24, lichen: 0.7, cracks: 0 });
  gap(b, 31, 23, 9, 4);
  stone(b, { x: 30, y: 16, rx: 11.5, ry: 7.5, rot: -0.14, p: 2.2, seed: 38, lichen: 0.9, cracks: 0 });
  eye(b, 26, 23, 0);
  eye(b, 32, 23, 0);
  eye(b, 34, 41, 1, true);
  return P.selout(b, grit[1], O);
}

module.exports = { cairnlet: front(), cairnletBack: back(), grit, lichen, EYE, stone, gap, eye, pebble };
