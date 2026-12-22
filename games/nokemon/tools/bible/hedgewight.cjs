// hedgewight (#23, gorsehog's evolution), 96x96, head-on: a tall stretch of hedgerow up on two long
// knotted root legs, the same dark gorse grown up and out instead of swept back, still in flower
// here and there. high in the leaves, a dark hollow with a face in it: two pale eyes and the old
// pointed snout and black nose. it stood so still for so long that the hedge grew round a fence
// rail, which now goes right through it and sticks out both sides; off one end of it the old key
// still dangles on a string.
const { P, RAMPS: R } = require("./palette.cjs");
const { gorse, skin, spike, coat, key, fill } = require("./urchling.cjs");
const { blooms } = require("./gorsehog.cjs");
const S = 96;
const O = R.outline[0];
const wood = [R.wood[1], R.wood[2], R.wood[4]];

/** a knotted woody limb along a polyline of [x, y, radius], lit from the top left, with a knot at each joint */
function limb(b, pts) {
  const prims = [];
  for (let i = 0; i < pts.length - 1; i++) prims.push(P.cap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2]));
  P.solid(b, prims, wood, { k: 0.7 });
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    b.pset(Math.round(x), Math.round(y), wood[0]);
    b.pset(Math.round(x) - 1, Math.round(y) - 1, wood[2]);
  }
}

/** a weathered fence rail from (x0, y0) to (x1, y1), h thick: lit top edge, grain, splintered ends */
function rail(b, x0, y0, x1, y1, h, seed) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  fill(
    b,
    Math.min(x0, x1) - h,
    Math.min(y0, y1) - h,
    Math.max(x0, x1) + h,
    Math.max(y0, y1) + h,
    (x, y) => {
      const t = (x - x0) * ux + (y - y0) * uy, d = -(x - x0) * uy + (y - y0) * ux;
      // the ends broken off ragged
      const end = Math.min(t, l - t);
      return t >= 0 && t <= l && Math.abs(d) <= h / 2 && end >= (P.hash(Math.round(d * 2), t < l / 2 ? 1 : 2, seed) * 3) - 0.5;
    },
    (x, y) => {
      const t = (x - x0) * ux + (y - y0) * uy, d = -(x - x0) * uy + (y - y0) * ux;
      if (d < -h / 2 + 1) return wood[2];
      if (d > h / 2 - 1) return wood[0];
      return P.noise(t * 0.25, d * 1.5, seed) > 0.62 ? wood[0] : wood[1];
    },
  );
}

