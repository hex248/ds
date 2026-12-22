// glasseel (#36), 96x96, side on: a baby eel no longer than a finger, rearing its head up off a loose
// coil. it's clear as glass: the light catches its edges and leaves its middle faint, so you see
// straight through it to the thread of its spine and the gut along its belly, and in the gut, a
// little red four-holed button it swallowed. two black dots for eyes, a soft fin round its tail.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

// the line's grey, and its clear-as-glass first form
const eelGrey = P.hueRamp(5, { hue: 212, shift: 18, sat: 0.13, satDrop: 0.2, light: [0.14, 0.62] }).map(snap);
const glass = P.hueRamp(5, { hue: 186, shift: 20, sat: 0.3, satDrop: 0.25, light: [0.34, 0.9] }).map(snap);
const button = P.hueRamp(3, { hue: 4, shift: 12, sat: 0.5, satDrop: 0.15, light: [0.24, 0.52] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const LIGHT = norm([-0.55, -0.65, 0.52]);

/** a catmull-rom point along control points of [x, y, z, r] at u in 0..1 */
function along(pts, u) {
  const n = pts.length - 1;
  const f = Math.min(n - 1e-6, Math.max(0, u * n));
  const i = Math.floor(f);
  const s = f - i;
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
  return [0, 1, 2, 3].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * s + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * s * s + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * s * s * s));
}

/**
 * an eel's body: a tube swept along control points of [x, y, z, r] (z towards us), splatted with a
 * depth buffer. returns a map of what's on top at each pixel: t (0 at the head, 1 at the tail), lat
 * (-1..1 across the body, positive on its back), its normal, lit and depth, for painting afterwards.
 */
function tube(w, h, pts) {
  const map = new Array(w * h).fill(null);
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const steps = Math.ceil(len * 5);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const [x, y, z, r] = along(pts, t);
    const [ax, ay] = along(pts, Math.max(0, t - 0.002));
    const [bx, by] = along(pts, Math.min(1, t + 0.002));
    const tl = Math.hypot(bx - ax, by - ay) || 1;
    // the back is on the left of the way it swims (head to tail)
    const px = (by - ay) / tl, py = -(bx - ax) / tl;
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const dx = xx + 0.5 - x, dy = yy + 0.5 - y;
        const d2 = dx * dx + dy * dy;
        if (d2 > r * r) continue;
        const hz = Math.sqrt(r * r - d2);
        const j = yy * w + xx;
        if (map[j] && map[j].z >= z + hz) continue;
        const n = [dx / r, dy / r, hz / r];
        map[j] = { t, lat: (dx * px + dy * py) / r, n, z: z + hz, cz: z, r, lit: n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2] };
      }
  }
  return map;
}

/** where the body's centre line passes, for spines and guts: [x, y, t] at each pixel step */
function spine(pts, off = 0) {
  const out = [];
  for (let k = 0; k <= 600; k++) {
    const t = k / 600;
    const [x, y, , r] = along(pts, t);
    const [ax, ay] = along(pts, Math.max(0, t - 0.002));
    const [bx, by] = along(pts, Math.min(1, t + 0.002));
    const tl = Math.hypot(bx - ax, by - ay) || 1;
    out.push([x + ((by - ay) / tl) * off * r, y - ((bx - ax) / tl) * off * r, t]);
  }
  return out;
}

/**
 * a soft fin down the back and round the tail: a membrane past the body's edge on its back (and its
 * belly past `belly`), from `from` to the tail, its height `fh(t)`. drawn before the body.
 */
function fin(b, pts, { from, belly = 1, fh, cols }) {
  for (let k = 0; k <= 900; k++) {
    const t = from + (k / 900) * (1 - from);
    const [x, y, , r] = along(pts, t);
    const [ax, ay] = along(pts, Math.max(0, t - 0.002));
    const [bx, by] = along(pts, Math.min(1, t + 0.002));
    const tl = Math.hypot(bx - ax, by - ay) || 1;
    const px = (by - ay) / tl, py = -(bx - ax) / tl;
    const sides = t >= belly ? [1, -1] : [1];
    for (const s of sides)
      for (let e = 0; e <= r + fh(t); e += 0.4) {
        const xx = Math.floor(x + px * s * e), yy = Math.floor(y + py * s * e);
        // a few soft rays through the membrane
        const ray = Math.floor(t * 60) % 3 === 0;
        b.pset(xx, yy, e > r + fh(t) - 1.2 ? cols[2] : ray ? cols[1] : cols[0]);
      }
  }
}

/**
 * the glass, lit like a glass rod rather than a solid: a clear flat middle, a bright rim all round
 * (brightest on the lit side), a dark band just inside the shaded edge where it bends the light, and
 * a sharp glint up on its top left
 */
function glassPaint(q) {
  const d = Math.hypot(q.n[0], q.n[1]);
  const s = d > 0.01 ? (q.n[0] * -0.65 + q.n[1] * -0.76) / d : 0;
  if (d > 0.8) return s > -0.1 ? glass[4] : glass[3];
  if (d > 0.45 && s < -0.25) return glass[0];
  if (q.lit > 0.86) return glass[4];
  if (d > 0.4 && s > 0.35) return glass[2];
  return glass[1];
}

