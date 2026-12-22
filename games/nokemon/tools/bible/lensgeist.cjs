// lensgeist (#59), 96x96, head-on and a little from above: the dead lighthouse's great glass lens,
// alive. a beehive of pale sea-glass, terraced above and below in bold prism rings that glint where
// they catch the light, caged by a few tarnished bronze ribs and a collar round its belt of panels.
// behind the panel facing us burns a big flame, and through the bullseye's rings it looks back like
// an eye, a dark slit down its middle. a bronze crown and vent on top; below, where the pedestal
// should be, a ghost's wisp that holds it up off the ground. it's still turning: the side panel
// throws a beam off to the left that fades into nothing.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { lathe } = require("./shellmit.cjs");
const S = 96;
const O = R.outline[0];

const hexes = (list) =>
  list.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  });
const glass = hexes(["#1a2a32", "#2e504e", "#58887e", "#9cc4b0", "#daf0dc"]);
const bronze = P.hueRamp(4, { hue: 28, shift: 16, sat: 0.32, satDrop: 0.25, light: [0.12, 0.46] }).map(snap);
const flame = [R.lantern[1], R.lantern[3], R.lantern[4]];
const clamp = (v) => Math.max(0, Math.min(1, v));
const wrap = (a) => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const opaque = (b, x, y) => b.get(x, y) >>> 24;

// the lens: t up from its foot. a beehive: near upright through the belt of panels, closing up in
// steps of bold prism rings above it and tucking under below, each ring standing proud of the next
const LENS = { len: 37, lo: 9, hi: 26, ring: 4 };
const lensRadius = (r0) => (t) => {
  const mid = (LENS.lo + LENS.hi) / 2;
  const q = t < mid ? (mid - t) / (mid + 2) : (t - mid) / (LENS.len - mid + 0.5);
  const r = r0 * Math.pow(Math.max(0, 1 - Math.pow(q, t < mid ? 3 : 2.4)), 0.5);
  const step = t > LENS.hi ? ((t - LENS.hi) % LENS.ring) / LENS.ring : t < LENS.lo ? ((LENS.lo - t) % LENS.ring) / LENS.ring : 0;
  return r + step * 1.3 + 0.3;
};
const PANELS = 4;

/** the glass: bold prism rings, bright faces and dark gaps, a sharp glint where each catches the light;
 * bronze ribs up between the panels and a collar round the belt */
function lensPaint(r0, spin) {
  const radius = lensRadius(r0);
  return ({ t, th, lit, out, x, y }) => {
    if (!out) return glass[0];
    const r = radius(t);
    const a = wrap(th - spin);
    const k = Math.round((a - Math.PI / PANELS) / ((Math.PI * 2) / PANELS));
    const bar = wrap(a - Math.PI / PANELS - (k * Math.PI * 2) / PANELS) * r;
    if (Math.abs(t - LENS.lo) < 1.1 || Math.abs(t - LENS.hi) < 1.1) return bronze[lit > 0.35 ? 3 : lit > -0.05 ? 2 : 1];
    if (Math.abs(bar) < 1.3 && t > 1.5 && t < LENS.len - 3) return bronze[bar < -0.4 && lit > -0.2 ? 3 : lit > 0.1 ? 2 : 1];
    if (t > LENS.lo && t < LENS.hi) {
      // a panel: smooth glass, darker towards its edges where it turns away
      return glass[Math.max(1, P.band(clamp(0.35 + lit * 0.7), 5, x, y, 0.4))];
    }
    // the prism rings: the upper half of each a bright face, its lip a glint, the lower a dark gap
    const f = ((t > LENS.hi ? t - LENS.hi : LENS.lo - t) % LENS.ring) / LENS.ring;
    const face = f > 0.4;
    const lip = f > 0.8;
    if (!face) return glass[lit > -0.2 ? 1 : 0];
    if (lip) return glass[lit > -0.3 ? 4 : 3];
    return glass[lit > -0.35 ? 3 : 2];
  };
}