/** the face in the leaves: a dark hollow, two pale eyes, the snout and its black nose pushed out of it */
function hollow(b, x, y, rx, ry, { eyes = true } = {}) {
  fill(
    b,
    x - rx - 1,
    y - ry - 1,
    x + rx + 1,
    y + ry + 1,
    (xx, yy) => ((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 + (P.noise(xx * 0.6, yy * 0.6, 9) - 0.5) * 0.5 <= 1,
    (xx, yy) => (((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 > 0.6 && yy > y ? gorse[0] : O),
  );
  if (!eyes) return;
  for (const s of [-1, 1]) {
    const ex = x + s * rx * 0.45, ey = y - ry * 0.2;
    for (let k = -1; k <= 1; k++) b.pset(Math.round(ex + k), Math.round(ey + (k * s > 0 ? 1 : 0)), R.fog[2]);
  }
  // the snout, pointed at us out of the dark
  const sx = x, sy = y + ry * 0.45;
  P.solid(b, [P.cap(sx, sy - 3, sx, sy + 2, 3.2, 1.6)], [wood[0], skin[1], skin[2]], { k: 0.9 });
  fill(b, sx - 2, sy + 1, sx + 2, sy + 4, (xx, yy) => Math.hypot(xx - sx, yy - sy - 2.5) <= 1.6, () => O);
  b.pset(sx - 1, sy + 2, skin[2]);
}

/** fewer flowers than gorsehog's, on the hedge's lit top only */
const sparse = (seed) => {
  const f = blooms(seed);
  return (u, r) => (u[1] < -0.2 && P.hash(Math.round(u[0] * 40), Math.round(u[2] * 40), seed + 1) < 0.5 ? f(u, r) : null);
};

/** a hedgerow's length: a dark body of overlapping lumps, then the gorse over each, far ones first */
function hedge(b, lumps, { seed, len, w, sweep, bias }) {
  P.solid(b, lumps.map(([x, y, rx, ry]) => P.ell(x, y, rx * 0.95, ry * 0.92)), [gorse[0], gorse[0], gorse[1], gorse[2]], { k: 1.8 });
  lumps
    .map((l, i) => [l, i])
    .sort((p, q) => (p[0][4] ?? 0) - (q[0][4] ?? 0))
    .forEach(([[x, y, rx, ry], i]) =>
      coat(b, { cx: x, cy: y, rx, ry, rz: Math.min(rx, ry), n: Math.round(rx * ry * 0.75), len, w, sweep, keep: ([, uy]) => uy < 0.9, seed: seed + i, base: false, buds: sparse(seed + 10 + i), bias }),
    );
}

/** the key on a loop of string, hung from (x, y) */
function hung(b, x, y, l = 10) {
  for (let k = 0; k < 4; k++) b.pset(x, y + k, wood[0]);
  key(b, x, y + 6, Math.PI / 2, l, [skin[1], skin[2]]);
}

function front() {
  const b = new P.Buf(S, S);
  // the legs: long and knotted, rooted feet splayed on the ground
  for (const s of [-1, 1]) {
    limb(b, [[48 + s * 9, 60, 4.2], [48 + s * 13, 72, 3.2], [48 + s * 12, 83, 2.6]]);
    // the feet: roots splayed out over the ground
    const fx = 48 + s * 12;
    for (const a of [-0.6, 0.15, 0.9]) limb(b, [[fx, 83, 2.2], [fx + s * Math.cos(a) * 6, 86 + Math.sin(a) * 1.2, 1]]);
  }
  // the rail behind its middle, then the hedge grown round it: three lumps, wider than tall
  rail(b, 0, 60, 95, 53, 5, 41);
  hedge(
    b,
    [
      [27, 52, 16, 12, 0],
      [69, 51, 16, 12, 0],
      [48, 48, 18, 14, 1],
    ],
    { seed: 43, len: 8, w: 3, sweep: [0, -0.8, 0.15], bias: (x, y) => -(x - 40) / 90 - (y - 42) / 30 },
  );
  // the rail's ends, coming out of the hedge both sides, leaves grown back over where it goes in
  rail(b, 0, 60, 14, 58.95, 5, 41);
  rail(b, 82, 53.95, 95, 53, 5, 41);
  for (const [x, y, a] of [[13, 60, -2.3], [14, 57, -1.9], [83, 54, -1.2], [82, 57, -0.9]]) spike(b, x, y, Math.cos(a), Math.sin(a), 6, 2.6, 2);
  hollow(b, 48, 44, 10, 8);
  for (const [x, y, a] of [[41, 36, 1.9], [46, 35, 1.6], [51, 35, 1.45], [56, 37, 1.15]]) spike(b, x, y, Math.cos(a), Math.sin(a), 5, 2.6, 2);
  hung(b, 91, 56);
  return P.selout(b, gorse[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind: the hedge's broad back, a little flower on its top, the rail through it both sides
  // with the key hung off one end, and the tops of the legs below; no face this side
  for (const s of [-1, 1]) limb(b, [[32 + s * 7, 50, 3.6], [32 + s * 10, 58, 3], [32 + s * 10, 66, 2.6]]);
  rail(b, 0, 40, 64, 36, 4, 45);
  hedge(
    b,
    [
      [20, 36, 12, 11, 0],
      [44, 36, 12, 11, 0],
      [32, 31, 14, 13, 1],
    ],
    { seed: 46, len: 7, w: 3, sweep: [0, -0.8, 0.25], bias: (x, y) => -(x - 28) / 60 - (y - 28) / 22 },
  );
  rail(b, 0, 40, 9, 39.45, 4, 45);
  rail(b, 55, 36.55, 64, 36, 4, 45);
  for (const [x, y, a] of [[9, 41, -2.2], [55, 37, -1.0]]) spike(b, x, y, Math.cos(a), Math.sin(a), 5, 2.4, 2);
  hung(b, 4, 41, 9);
  return P.selout(b, gorse[1], O);
}

module.exports = { hedgewight: front(), hedgewightBack: back() };
