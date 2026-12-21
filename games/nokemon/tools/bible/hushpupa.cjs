// hushpupa (#40, tickworm's evolution), 96x96, head-on: an upright cocoon wound from curled pale wood
// shavings, spiralling up to a pointed tip. near the top the shavings part on
// the grub's waxy face, eyes shut, and one shaving is bound tight across its mouth. a few shavings
// still carry the ink of the names it ate. round it the dust hangs in the air, perfectly still, as if
// the room had stopped.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { wax, blood, ink, glyph, clamp } = require("./tickworm.cjs");
const S = 96;
const O = R.outline[0];

const fixed = (hexes) => hexes.map((h) => {
  const n = parseInt(h.slice(1), 16);
  return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
});
// the shavings: pale ash wood, grey-violet in the shadow
const shave = fixed(["#46323e", "#735650", "#a2825e", "#cbb07c", "#eadcac"]);
const LIGHT = [-0.55, -0.65, 0.52];
const LL = Math.hypot(...LIGHT);

/**
 * the cocoon: a spindle about a leaning axis, wound in a spiral of shavings. each turn of ribbon is
 * a curled strip: a bright rolled lip along its top edge, a dark gap where it tucks under the turn
 * above. returns its shape so the face and the rest can find their way round it.
 */
function cocoon(b, { cx, top, h, w, lean, pitch = 6.5, twist = 2.2, seed = 1, waist = 0.6 }) {
  const shape = (t) => {
    const r = t < waist ? Math.pow(Math.sin((t / waist) * Math.PI * 0.5), 1.1) : Math.pow(Math.cos(((t - waist) / (1 - waist)) * Math.PI * 0.5), 0.45);
    return { x: cx + lean * (1 - t) ** 3, r: Math.max(0.5, w * r) };
  };
  for (let y = top; y <= top + h; y++) {
    const t = (y - top) / h;
    const { x: ax, r } = shape(t);
    const dr = (shape(Math.min(1, t + 0.02)).r - shape(Math.max(0, t - 0.02)).r) / (0.04 * h);
    for (let x = Math.floor(ax - r - 1); x <= ax + r + 1; x++) {
      const u = (x + 0.5 - ax) / r;
      if (Math.abs(u) > 1) continue;
      const th = Math.asin(u);
      const z = Math.cos(th);
      // the spiral: which turn of ribbon this is, and how far across it
      const s = (y - top + th * twist * pitch + P.noise(x * 0.2, y * 0.2, seed) * 1.2) / pitch;
      const v = s - Math.floor(s);
      const turn = Math.floor(s);
      // the curl: the ribbon bulges, its top edge rolled over towards us
      const curl = v < 0.2 ? 0.7 : v > 0.8 ? -0.7 : 0.35 - v * 0.7;
      const nx = u, ny = -dr - curl * 0.9, nz = z;
      const nl = Math.hypot(nx, ny, nz);
      let l = (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / (nl * LL);
      l = 0.22 + 0.78 * Math.max(0, l) + (P.hash(turn, 7, seed) - 0.5) * 0.12;
      let i = P.band(clamp(l), 5, x, y, 0.3);
      if (v > 0.92) i = 0;
      else if (v > 0.82) i = Math.max(0, i - 2);
      else if (v < 0.14) i = Math.min(4, i + 1);
      // the very edge of the silhouette rolls into shadow
      if (z < 0.3) i = Math.max(0, i - 1);
      b.pset(x, y, shave[i]);
    }
  }
  return shape;
}

/** the face in the gap: dark round its edge, the waxy face domed out of it, eyes shut */
function face(b, x, y, rx, ry) {
  for (let yy = Math.floor(y - ry - 1); yy <= y + ry + 1; yy++)
    for (let xx = Math.floor(x - rx - 1); xx <= x + rx + 1; xx++) {
      const d = Math.hypot((xx - x) / (rx + 1), (yy - y) / (ry + 1));
      if (d <= 1) b.pset(xx, yy, d > 0.86 ? O : blood[0]);
    }
  P.solid(b, [P.ell(x + 0.5, y + 0.6, rx * 0.86, ry * 0.86)], wax, { k: 1, ambient: 0.28 });
  // the shut eyes: two dark downturned arcs, heavy lids over them
  for (const s of [-1, 1]) {
    const ex = Math.round(x + s * rx * 0.42), ey = Math.round(y - ry * 0.2);
    for (const [dx, dy] of [[-2, 0], [-1, 1], [0, 1], [1, 1], [2, 0]]) b.pset(ex + dx, ey + dy, blood[0]);
    for (const dx of [-1, 0, 1]) b.pset(ex + dx, ey - 1, wax[1]);
  }
}

/** the hushing shaving: a ribbon bound round across the mouth, tight, its end tucked */
function hush(b, x, y, w) {
  for (let xx = Math.floor(x - w); xx <= x + w; xx++) {
    const yy = Math.round(y + ((xx - x) / w) ** 2 * 1.2 - (xx - x) * 0.12);
    const lit = xx < x + w * 0.3;
    b.pset(xx, yy - 1, shave[lit ? 4 : 3]);
    b.pset(xx, yy, shave[lit ? 3 : 2]);
    b.pset(xx, yy + 1, shave[1]);
    b.pset(xx, yy + 2, O);
  }
}

/** the gag's two ends, knotted at the back of its head and hanging down in curls */
function knot(b, x, y, shape, top, h) {
  // the band round the back, following the cocoon's curve
  const t = (y - top) / h;
  const { x: ax, r } = shape(t);
  for (let xx = Math.floor(ax - r); xx <= ax + r; xx++) {
    const u = (xx - ax) / r;
    const yy = Math.round(y - Math.sqrt(Math.max(0, 1 - u * u)) * 1.5);
    const lit = u < 0.2;
    b.pset(xx, yy - 1, shave[lit ? 4 : 3]);
    b.pset(xx, yy, shave[lit ? 3 : 2]);
    b.pset(xx, yy + 1, shave[1]);
    b.pset(xx, yy + 2, O);
  }
  // two short ends, flicked out from the knot
  for (const s of [-1, 1]) P.solid(b, [P.cap(x, y, x + s * 4, y + 4, 1.6, 1.2)], shave.slice(1), { k: 0.7 });
  // the knot itself
  P.solid(b, [P.ell(x, y - 0.5, 3.6, 3)], shave.slice(1), { k: 1 });
  b.pset(x, y + 1, shave[0]);
}

/**
 * the split down its back where it will open: a long lens of dark, and in it the glossy oxblood of
 * the shell growing inside, a pale tick or two of the dial already on it
 */
function split(b, x, y0, y1, w) {
  const n = y1 - y0;
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / n;
    const hw = Math.sin(Math.PI * t) * w;
    for (let xx = Math.floor(x - hw - 1); xx <= x + hw + 1; xx++) {
      const d = Math.abs(xx - x) - hw;
      if (d > 1) continue;
      if (d > 0) b.pset(xx, y, O);
      else if (d > -1) b.pset(xx, y, xx < x ? shave[4] : shave[1]);
      else {
        const u = (xx - x) / Math.max(1, hw);
        const l = 0.5 - u * 0.35 - (t - 0.4) * 0.6;
        b.pset(xx, y, blood[P.band(clamp(l), 4, xx, y, 0.3)]);
      }
    }
  }
  // the ticks of the dial, just showing
  for (const ty of [0.35, 0.55, 0.75]) {
    const y = Math.round(y0 + n * ty);
    b.pset(x - 1, y, wax[3]);
    b.pset(x, y, wax[3]);
  }
  b.pset(x - 1, Math.round(y0 + n * 0.4), blood[4]);
}

