// gullet (#51), 96x96, three-quarters on: a scruffy gull chick squatting on big pink webbed feet, a
// lump of cool grey down blotched with dark speckles, paler underneath, tufts sticking up off its
// crown and out of its stubby wings. its head is thrown back and its beak wide open, the red spot on
// the hook, the gape red inside: it is crying out, and it sounds like a name. its eye, already the
// gull's pale cold yellow, is on you while it does. from behind: the speckled down, the wing stubs,
// the head thrown back with the open beak pointing at the sky.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const ramp = (n, opt) => P.hueRamp(n, opt).map(snap);
// the line's colours: a cool grey (the chick's down, the adult's mantle), a cool white, a gull's
// yellow beak and its red spot, pink legs, and the black of the wingtips
const grey = ramp(4, { hue: 214, shift: 12, sat: 0.14, satDrop: 0.2, light: [0.22, 0.64] });
const white = ramp(3, { hue: 200, shift: 20, sat: 0.12, satDrop: 0.2, light: [0.62, 0.9] });
const beak = ramp(3, { hue: 50, shift: 14, sat: 0.62, satDrop: 0.2, light: [0.4, 0.72] });
const red = ramp(2, { hue: 356, shift: 6, sat: 0.6, satDrop: 0.1, light: [0.28, 0.46] });
const pink = ramp(2, { hue: 8, shift: 10, sat: 0.36, satDrop: 0.1, light: [0.46, 0.66] });
const clamp = (v) => Math.max(0, Math.min(1, v));
const LIGHT = (() => {
  const l = Math.hypot(-0.55, -0.65, 0.52);
  return [-0.55 / l, -0.65 / l, 0.52 / l];
})();

/**
 * a body of blended shapes shaded from the top left, like P.solid, but each pixel takes its ramp
 * from `material(x, y)` (or none, to leave it), so patches and markings keep the form's shading
 */
function form(b, prims, material, { k = 1.4, amb = 0.22, bias = 0, strip = 0.3 } = {}) {
  let X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9;
  for (const q of prims) {
    const r = q.e ? Math.max(q.rx, q.ry) : Math.max(q.ra, q.rb);
    X0 = Math.min(X0, (q.e ? q.x : Math.min(q.ax, q.bx)) - r);
    X1 = Math.max(X1, (q.e ? q.x : Math.max(q.ax, q.bx)) + r);
    Y0 = Math.min(Y0, (q.e ? q.y : Math.min(q.ay, q.by)) - r);
    Y1 = Math.max(Y1, (q.e ? q.y : Math.max(q.ay, q.by)) + r);
  }
  const H = (x, y) => {
    let s = 0, any = false;
    for (const q of prims) {
      const h = P.shapeHeight(q, x, y);
      if (h > 0) (s += Math.exp(h / k)), (any = true);
    }
    return any ? k * Math.log(s) : 0;
  };
  for (let y = Math.floor(Y0); y <= Math.ceil(Y1); y++)
    for (let x = Math.floor(X0); x <= Math.ceil(X1); x++) {
      if (H(x, y) <= 0.12) continue;
      const nx = -(H(x + 0.5, y) - H(x - 0.5, y)), ny = -(H(x, y + 0.5) - H(x, y - 0.5)), nl = Math.hypot(nx, ny, 1);
      const v = amb + (1 - amb) * Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) / nl) + bias;
      const m = material(x, y, v);
      if (!m) continue;
      b.pset(x, y, m[P.band(clamp(v), m.length, x, y, strip)]);
    }
}

/** fill whatever the test says with whatever the shade says */
function fill(b, x0, y0, x1, y1, inside, shade) {
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) if (inside(x, y)) b.pset(x, y, shade(x, y));
}

/** scruff: a ragged fringe of down, single hairs poking out of the edges of what's drawn in the box */
function scruff(b, x0, y0, x1, y1, seed, odds = 0.35) {
  const add = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (b.get(x, y) >>> 24) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => b.get(x + dx, y + dy)).find((c) => c >>> 24 && c !== O);
      if (n && P.hash(x, y, seed) < odds) add.push([x, y, n]);
    }
  for (const [x, y, c] of add) b.pset(x, y, c);
}