/** the flame: a teardrop, white-hot at the heart, and through the bullseye a dark slit like a pupil */
function fire(b, x, y, w, h, pupil) {
  for (let yy = Math.floor(y - h); yy <= y + h * 0.5; yy++)
    for (let xx = Math.floor(x - w); xx <= x + w; xx++) {
      const q = (yy - y) / (yy < y ? h : h * 0.5);
      const half = yy < y ? w * Math.pow(1 - Math.abs(q), 0.8) : w * Math.sqrt(1 - q * q);
      const d = Math.abs(xx - x) / Math.max(0.5, half);
      if (d > 1) continue;
      b.pset(xx, yy, d > 0.72 || q < -0.75 ? flame[0] : d > 0.38 || q < -0.45 ? flame[1] : flame[2]);
    }
  if (pupil)
    for (let yy = Math.round(y - h * 0.5); yy <= y + h * 0.3; yy++) {
      const wide = Math.abs(yy - (y - h * 0.1)) < h * 0.22;
      b.pset(Math.round(x), yy, O);
      if (wide) b.pset(Math.round(x) - 1, yy, O);
    }
}

/** the fire's glow on the glass round it: prism edges near it catch it warm */
function warm(b, x, y, r) {
  for (let yy = Math.floor(y - r); yy <= y + r; yy++)
    for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      const d = Math.hypot(xx - x, (yy - y) * 1.2) / r;
      const i = glass.indexOf(b.get(xx, yy));
      if (i < 0 || d > 1) continue;
      if (i >= 3 && d < 0.75) b.pset(xx, yy, i === 4 ? flame[2] : flame[1]);
      else if (i >= 2 && d < 0.5 && P.bt(xx, yy) > d * 1.6) b.pset(xx, yy, flame[0]);
    }
}

/** the crown: a bronze collar where the prisms close up, a ventilator ball on a stem, a thread of smoke */
function crown(b, x, y, r, axis, smoke) {
  lathe(b, {
    cx: x, cy: y + 1, axis, len: 2.5,
    radius: (t) => r - t * 0.4,
    paint: ({ lit, out }) => (!out ? bronze[0] : bronze[lit > 0.35 ? 3 : lit > 0 ? 2 : 1]),
  });
  P.solid(b, [P.cap(x, y - 1, x, y - 4, 1.2, 0.9)], bronze, { k: 0.8 });
  P.solid(b, [P.ell(x, y - 6, 2.4, 2.2)], bronze, { k: 1 });
  // smoke still curls from the vent, though nothing has burned here in thirty years
  for (const [dx, dy, c] of smoke) b.pset(x + dx, y - 9 + dy, glass[c]);
}

/** the foot: a bronze collar, and under it the ghost's wisp, flowing away to a point, so it hovers */
function foot(b, x, y, r, axis, wisp) {
  P.solid(b, wisp.map(([x0, y0, x1, y1, r0, r1]) => P.cap(x + x0, y + y0, x + x1, y + y1, r0, r1)), glass.slice(1), { k: 1.4 });
  // the wisp's frayed tip, trailing off in dither
  const [, , , , , , trail] = wisp[wisp.length - 1];
  for (const [dx, dy, c] of trail) b.pset(x + dx, y + dy, glass[c]);
  lathe(b, {
    cx: x, cy: y + 2, axis, len: 3,
    radius: (t) => r - t * 0.5,
    paint: ({ lit, out }) => (!out ? bronze[0] : bronze[lit > 0.35 ? 3 : lit > 0 ? 2 : 1]),
  });
}

