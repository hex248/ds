// sorrowpie (#12, tallymag's evolution), 96x96, three-quarters on: a sleek grown magpie, long and
// slim, leaning forward low over its feet, its wings mantled out wide and low to either side so it's
// wide rather than tall, and a tail as long and straight as a blade laid out behind it. the same
// blue-black and white, the crown's tufts now two sleek flicks, the old tallies still scratched along
// its wings. it looks off to one side, at the one beside it that isn't there. from behind, the white
// patch on its back is an eye, open, looking back at you.
const { P, RAMPS: R } = require("./palette.cjs");
const { K, SH, W, tube, form, patch, eye, fill } = require("./magpip.cjs");
const { tally } = require("./tallymag.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));
// a little unevenness in the feathers, so they don't read as a comb
const vary = [1, 0.92, 0.97, 0.88, 1, 0.94, 0.9, 0.98, 0.93];

/** one feather from its root along an angle, tapering; `white` paints the middle of it white */
function feather(b, x, y, a, l, r, { white = false, sheen = true } = {}) {
  const c = Math.cos(a), s = Math.sin(a);
  tube(b, [[x, y, r], [x + c * l * 0.6, y + s * l * 0.6, r * 0.9], [x + c * l, y + s * l, 0.7]], { sheen, from: 0.15, to: 0.6 });
  if (!white) return;
  // lit on the side towards the top left
  const lit = -s - c > 0 ? 1 : -1;
  for (let k = l * 0.28; k < l * 0.74; k += 0.5)
    for (let w = -r + 0.5; w <= r - 0.5; w += 0.5) {
      const px = Math.round(x + c * k - s * w), py = Math.round(y + s * k + c * w);
      const side = (w / r) * lit;
      b.pset(px, py, W[side > 0.2 ? 2 : side > -0.45 ? 1 : 0]);
    }
}

/**
 * a spread wing, built back to front as a real one is: primaries fanning off the hand, white at the
 * root and black at the tip, longest near the wrist; secondaries off the arm, fanning from outward to
 * down and uneven, so the trailing edge is ragged; then the coverts over their roots, a soft mass
 * and a row of small feathers; then the arm's leading edge
 */
function wing(b, sx, sy, wx, wy, { prim, sec, len = 24, np = 6, ns = 7 }) {
  const [p0, p1] = prim, [s0, s1] = sec;
  const ax = wx - sx, ay = wy - sy, al = Math.hypot(ax, ay), ux = ax / al, uy = ay / al;
  // the trailing side: perpendicular to the arm, towards the secondaries
  let nx = -uy, ny = ux;
  if (nx * Math.cos(s1) + ny * Math.sin(s1) < 0) (nx = -nx), (ny = -ny);
  // primaries, the outermost first so the inner ones lie over them
  for (let i = 0; i < np; i++) {
    const f = i / (np - 1);
    const l = len * (1 - Math.abs(f - 0.25) * 0.5) * vary[i];
    feather(b, wx - ux * f * 2 + nx * f * 2, wy - uy * f * 2 + ny * f * 2, p0 + (p1 - p0) * f, l, 2.3, { white: true });
  }
  // secondaries, from the wrist in to the body
  for (let i = 0; i < ns; i++) {
    const f = i / (ns - 1);
    const t = 0.92 - f * 0.8;
    feather(b, sx + ax * t + nx * 2, sy + ay * t + ny * 2, s0 + (s1 - s0) * f, len * (0.62 - f * 0.12) * vary[(i + 3) % vary.length], 2.4);
  }
  // coverts over their roots
  form(b, [P.ell(sx + ax * 0.5 + nx * 3, sy + ay * 0.5 + ny * 3, al * 0.58, 4.5, Math.atan2(ay, ax))], { k: 0.9, sheen: 0.84 });
  for (let i = 0; i < 6; i++) {
    const t = 0.1 + i * 0.16;
    feather(b, sx + ax * t + nx * 4, sy + ay * t + ny * 4, Math.atan2(ny, nx) + (i - 2.5) * -0.08, 5 * vary[i + 1], 1.7, { sheen: false });
  }
  tube(b, [[sx, sy, 3.4], [wx, wy, 2.2]], { sheen: false });
  return { x: sx + ax * 0.5 + nx * 10, y: sy + ay * 0.5 + ny * 10 };
}

/** the blade of a tail: long, straight, graduated, the sheen streaking down its lit edge */
function blade(b, x0, y0, x1, y1, w) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  const at = (x, y) => {
    const t = ((x - x0) * ux + (y - y0) * uy) / l, d = -(x - x0) * uy + (y - y0) * ux;
    return { t, d, half: w * (t < 0.8 ? 1 - t * 0.35 : (1 - t) * 3.6) };
  };
  fill(
    b,
    Math.min(x0, x1) - w,
    Math.min(y0, y1) - w,
    Math.max(x0, x1) + w,
    Math.max(y0, y1) + w,
    (x, y) => {
      const { t, d, half } = at(x, y);
      return t >= 0 && t <= 1 && Math.abs(d) <= half;
    },
    (x, y) => {
      const { t, d, half } = at(x, y);
      const lat = -d / half;
      if (Math.abs(d) < 0.5 && t > 0.1) return K[0];
      if (t > 0.08 && t < 0.85 && lat > 0.3 && lat < 0.75) return lat > 0.45 && lat < 0.62 && t > 0.2 && t < 0.7 ? SH[1] : SH[0];
      return K[P.band(clamp(0.45 + lat * 0.5), 4, x, y, 0.3)];
    },
  );
}