/** dark blotches on the down, each a little cluster, only on the colours given */
function blotch(b, x0, y0, x1, y1, seed, on, density = 0.05) {
  const marks = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (on.includes(b.get(x, y)) && P.hash(x, y, seed) < density) marks.push([x, y]);
  for (const [x, y] of marks) {
    const i = grey.indexOf(b.get(x, y));
    const dark = i >= 2 ? grey[0] : O;
    b.pset(x, y, dark);
    const h = P.hash(x, y, seed + 1);
    if (h < 0.35 && on.includes(b.get(x, y + 1))) b.pset(x, y + 1, dark);
    else if (h > 0.8 && on.includes(b.get(x + 1, y + 1))) b.pset(x + 1, y + 1, dark);
  }
}

/** the gull's eye: a pale cold yellow iris, a pinprick pupil, a thin red ring round its lower edge */
function eye(b, x, y, r = 1.6, ring = red[1]) {
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx + 0.5, dy + 0.5);
      if (d <= r) b.pset(x + dx, y + dy, dy < 0 && dx < 0 ? beak[2] : beak[1]);
      else if (d <= r + 1) b.pset(x + dx, y + dy, dy < 0 ? O : ring);
    }
  b.pset(x, y, O);
  if (r >= 2) b.pset(x - 1, y, O);
}

/**
 * a gull's beak, open: the upper mandible from its root along `a` with its hooked tip, the lower
 * opened `gape` below it with the red spot near its tip, the red mouth between them. returns the tip
 */