/** a little four-holed button, seen through the glass */
function swallowed(b, cx, cy, r, inside) {
  cx = Math.floor(cx);
  cy = Math.floor(cy);
  for (let y = cy - Math.ceil(r); y <= cy + r; y++)
    for (let x = cx - Math.ceil(r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r || !inside(x, y)) continue;
      const lit = -(x - cx) - (y - cy);
      b.pset(x, y, d > r - 1 ? (lit > 1 ? button[1] : button[0]) : lit > 1 ? button[2] : button[1]);
    }
  for (const [hx, hy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.pset(cx + hx, cy + hy, button[0]);
}

function body(b, pts, { finFrom, finBelly, fh, eye, gut, pec }) {
  const ink = new P.Buf(b.w, b.h);
  fin(ink, pts, { from: finFrom, belly: finBelly, fh, cols: [glass[3], glass[1], glass[4]] });
  const map = tube(b.w, b.h, pts);
  const top = new P.Buf(b.w, b.h);
  // the little pectoral fin, a fan on its near side behind the head
  if (pec) {
    const [px, py, ang] = pec;
    for (let a = -0.6; a <= 0.6; a += 0.04)
      for (let e = 0; e <= 4.5 - Math.abs(a) * 2; e += 0.4) {
        const x = Math.floor(px + Math.cos(ang + a) * e), y = Math.floor(py + Math.sin(ang + a) * e);
        top.pset(x, y, e > 3.6 - Math.abs(a) * 2 ? glass[4] : Math.round(a * 8) % 3 === 0 ? glass[3] : glass[2]);
      }
  }
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const q = map[y * b.w + x];
      if (q) ink.pset(x, y, glassPaint(q));
    }
  const front = (x, y, t) => {
    const q = map[y * b.w + x];
    return q && Math.abs(q.t - t) < 0.06;
  };
  // the spine, a fine dashed thread down its middle, and the gut, a fainter one along its belly
  for (const [x, y, t] of spine(pts, 0.05)) {
    const xi = Math.floor(x), yi = Math.floor(y);
    if (t > 0.08 && t < 0.97 && front(xi, yi, t)) ink.pset(xi, yi, Math.floor(t * 90) % 4 === 3 ? glass[1] : eelGrey[1]);
  }
  for (const [x, y, t] of spine(pts, -0.5)) {
    const xi = Math.floor(x), yi = Math.floor(y);
    if (t > gut[0] && t < gut[1] && front(xi, yi, t) && ink.get(xi, yi) === glass[1]) ink.pset(xi, yi, glass[0]);
  }
  // faint muscle chevrons down its flank
  const sp = spine(pts, 0);
  for (let k = 70; k < 560; k += 16) {
    const [cx, cy, t] = sp[k];
    const [nx, ny] = sp[k + 4];
    const tl = Math.hypot(nx - cx, ny - cy) || 1;
    const tx = (nx - cx) / tl, ty = (ny - cy) / tl;
    const r = along(pts, t)[3] * 0.7;
    for (let e = -r; e <= r; e += 0.5) {
      const xi = Math.floor(cx + ty * e - tx * Math.abs(e) * 0.6), yi = Math.floor(cy - tx * e - ty * Math.abs(e) * 0.6);
      if (front(xi, yi, t) && ink.get(xi, yi) === glass[1]) ink.pset(xi, yi, glass[2]);
    }
  }
  // the button, lodged in the gut
  const [bx, by] = spine(pts, -0.12)[Math.round(gut[2] * 600)];
  swallowed(ink, bx, by, gut[3], (x, y) => front(x, y, gut[2]));
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (top.get(x, y) >>> 24) ink.pset(x, y, top.get(x, y));
  // a black dot of an eye, with a glint
  const [ex, ey, er] = eye;
  for (let y = Math.floor(ey - er); y <= ey + er; y++) for (let x = Math.floor(ex - er); x <= ex + er; x++) if (Math.hypot(x + 0.5 - ex, y + 0.5 - ey) <= er) ink.pset(x, y, O);
  ink.pset(Math.floor(ex - er * 0.4), Math.floor(ey - er * 0.4), glass[4]);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (ink.get(x, y) >>> 24) b.pset(x, y, ink.get(x, y));
  return map;
}

function front() {
  const b = new P.Buf(S, S);
  // the head reared up front left, the body dropping to a loose coil on the ground, the tail curling up
  const pts = [
    [26, 58, 6, 2.6],
    [30, 57, 6, 5.2],
    [36, 58, 6, 4.4],
    [43, 63, 5, 4.6],
    [46, 71, 5, 5.2],
    [43, 79, 5, 5.8],
    [42, 86, 4, 4.6],
    [51, 89, 3, 3.8],
    [61, 88, 2, 3.2],
    [69, 85, 1, 2.6],
    [74, 80, 0, 1.6],
    [76, 74, 0, 0.8],
  ];
  body(b, pts, { finFrom: 0.5, finBelly: 0.7, fh: (t) => 0.5 + (t - 0.5) * 6, eye: [31.5, 56, 2], gut: [0.12, 0.6, 0.39, 3.6], pec: [39, 63, 2.4] });
  // a small mouth
  for (const [x, y] of [[27, 59], [28, 60], [29, 60]]) b.pset(x, y, glass[0]);
  return P.selout(b, glass[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the coil round the bottom of the frame, the head reared up and away, and
  // the button showing through its back
  const pts = [
    [30, 14, -4, 5],
    [32, 20, -1, 5.6],
    [33, 30, 2, 6],
    [28, 40, 6, 6],
    [18, 48, 8, 5.6],
    [14, 56, 6, 5.2],
    [24, 60, 8, 4.8],
    [40, 60, 6, 4.4],
    [52, 54, 2, 3.6],
    [54, 44, 0, 2.6],
    [50, 38, 0, 1.4],
  ];
  body(b, pts, { finFrom: 0.6, finBelly: 0.75, fh: (t) => 1 + (t - 0.6) * 8, eye: [26.5, 13, 1.4], gut: [0.12, 0.6, 0.3, 4] });
  return P.selout(b, glass[1], O);
}

module.exports = { glasseel: front(), glasseelBack: back(), eelGrey, glass, button, along, tube, spine, fin, LIGHT, clamp };
