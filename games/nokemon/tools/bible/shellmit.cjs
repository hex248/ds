// shellmit (#15), 96x96, three-quarters on: a small hermit crab living in a brass thimble lying on
// its side, the dimpled closed end back to the right, the open end towards us. one claw is far too
// big: it covers the doorway like a lid and holds the way in shut. above it, in a sliver of the dark,
// two eyes on stalks, watching. thin legs splay out under the rim.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const brass = P.hueRamp(5, { hue: 36, shift: 22, sat: 0.5, satDrop: 0.3, light: [0.12, 0.62] }).map(snap);
const crab = P.hueRamp(4, { hue: 10, shift: 18, sat: 0.4, satDrop: 0.25, light: [0.16, 0.6] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const LIGHT = norm([-0.55, -0.65, 0.52]);

/**
 * a surface of revolution, splatted point by point with a depth buffer: x right, y down, z towards
 * us. `axis` runs from the open end (at cx, cy) to the closed one, `radius(t)` gives its profile
 * along t in 0..len, and `paint` colours each point from its t, angle, light and which side faces us
 * (the inside shows through the opening). `marks` are [t, angle, colour(pixel, lit)] stamped
 * afterwards where they face us and nothing covers them: dimples, rivets, barnacles.
 */
function lathe(b, { cx, cy, axis, len, radius, paint, marks = [], spin = 0 }) {
  const a = norm(axis);
  const u = norm(Math.abs(a[1]) > 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, -1, 0]));
  const v = cross(a, u);
  const depth = new Float32Array(b.w * b.h).fill(-1e9);
  const dt = 0.2;
  const slope = (t) => (radius(Math.min(len, t + dt / 4)) - radius(Math.max(0, t - dt / 4))) / (dt / 2);
  const at = (t, th) => {
    const r = radius(t);
    const rad = [0, 1, 2].map((k) => Math.cos(th + spin) * u[k] + Math.sin(th + spin) * v[k]);
    const p = [0, 1, 2].map((k) => a[k] * t + rad[k] * r);
    const n = norm([0, 1, 2].map((k) => rad[k] - a[k] * slope(t)));
    return { x: Math.round(cx + p[0]), y: Math.round(cy + p[1]), z: p[2], n, r, lit: n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2] };
  };
  for (let t = 0; t <= len; t += dt / Math.max(1, (Math.abs(slope(t)) * dt) / 0.3)) {
    const steps = Math.max(24, Math.ceil(radius(t) * 2 * Math.PI * 3));
    for (let i = 0; i < steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      const q = at(t, th);
      if (q.x < 0 || q.y < 0 || q.x >= b.w || q.y >= b.h) continue;
      const j = q.y * b.w + q.x;
      if (q.z <= depth[j]) continue;
      depth[j] = q.z;
      const c = paint({ t, th, lit: q.lit, out: q.n[2] >= 0, x: q.x, y: q.y, r: q.r });
      if (c !== null) b.pset(q.x, q.y, c);
    }
  }
  for (const [t, th, colour] of marks) {
    const q = at(t, th);
    if (q.x < 0 || q.y < 0 || q.x >= b.w || q.y >= b.h || q.n[2] < 0.15) continue;
    if (depth[q.y * b.w + q.x] - q.z > 0.8) continue;
    const c = colour(b.get(q.x, q.y), q.lit, q);
    if (c !== null) b.pset(q.x, q.y, c);
  }
  return depth;
}

/** the thimble's profile: a rolled lip, a gentle taper, a dome on the closed end */
const THIMBLE = { len: 21, dome: 15 };
const thimbleRadius = (r0) => (t) => {
  const r = r0 - t * 0.12 + (t < 1.6 ? 0.7 : 0);
  if (t <= THIMBLE.dome) return r;
  const q = (t - THIMBLE.dome) / (THIMBLE.len - THIMBLE.dome);
  return r * Math.sqrt(Math.max(0, 1 - q * q * q));
};

/** the brass, lit from the top left: a bright rolled lip, a dark groove behind it, the body */
const thimblePaint = ({ t, lit, out, x, y }) => {
  if (!out) return t < 1.4 ? brass[1] : O;
  const i = P.band(clamp(0.5 + lit * 0.62), 5, x, y, 0.08);
  if (t < 1.6) return brass[Math.min(4, i + 1)];
  if (t < 2.4) return brass[Math.max(0, i - 1)];
  return brass[i];
};

/** the dimples, in staggered rows from the plain band up over the dome, each a step darker */
function dimples(r0, { pitch = 3, from = 4.5, upto = THIMBLE.len - 2 } = {}) {
  const out = [];
  const radius = thimbleRadius(r0);
  for (let row = 0, t = from; t < upto; row++) {
    const n = Math.max(3, Math.round((radius(t) * Math.PI * 2) / pitch));
    for (let k = 0; k < n; k++)
      out.push([t, ((k + (row % 2 ? 0.5 : 0)) / n) * Math.PI * 2, (c) => brass[Math.max(0, brass.indexOf(c) - 2)] ?? c]);
    // along the dome the rows close up
    const dr = Math.abs(radius(t + 0.5) - radius(t)) * 2;
    t += pitch / Math.sqrt(1 + dr * dr);
  }
  return out;
}