/** dust, hung in the air and not moving: a pale mote with a dim underside */
function motes(b, pts) {
  for (const [x, y, big] of pts) {
    if (b.get(x, y) >>> 24) continue;
    b.pset(x, y, wax[4]);
    if (big) {
      b.pset(x + 1, y, wax[3]);
      b.pset(x, y + 1, wax[2]);
      b.pset(x + 1, y + 1, wax[1]);
    }
  }
}

function front() {
  const b = new P.Buf(S, S);
  const top = 28, h = 60;
  const shape = cocoon(b, { cx: 48, top, h, w: 18, lean: 3, seed: 3 });
  // names on a few of the shavings
  glyph(b, 51, 66, "M", ink);
  glyph(b, 40, 78, "A", ink);
  glyph(b, 53, 81, "E", ink);
  // the face, in the gap near the top, a shaving bound across its mouth
  const fy = top + 19, fx = Math.round(shape(19 / h).x) - 1;
  face(b, fx, fy, 7.5, 7);
  hush(b, fx, fy + 3.5, 9.5);
  motes(b, [[24, 44, 1], [72, 40, 0], [76, 58, 1], [20, 62, 0], [16, 80, 1], [82, 82, 0], [30, 30, 0], [66, 28, 1], [86, 66, 0]]);
  return P.selout(b, shave[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind: the same spiral of shavings, the gag knotted at the back of its head, a split down
  // its back showing the oxblood shell and its ticks growing inside, a name on one shaving and the
  // dust hanging still round it
  const shape = cocoon(b, { cx: 32, top: 4, h: 64, w: 20, lean: -3, seed: 5 });
  knot(b, 32, 20, shape, 4, 64);
  split(b, 31, 24, 54, 3.8);
  glyph(b, 13, 38, "J", ink);
  glyph(b, 17, 39, "O", ink);
  glyph(b, 21, 40, "E", ink);
  motes(b, [[8, 14, 1], [56, 10, 0], [58, 22, 1], [5, 48, 0], [60, 54, 0]]);
  return P.selout(b, shave[2], O);
}

module.exports = { hushpupa: front(), hushpupaBack: back(), shave, cocoon, face, hush, motes };
