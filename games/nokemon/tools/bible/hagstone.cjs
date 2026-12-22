// hagstone (#63), 96x96, head-on: a big knobbled flint nodule sat on the ground, its rind chalk-white
// and pitted, its whole face struck off to the glossy blue-black flint underneath, rippled out from
// the blow, so the stone itself looks like a great dark eye. a smooth hole is worn right through the
// flint, and filling the far end of the hole, an eye, pale and wet, looking out at you. an old red cord is knotted through a smaller hole in its crown, the way they're
// hung over doors. in two pinholes in the chalk, two more tiny eyes are watching too: the folk who
// aren't there, already looking back. from behind, the hole again, and through it, what's really
// there: a pale little figure, looking back at you.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const ramp = (o) => P.hueRamp(o.n, o).map(snap);
// the chalk rind: warm white, its shadows going to a cold grey-blue
const chalk = ["#5c6274", "#8e9298", "#c4c0aa", "#e8e4cc"].map((h) => snap(P.col([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))));
// the flint: blue-black, glossy, a hard pale glint
const flint = ramp({ n: 4, hue: 232, shift: 12, sat: 0.2, satDrop: 0.1, light: [0.1, 0.42] });
const shine = snap(P.col([188, 200, 214]));
// the eye: a wet pale white and a sea-glass iris
const iris = ramp({ n: 2, hue: 158, shift: 12, sat: 0.36, satDrop: 0, light: [0.34, 0.56] });
const white = chalk[3];
// the cord: an old faded red
const cord = ramp({ n: 2, hue: 6, shift: 10, sat: 0.42, satDrop: 0, light: [0.26, 0.44] });
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const LIGHT = norm([-0.55, -0.65, 0.52]);

/** the height of a smooth union of ellipsoid lumps at (x, y), 0 outside */
function lumps(list, k = 2.2) {
  return (x, y) => {
    let s = 0;
    for (const [cx, cy, rx, ry] of list) {
      const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (q < 1) s += Math.exp((Math.sqrt(1 - q) * Math.min(rx, ry)) / k);
    }
    return s ? k * Math.log(s) : 0;
  };
}

/**
 * the nodule: a heightfield of lumps, with chips struck off it (planes cutting it flat, flint where
 * they do, rippled out from where they were struck) and a hole bored through. `chips` are
 * [x, y, h, gx, gy]: a plane h high at (x, y), sloping gx, gy; `hole` is [x, y, rx, ry, dx, dy]: the
 * near opening and how far over the far one shows
 */