/** the bullseye of the panel facing us, round (x, y): rings of glass, bright on their top edges */
function bullseye(b, x, y, r, sq = 1) {
  for (let yy = Math.floor(y - r); yy <= y + r; yy++)
    for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      const d = Math.hypot(xx - x, (yy - y) / sq);
      if (d > r || !opaque(b, xx, yy) || bronze.includes(b.get(xx, yy))) continue;
      const ring = d % 2.5;
      const top = yy < y - d * 0.3;
      if (ring < 0.9) b.pset(xx, yy, top ? glass[4] : glass[3]);
      else if (ring > 1.7) b.pset(xx, yy, top ? glass[1] : glass[0]);
      else b.pset(xx, yy, glass[2]);
    }
}

/** the beam: a cone of pale light out from (x, y) along an angle, thinning out to nothing */
function beam(b, x, y, ang, spread, len, from) {
  for (let yy = 0; yy < b.h; yy++)
    for (let xx = 0; xx < b.w; xx++) {
      if (opaque(b, xx, yy)) continue;
      const dx = xx - x, dy = yy - y, d = Math.hypot(dx, dy);
      if (d > len || d < from) continue;
      const off = Math.abs(wrap(Math.atan2(dy, dx) - ang)) / spread;
      if (off > 1) continue;
      const k = (1 - (d - from) / (len - from)) * (off > 0.75 ? 0.6 : 1);
      if (P.bt(xx, yy) < k * 0.9) b.pset(xx, yy, k > 0.75 && off < 0.6 ? flame[2] : glass[4]);
    }
}

const SMOKE = [[0, 0, 3], [1, -1, 2], [0, -2, 1]];
const TRAIL = [[13, 16, 2], [15, 15, 2], [16, 17, 1], [18, 16, 1], [20, 17, 1]];

function front() {
  const b = new P.Buf(S, S);
  const cx = 60, base = 64, axis = [0, -1, 0.2], r0 = 21;
  foot(b, cx, base, 10, axis, [
    [0, 3, -4, 7, 8, 6],
    [-4, 7, -1, 12, 6, 3.6],
    [-1, 12, 7, 15, 3.6, 2],
    [7, 15, 12, 15, 2, 1, TRAIL],
  ]);
  lathe(b, { cx, cy: base, axis, len: LENS.len, radius: lensRadius(r0), paint: lensPaint(r0, 0) });
  const mid = base - ((LENS.lo + LENS.hi) / 2) * 0.98;
  // the panel facing us: its bullseye an iris, the flame behind it its pupil, looking out
  bullseye(b, cx, mid, 11.5, 0.95);
  warm(b, cx, mid + 1, 9);
  fire(b, cx, mid + 3, 5, 10, true);
  crown(b, cx, base - LENS.len * 0.98, 7, axis, []);
  const out = P.selout(b, glass[2], O);
  // the beam off the left-hand panel, lighting nothing (drawn on the outlined sprite, it has none)
  beam(out, cx + 1, mid + 1, Math.PI + 0.06, 0.26, 62, r0 + 2);
  return out;
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the lens's back panel and its bullseye, the flame showing through it,
  // the crown and its smoke, the wisp out under it, the beam off the right-hand side
  const cx = 29, base = 55, axis = [0, -0.92, 0.4], r0 = 23;
  foot(b, cx, base, 11, axis, [
    [0, 2, 4, 6, 8, 6],
    [4, 6, 1, 10, 6, 3.5],
    [1, 10, -6, 12, 3.5, 1.5, []],
  ]);
  lathe(b, { cx, cy: base, axis, len: LENS.len, radius: lensRadius(r0), paint: lensPaint(r0, 0.25) });
  const mid = base - ((LENS.lo + LENS.hi) / 2) * 0.92;
  bullseye(b, cx - 6, mid + 1, 10, 0.9);
  warm(b, cx - 6, mid + 1, 8);
  fire(b, cx - 6, mid + 2, 4, 8, false);
  crown(b, cx, base - LENS.len * 0.9, 8, axis, SMOKE);
  const out = P.selout(b, glass[2], O);
  beam(out, cx + 1, mid + 2, -0.06, 0.26, 50, r0 + 2);
  return out;
}

module.exports = { lensgeist: front(), lensgeistBack: back() };