function bill(b, x, y, a, len, w, gape) {
  const lower = a - gape;
  const frame = (ang) => (px, py) => {
    const dx = px - x, dy = py - y;
    return [dx * Math.cos(ang) + dy * Math.sin(ang), -dx * Math.sin(ang) + dy * Math.cos(ang)];
  };
  const box = (f) => fill(b, x - len - 4, y - len - 4, x + len + 4, y + len + 4, ...f);
  // the mouth: a wedge of red between the jaws, darkest down the throat, a tongue on its floor
  box([
    (px, py) => {
      const ang = Math.atan2(py - y, px - x), d = Math.hypot(px - x, py - y);
      const da = ((ang - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      return d < len * 0.78 && da < 0.1 && da > -gape - 0.1;
    },
    (px, py) => {
      const d = Math.hypot(px - x, py - y), ang = Math.atan2(py - y, px - x);
      const da = ((ang - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      if (d < len * 0.3) return O;
      if (da < -gape * 0.55 && d < len * 0.62) return red[1];
      return red[0];
    },
  ]);
  const jaw = (ang, l, ww, upper) => {
    const f = frame(ang);
    // the jaw's half width at k along it, thick at the root, the upper's tip hooked down over the lower's
    const shape = (k, off) => {
      const half = ww * (1 - (k / l) * 0.5);
      const hook = upper && k > l - 3 ? 1.8 - (l - k) * 0.3 : 0;
      return k >= -1 && k <= l && off <= half && off >= -half * (upper ? 0.5 : 1) - hook;
    };
    box([
      (px, py) => shape(...f(px, py)),
      (px, py) => {
        const [k, off] = f(px, py);
        const half = ww * (1 - (k / l) * 0.6);
        const lat = off / half;
        if (!upper && k > l - 4 && k < l - 1.5 && lat > -0.3 && lat < 0.7) return red[1];
        if (upper) return beak[lat > 0.3 ? 2 : lat > -0.5 ? 1 : 0];
        return beak[lat > -0.45 ? 1 : 0];
      },
    ]);
  };
  jaw(lower, len * 0.9, w * 0.85, false);
  jaw(a, len, w, true);
  return [x + Math.cos(a) * len, y + Math.sin(a) * len];
}

/** webbed feet: a pink paddle with three toes, the claws dark */
function foot(b, fx, fy, s, w = 4) {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -w; dx <= w; dx++) {
      if (Math.abs(dx) > w - (dy < 0 ? 1.5 : 0) + (dy > 0 ? 0 : 0)) continue;
      b.pset(fx + dx, fy + dy, dy < 0 ? pink[1] : pink[0]);
    }
  for (const dx of [-w, 0, w]) b.pset(fx + dx + s, fy + 1, O);
}

function front() {
  const b = new P.Buf(S, S);
  // the legs and feet, splayed under it
  form(b, [P.cap(43, 80, 41, 86, 1.6, 1.4), P.cap(54, 81, 56, 86, 1.6, 1.4)], () => pink, { k: 0.8 });
  foot(b, 40, 87, -1);
  foot(b, 57, 87, 1);
  // the body: a lump of down, a round chest, paler underneath; the head thrown back on top
  form(b, [P.ell(51, 76, 13, 10.5), P.ell(46, 73, 9, 9), P.ell(45, 61, 10, 9.5)], (x, y) => {
    const d = ((x - 46) / 7.5) ** 2 + ((y - 79) / 6.5) ** 2 + (P.hash(x, y, 7) - 0.5) * 0.7;
    return d < 1 ? [grey[2], white[0], white[1]] : grey;
  }, { k: 2 });
  // the wing stubs, ragged at their tips
  form(b, [P.ell(57, 72, 6, 8, 0.5)], () => grey, { k: 1.2, bias: -0.04 });
  for (const [x, y, dx, dy] of [[61, 78, 2, 3], [59, 79, 1, 3], [63, 76, 3, 2]]) for (let k = 0; k <= 2; k++) b.pset(x + Math.round((dx * k) / 2), y + Math.round((dy * k) / 2), grey[k ? 0 : 1]);
  // the crown's tufts, sticking up every which way
  for (const [x, y, dx, dy] of [[45, 52, -1, -4], [48, 53, 2, -4], [51, 55, 4, -2], [42, 53, -3, -3]])
    for (let k = 0; k <= 3; k++) b.pset(x + Math.round((dx * k) / 3), y + Math.round((dy * k) / 3), grey[k < 2 ? 2 : 3]);
  blotch(b, 30, 50, 70, 84, 41, [grey[2], grey[3]], 0.04);
  scruff(b, 26, 50, 72, 84, 43, 0.45);
  // the beak thrown open at the sky, crying out; its eye on you while it does
  bill(b, 38, 61, -2.5, 13, 2.8, 0.75);
  eye(b, 45, 58, 1.7, grey[0]);
  return P.selout(b, grey[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: a lump of speckled down, the wing stubs tucked at its sides, the head
  // thrown back so the open beak points up past it at the sky
  for (const s of [-1, 1]) {
    foot(b, 32 + s * 10, 62, s);
  }
  form(b, [P.ell(32, 45, 18, 17), P.ell(32, 30, 12, 10)], () => grey, { k: 2.4 });
  for (const s of [-1, 1]) {
    form(b, [P.ell(32 + s * 15, 46, 4.5, 8, s * 0.35)], () => grey, { k: 1.2, bias: -0.1 });
    for (const [dx, dy] of [[1, 3], [2, 3], [0, 4]]) for (let k = 0; k <= 2; k++) b.pset(32 + s * (16 + dx + Math.round(k * 0.5)), 53 + dy + k, grey[k ? 0 : 1]);
  }
  form(b, [P.ell(31, 22, 11, 10)], () => grey, { k: 1.8 });
  for (const [x, y, dx, dy] of [[32, 13, 1, -4], [35, 14, 3, -3], [29, 13, -2, -4]])
    for (let k = 0; k <= 3; k++) b.pset(x + Math.round((dx * k) / 3), y + Math.round((dy * k) / 3), grey[k < 2 ? 2 : 3]);
  blotch(b, 10, 12, 54, 64, 45, [grey[2], grey[3]], 0.05);
  scruff(b, 8, 10, 56, 64, 47, 0.3);
  bill(b, 23, 20, -2.3, 11, 2.6, 0.75);
  return P.selout(b, grey[1], O);
}

module.exports = { gullet: front(), gulletBack: back(), grey, white, beak, red, pink, form, fill, scruff, blotch, eye, bill, foot };