function nodule(b, { body, chips, hole, seed = 1 }) {
  const base = lumps(body);
  const H = (x, y) => {
    let h = base(x, y);
    if (h <= 0.1) return { h: 0 };
    let chip = null;
    for (const c of chips) {
      const p = c[2] + (x - c[0]) * c[3] + (y - c[1]) * c[4];
      if (p < h - 0.5) (h = p), (chip = c);
    }
    return { h: Math.max(h, 0.15), chip };
  };
  const [hx, hy, hrx, hry, hdx, hdy] = hole;
  const inHole = (x, y, s = 1, ox = 0, oy = 0) => ((x - hx - ox) / (hrx * s)) ** 2 + ((y - hy - oy) / (hry * s)) ** 2 < 1;
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const q = H(x, y);
      if (!q.h) continue;
      if (inHole(x, y)) continue;
      const n = norm([-(H(x + 1, y).h - H(x - 1, y).h) / 2, -(H(x, y + 1).h - H(x, y - 1).h) / 2, 1]);
      const lit = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
      // the hole's lip: worn smooth, shadowed going in on the lit side
      const lip = inHole(x, y, 1.22) ? 1 - Math.hypot((x - hx) / hrx, (y - hy) / hry) / 1.22 : 0;
      let c;
      if (q.chip) {
        // flint: glossy, rippled in rings out from where it was struck, a hard glint where it's lit
        const [, , , , , ox, oy] = q.chip;
        const r = Math.hypot(x - ox, y - oy);
        const ring = Math.sin(r * 0.55);
        // darker away from the light, the ripples' crests catching it
        const v = clamp(0.95 - r * 0.018 + (ring > 0.8 ? 0.22 : ring < -0.6 ? -0.1 : 0));
        c = flint[P.band(v, 4, x, y, 0.25)];
        if (ring > 0.92 && r < 26 && P.bt(x, y) < 0.7) c = shine;
        // the chip's edge, where the rind breaks off it
        const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => H(x + dx, y + dy).chip !== q.chip);
        if (out) c = lit > 0.5 ? chalk[3] : chalk[2];
      } else {
        // the rind: pitted and lumpy chalk
        const pit = P.hash(x, y, seed) < 0.014 && P.noise(x * 0.3, y * 0.3, seed) > 0.4;
        const v = clamp(0.22 + lit * 0.82 - lip * 0.6 + (P.noise(x * 0.25, y * 0.25, seed + 3) - 0.5) * 0.25);
        c = chalk[P.band(v, 4, x, y, 0.3)];
        if (pit) c = flint[1];
        if (P.hash(x - 1, y - 1, seed) < 0.014 && P.noise((x - 1) * 0.3, (y - 1) * 0.3, seed) > 0.4) c = chalk[3];
      }
      b.pset(x, y, c);
    }
  // inside the hole: the bore's wall, dark on the far side from the light, the far opening beyond it
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      if (!inHole(x, y) || !H(x, y).h) continue;
      const a = Math.atan2(y - hy, x - hx);
      // the wall facing down-right catches no light; the one facing up-left does
      const face = Math.cos(a - Math.atan2(-1, -1));
      b.pset(x, y, face > 0.3 ? O : face > -0.4 ? flint[0] : flint[1]);
    }
  // the near lip, worn smooth, catching the light along its bottom right
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      if (inHole(x, y) || !inHole(x, y, 1.16) || !H(x, y).h) continue;
      const a = Math.atan2(y - hy, x - hx);
      const face = Math.cos(a - Math.PI / 4);
      if (face > 0.2) b.pset(x, y, face > 0.75 ? shine : flint[3]);
    }
  return { H, inHole };
}

/** an eye filling the far end of the hole: wet white, a big sea-glass iris, a small pupil, a glint */
function eye(b, inside, x, y, r, { lookX = 0, lookY = 0 } = {}) {
  for (let yy = Math.floor(y - r); yy <= y + r; yy++)
    for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      if (!inside(xx, yy)) continue;
      const dx = xx - x, dy = yy - y, d = Math.hypot(dx, dy) / r;
      const ix = dx - lookX, iy = dy - lookY, di = Math.hypot(ix, iy);
      let c;
      if (di < r * 0.2) c = O;
      else if (di < r * 0.52) c = iris[ix + iy < 0 ? 1 : 0];
      else if (di < r * 0.6) c = iris[0];
      else c = d > 0.85 || dy < -r * 0.45 ? chalk[1] : dx + dy > r * 0.5 ? chalk[2] : white;
      b.pset(xx, yy, c);
    }
  b.pset(Math.round(x + lookX - r * 0.28), Math.round(y + lookY - r * 0.28), shine);
  b.pset(Math.round(x + lookX - r * 0.28) + 1, Math.round(y + lookY - r * 0.28), shine);
}

/** a pinhole in the rind with a tiny eye in it, looking back */
function pinhole(b, x, y) {
  const rows = [".OOO.", "OOOOO", "OOgOO", "OOiOO", ".OOO."];
  const key = { O, g: shine, i: iris[1] };
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && b.pset(x - 2 + i, y - 2 + j, key[ch])));
  // its lip catches the light below and right
  for (const [dx, dy] of [[2, 2], [3, 1], [1, 3]]) b.pset(x + dx, y + dy, chalk[3]);
}