/** a thin jointed leg through its points, a darker joint at each knee */
function leg(b, pts, r = 1.3) {
  const prims = [];
  for (let i = 0; i < pts.length - 1; i++) prims.push(P.cap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r * (1 - i * 0.15), r * (0.85 - i * 0.15)));
  P.solid(b, prims, crab, { k: 0.8 });
  for (let i = 1; i < pts.length - 1; i++) b.pset(Math.round(pts[i][0]), Math.round(pts[i][1]), crab[0]);
}

/**
 * the big claw, seen flat on like a lid: a broad rounded palm, knobbled round its top edge, the
 * pincer's two short fingers curled under it at the front. rot tilts it, s mirrors it.
 */
function claw(b, { x, y, rx, ry, rot = 0, s = 1, knobs = 7 }) {
  const ca = Math.cos(rot), sa = Math.sin(rot);
  const at = (u, v) => [x + (u * ca - v * sa) * s, y + u * sa * s + v * ca];
  const [f0x, f0y] = at(-rx * 0.6, ry * 0.35);
  const [f1x, f1y] = at(-rx * 1.4, ry * 0.75);
  const [d0x, d0y] = at(-rx * 0.4, ry * 0.8);
  const [d1x, d1y] = at(-rx * 1.25, ry * 1.1);
  P.solid(b, [P.cap(d0x, d0y, d1x, d1y, ry * 0.3, ry * 0.12)], crab, { k: 1 });
  P.solid(b, [P.cap(f0x, f0y, f1x, f1y, ry * 0.36, ry * 0.14)], crab, { k: 1 });
  P.solid(b, [P.ell(x, y, rx, ry, rot * s)], crab, { k: 2.4 });
  // the knobbles round its rim, and its seam
  for (let i = 0; i < knobs; i++) {
    const ang = Math.PI * (1.1 + (i / (knobs - 1)) * 0.85);
    const [kx, ky] = at(Math.cos(ang) * rx * 0.78, Math.sin(ang) * ry * 0.78);
    b.pset(Math.round(kx), Math.round(ky), crab[3]);
    b.pset(Math.round(kx) + 1, Math.round(ky) + 1, crab[1]);
  }
  for (let k = -0.6; k <= 0.75; k += 0.05) {
    const [gx, gy] = at(k * rx, ry * (0.55 - k * 0.12) + k * k * 2);
    if (b.get(Math.round(gx), Math.round(gy)) >>> 24) b.pset(Math.round(gx), Math.round(gy), crab[0]);
  }
}

/** an eye on a stalk: glossy black, a glint, and a rim of the stalk round it so it shows in the dark */
function eye(b, x0, y0, x1, y1, r = 1.8) {
  P.solid(b, [P.cap(x0, y0, x1, y1 + 1, 1, 0.9)], crab, { k: 0.7 });
  for (let y = y1 - 3; y <= y1 + 2; y++)
    for (let x = x1 - 3; x <= x1 + 2; x++) if (Math.hypot(x - x1 + 0.5, y - y1 + 0.5) <= r + 0.8) b.pset(x, y, y < y1 ? crab[2] : crab[1]);
  for (let y = y1 - 2; y <= y1 + 1; y++) for (let x = x1 - 2; x <= x1 + 1; x++) if (Math.hypot(x - x1 + 0.5, y - y1 + 0.5) <= 1.8) b.pset(x, y, O);
  b.pset(x1 - 1, y1 - 1, R.fog[2]);
}

function front() {
  const b = new P.Buf(S, S);
  // the far legs, behind the thimble
  leg(b, [[60, 74], [70, 74], [74, 87]]);
  leg(b, [[54, 78], [64, 80], [65, 88]]);
  lathe(b, { cx: 43, cy: 64, axis: [0.84, -0.22, -0.5], len: THIMBLE.len, radius: thimbleRadius(14), paint: thimblePaint, marks: dimples(14) });
  // the eyes, peeking out of the top of the dark
  eye(b, 41, 62, 39, 56);
  eye(b, 44, 62, 45, 55);
  // the near legs and the little claw, out from under the lip
  leg(b, [[46, 78], [53, 83], [52, 88]]);
  P.solid(b, [P.ell(47, 80, 3, 2.2, -0.4), P.cap(45, 81, 42, 83, 1.2, 0.6)], crab, { k: 1 });
  leg(b, [[36, 80], [30, 85], [27, 88]]);
  // the claw: far too big, shut over the doorway like a lid
  claw(b, { x: 38, y: 71, rx: 10.5, ry: 11.5, rot: -0.15 });
  return P.selout(b, brass[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the thimble's dimpled closed end towards us, its open end away up the
  // screen, the big claw out past its lip and the eyes on their stalks peering over the top
  leg(b, [[18, 30], [8, 32], [4, 44]], 1.8);
  leg(b, [[46, 30], [56, 32], [60, 44]], 1.8);
  leg(b, [[20, 40], [11, 44], [8, 54]], 1.8);
  leg(b, [[44, 40], [53, 44], [56, 54]], 1.8);
  eye(b, 30, 12, 27, 4);
  eye(b, 34, 12, 37, 4);
  claw(b, { x: 49, y: 15, rx: 11, ry: 10, rot: -0.2 });
  lathe(b, { cx: 32, cy: 14, axis: [0, 0.86, 0.5], len: THIMBLE.len, radius: thimbleRadius(15), paint: thimblePaint, marks: dimples(15) });
  return P.selout(b, brass[1], O);
}

module.exports = { shellmit: front(), shellmitBack: back(), brass, crab, lathe, leg, claw, eye };