/** lay `top` over `b`, with a dark line round it wherever it crosses what's already drawn */
function over(b, top) {
  const lined = P.selout(top, O, O);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const p = top.get(x, y);
      if (p >>> 24) b.pset(x, y, p);
      else if (lined.get(x + 1, y + 1) >>> 24 && b.get(x, y) >>> 24) b.pset(x, y, O);
    }
}

function front() {
  const b = new P.Buf(S, S);
  // behind: the blade of a tail on from the line of its back, the long thin legs, and the wings
  // flung up and out to either side
  blade(b, 60, 68, 94, 85, 3.6);
  const fw = wing(b, 56, 56, 72, 45, { prim: [-0.55, 0.45], sec: [0.75, 1.45], len: 25 });
  const nw = wing(b, 47, 58, 28, 49, { prim: [Math.PI + 0.55, Math.PI - 0.45], sec: [Math.PI - 0.75, Math.PI - 1.45], len: 26 });
  tally(b, Math.round(fw.x) - 3, Math.round(fw.y) - 3, 5, 4);
  tally(b, Math.round(nw.x) - 4, Math.round(nw.y) - 3, 5, 4);
  for (const [hx, fx] of [[46, 43], [53, 52]]) {
    tube(b, [[hx, 68, 1.5], [fx + 3, 78, 1], [fx, 85, 0.8]], { ramp: [K[0], K[1], K[2]], sheen: false });
    b.pset(fx + 3, 78, K[2]);
    for (const d of [-3, -2, -1, 0, 1, 2]) b.pset(fx + d, 86, K[d < 0 ? 2 : 1]);
  }
  // in front: a long slim body leaning forward, the head flowing out of it on the neck, white
  // underneath from the chest back to its legs, a white patch on the shoulder
  const t = new P.Buf(S, S);
  form(t, [P.ell(50, 64, 14, 6.5, 0.4), P.ell(41, 58, 6.5, 7), P.cap(40, 55, 36, 47, 4.5, 4.2), P.ell(35, 44, 6.5, 5.5)], {
    k: 1.4,
    sheen: 0.88,
    white: (x, y) => ((x - 51) / 9) ** 2 + ((y - 70) / 6.5) ** 2 < 1 + (P.hash(x, y, 35) - 0.5) * 0.25,
  });
  patch(t, 48, 59, 4.5, 2.6, 0.4);
  // two sleek flicks swept back off its crown
  for (const [x, y, dx, dy] of [[37, 40, 6, -2], [38, 42, 6, -1]]) tube(t, [[x, y, 1.2], [x + dx, y + dy, 0.5]], { sheen: false });
  // the face in profile, looking off to the side at nothing; a long sharp beak
  eye(t, 33, 43, 1.8);
  fill(t, 17, 41, 30, 48, (x, y) => x <= 29 && Math.abs(y - 45 + (29 - x) * 0.06) <= 2 - (29 - x) * 0.16, (x, y) => (y < 45 - (29 - x) * 0.06 ? K[3] : K[1]));
  over(b, t);
  return P.selout(b, K[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the wings half open at its sides, the blade of a tail down the middle,
  // and on its back, between the shoulders, the white eye looking back at you
  blade(b, 32, 46, 32, 64, 4);
  wing(b, 39, 32, 51, 25, { prim: [-0.6, 0.4], sec: [0.8, 1.45], len: 15, np: 5, ns: 6 });
  wing(b, 25, 32, 13, 25, { prim: [Math.PI + 0.6, Math.PI - 0.4], sec: [Math.PI - 0.8, Math.PI - 1.45], len: 15, np: 5, ns: 6 });
  form(b, [P.ell(32, 38, 9.5, 14), P.ell(32, 21, 7, 7), P.cap(32, 24, 32, 30, 5, 7)], { k: 1.4, sheen: 0.88 });
  for (const [x, y, dx, dy] of [[30, 14, -1, -4], [33, 14, 2, -3]]) tube(b, [[x, y, 1.2], [x + dx, y + dy, 0.5]], { sheen: false });
  // the eye: an almond of white, a dark iris and a glint
  fill(
    b,
    20,
    30,
    44,
    46,
    (x, y) => Math.abs(y - 38) <= 5.5 * Math.max(0, 1 - ((x - 32) / 10) ** 2),
    (x, y) => W[P.band(clamp(0.8 - (x - 32) / 22 - (y - 38) / 10), 3, x, y, 0.3)],
  );
  fill(b, 28, 34, 36, 42, (x, y) => Math.hypot(x - 32, y - 38) <= 3.4, (x, y) => (Math.hypot(x - 32, y - 38) <= 1.6 ? O : K[1]));
  b.pset(31, 36, W[2]);
  // the beak past its cheek
  for (const [x, y] of [[24, 21], [23, 21], [22, 22]]) b.pset(x, y, K[3]);
  return P.selout(b, K[1], O);
}

module.exports = { sorrowpie: front(), sorrowpieBack: back() };