/** a twisted cord along a polyline, frayed at its loose end */
function rope(b, pts, fray = 0) {
  let k = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let j = 0; j <= n; j++, k++) {
      const x = x0 + ((x1 - x0) * j) / n, y = y0 + ((y1 - y0) * j) / n;
      b.pset(Math.round(x), Math.round(y), cord[1]);
      b.pset(Math.round(x) + 1, Math.round(y), (k >> 2) % 2 ? cord[0] : cord[1]);
    }
  }
  if (!fray) return;
  const [x, y] = pts[pts.length - 1];
  for (const [dx, l] of [[-1, fray], [1, fray - 1], [2, fray - 2]])
    for (let j = 1; j <= l; j++) b.pset(Math.round(x + dx * j * 0.4), Math.round(y + j), cord[0]);
}

function front() {
  const b = new P.Buf(S, S);
  const body = [
    [48, 64, 30, 22],
    [30, 66, 16, 18],
    [66, 62, 17, 20],
    [44, 48, 16, 13],
    [60, 50, 12, 12],
    [26, 76, 13, 11],
    [70, 77, 15, 10],
    [48, 80, 24, 9],
    [37, 44, 8, 7],
    [18, 62, 6, 7],
    [79, 62, 6, 8],
    [56, 42, 7, 6],
  ];
  // its whole face struck off, the flint bare under a rim of rind, rippled out from the blow at its top left
  const chips = [[50, 63, 15.5, 0.06, 0.08, 26, 46]];
  const hole = [52, 63, 9, 8.5];
  const { inHole } = nodule(b, { body, chips, hole, seed: 4 });
  // the eye fills the far end of the hole, cut off by its lip
  eye(b, (x, y) => inHole(x, y, 0.84, 1, 1), 53, 64, 7.6, { lookX: -0.8, lookY: 0.3 });
  pinhole(b, 22, 64);
  pinhole(b, 72, 74);
  // the cord, knotted through a hole in its crown, the ends hanging down its shoulder
  pinhole(b, 50, 42);
  rope(b, [[50, 41], [53, 36], [58, 35], [62, 38]]);
  rope(b, [[62, 38], [66, 44], [70, 52], [72, 58]], 5);
  rope(b, [[62, 38], [69, 42], [76, 49], [79, 55]], 4);
  return P.selout(b, chalk[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the back of the nodule, the cord over its crown, and through the hole,
  // what's really there: a pale little figure standing in the far end, looking back
  const body = [
    [32, 44, 24, 18],
    [16, 46, 12, 14],
    [48, 42, 13, 16],
    [30, 30, 14, 11],
    [44, 32, 9, 9],
    [30, 58, 22, 8],
  ];
  const chips = [[50, 40, 9, -1.0, 0.2, 58, 30]];
  const hole = [28, 42, 8, 7.5];
  const { inHole } = nodule(b, { body, chips, hole, seed: 9 });
  // the far opening, the grey of the day beyond it, and the figure in it
  for (let y = 30; y < 56; y++)
    for (let x = 16; x < 42; x++) if (inHole(x, y, 0.8, -1.5, -1)) b.pset(x, y, y < 39 ? flint[2] : flint[1]);
  const fig = ["..www..", ".wwwww.", ".wOwOw.", ".wwwww.", "..www..", ".wwwww.", "wwwwwww", "wwwwwww"];
  fig.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && inHole(23 + i, 37 + j, 0.8, -1.5, -1) && b.pset(23 + i, 37 + j, ch === "O" ? O : j > 4 && i > 3 ? chalk[2] : white)));
  pinhole(b, 14, 46);
  pinhole(b, 41, 54);
  rope(b, [[30, 20], [36, 18], [42, 22]]);
  rope(b, [[42, 22], [50, 26], [56, 34]], 4);
  return P.selout(b, chalk[1], O);
}

module.exports = { hagstone: front(), hagstoneBack: back() };
