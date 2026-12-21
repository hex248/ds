// sparkgrub (#17), 96x96, three-quarters on: a fat dusky caterpillar rearing its front half up off the
// ground, every segment's hair stood straight out on end with static. a pale stripe down its side is
// marked off in dark ticks like a dial's. the tip of its tail curls up and glows a cold electric blue,
// and its head is turned away from it, as if looking for some other light.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

// shared with gloamoth: the dusky body, its static hair and the spark's cold light
const body = P.hueRamp(5, { hue: 24, shift: 20, sat: 0.2, satDrop: 0.25, light: [0.12, 0.5] }).map(snap);
const hair = [R.bone[1], R.bone[2], R.bone[3]];
const spark = ["#5a9cc5", "#a4deee", "#eef6f6"].map((h) => {
  const n = parseInt(h.slice(1), 16);
  return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
});
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a straight bristle from (x, y) along an angle, dark at the root and pale at the tip */
function bristle(b, x, y, ang, len, lit) {
  for (let k = 0; k <= len; k++) {
    const c = k === len ? hair[2] : k > len / 2 ? hair[lit ? 2 : 1] : hair[lit ? 1 : 0];
    b.pset(Math.round(x + Math.cos(ang) * k), Math.round(y + Math.sin(ang) * k), c);
  }
}

/** a segment's hair: a dense ragged ruff, every strand stood on end, longest over the top */
function fuzz(b, cx, cy, r, from, to, seed, long = 1) {
  const n = Math.round((to - from) * (r + 3));
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    const spike = i % 3 === 0 ? 2 + Math.round(P.noise(i * 0.7, seed, 71) * 4 * long) : 0;
    const len = Math.round(2 + P.noise(i * 0.5, seed, 72) * 2 + Math.max(0, -Math.sin(a)) * 1.5) + spike;
    bristle(b, cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1), a, len, Math.cos(a) + Math.sin(a) < 0.2);
  }
}

/** short hairs over a segment's skin, so it reads as fuzz rather than a smooth tube */
function flecks(b, cx, cy, r, seed) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r - 1 || !(b.get(x, y) >>> 24) || P.noise(x * 0.9, y * 0.9, seed) < 0.7) continue;
      const lit = x - cx + (y - cy) < 0;
      if (!lit) continue;
      b.pset(x, y, lit ? hair[1] : body[1]);
      if (lit && d < r - 2) b.pset(x, y + 1, body[2]);
    }
}

/** the glowing tip: a cold bulb with a dithered halo */
function glow(b, x, y, r) {
  for (let yy = Math.floor(y - r - 3); yy <= y + r + 3; yy++)
    for (let xx = Math.floor(x - r - 3); xx <= x + r + 3; xx++) {
      const d = Math.hypot(xx - x, yy - y);
      if (d <= r) b.pset(xx, yy, d < r * 0.45 ? spark[2] : d < r * 0.8 ? spark[1] : spark[0]);
      else if (d <= r + 1.8 && (xx + yy) % 2 === 0 && !(b.get(xx, yy) >>> 24)) b.pset(xx, yy, spark[0]);
    }
}

/** stray sparks crackling in the hair: a pixel, or a little cross */
function sparks(b, pts) {
  for (const [x, y, big] of pts) {
    b.pset(x, y, spark[2]);
    if (big) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.pset(x + dx, y + dy, spark[1]);
  }
}

// the segments, tail to head: along the ground on the right, then rearing up on the left
const SEG = [
  [70, 80, 4],
  [63, 83, 5],
  [55, 84, 5.8],
  [47, 83, 6.4],
  [40, 80, 6.6],
  [36, 76, 6.6],
  [35, 71, 6.2],
];

function front() {
  const b = new P.Buf(S, S);
  // the tail's curl, rising behind the last segment to the glowing tip
  P.solid(b, [P.cap(70, 80, 76, 73, 3.4, 2.4), P.cap(76, 73, 76, 67, 2.4, 2)], body, { k: 1.2 });
  // hair first along the back, so the body sits in front of its roots
  SEG.forEach(([x, y, r], i) => fuzz(b, x, y, r, -Math.PI * (i > 4 ? 1.05 : 0.95), -Math.PI * 0.05, i));
  // prolegs: little dark stubs under the ground segments
  for (const [x, y] of [[45, 89], [53, 90], [61, 88], [68, 85]]) P.solid(b, [P.cap(x, y - 3, x, y, 2, 1.6)], body, { k: 1 });
  P.solid(b, SEG.map(([x, y, r]) => P.ell(x, y, r, r)), body, { k: 1.1 });
  SEG.forEach(([x, y, r], i) => flecks(b, x, y, r, 80 + i));
  // the creases between segments
  for (let i = 0; i < SEG.length - 1; i++) {
    const [x0, y0, r0] = SEG[i];
    const [x1, y1, r1] = SEG[i + 1];
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = (r0 + r1) / 2;
    const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny);
    for (let k = -r * 0.8; k <= r * 0.8; k += 0.5) b.pset(Math.round(mx + (nx / nl) * k), Math.round(my + (ny / nl) * k), body[0]);
  }
  // the head: round, turned away to the left, away from its own light
  fuzz(b, 33, 62, 8.5, -Math.PI * 1.1, -Math.PI * 0.1, 9, 0.7);
  P.solid(b, [P.ell(33, 62, 8.5, 8)], body, { k: 1.2 });
  // a dark face plate, a row of small black eyes and pincer jaws
  for (let y = 59; y <= 70; y++)
    for (let x = 24; x <= 34; x++) if (Math.hypot((x - 28) / 5, (y - 65) / 5.5) <= 1 && b.get(x, y) >>> 24) b.pset(x, y, y < 62 ? body[2] : body[1]);
  for (const [x, y] of [[25, 62], [29, 61]]) {
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 2; dx++) b.pset(x + dx, y + dy, O);
    b.pset(x, y, spark[1]);
  }
  for (const [x, y] of [[25, 69], [26, 70], [29, 70], [30, 69]]) b.pset(x, y, body[0]);
  // the tip and its light
  glow(b, 76, 64, 3.2);
  sparks(b, [[19, 56, 1], [58, 69, 0], [47, 67, 1], [66, 72, 0], [20, 52, 0]]);
  return P.selout(b, body[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and a little above: the tail end nearest, low in the frame, the segments receding
  // and curving away to the left, then rearing up in the middle to the back of the head; the tail
  // curls up to one side with its glowing tip
  const segs = [
    [37, 56, 9.5],
    [28, 53, 8.5],
    [22, 48, 7.5],
    [22, 43, 7],
    [25, 38, 6.6],
  ];
  // the farthest segments first, each nearer one over the last, a dark crease where it overlaps
  segs
    .slice()
    .reverse()
    .forEach(([x, y, r], i) => {
      fuzz(b, x, y, r, -Math.PI * 1.15, -Math.PI * 0.85, 20 + i, 0.4);
      fuzz(b, x, y, r, -Math.PI * 0.15, Math.PI * 0.15, 25 + i, 0.4);
      P.solid(b, [P.ell(x, y, r, r * 0.78)], body, { k: 1.2 });
      flecks(b, x, y, r * 0.6, 90 + i);
      for (let a = -Math.PI * 0.9; a <= -Math.PI * 0.1; a += 0.05)
        b.pset(Math.round(x + Math.cos(a) * (r - 0.5)), Math.round(y + Math.sin(a) * (r * 0.78 - 0.5)), body[0]);
      // a crest of hair on end along its spine
      for (let k = -1; k <= 1; k++) bristle(b, x + k * 2, y - r * 0.55, -Math.PI / 2 + k * 0.18, 2 + ((k + i + 9) % 2) * 2, k < 1);
    });
  // the back of the head, raised over the rearing front: smooth and dark, its hair on end
  fuzz(b, 29, 30, 7.5, -Math.PI * 1.1, Math.PI * 0.1, 30, 0.3);
  P.solid(b, [P.ell(29, 30, 7.5, 7)], body, { k: 1.2 });
  // the tail, curling up off the nearest segment to the right
  fuzz(b, 50, 50, 3, -Math.PI * 0.9, Math.PI * 0.2, 40, 0.5);
  P.solid(b, [P.cap(44, 57, 51, 50, 4, 3), P.cap(51, 50, 53, 42, 3, 2.4)], body, { k: 1.2 });
  glow(b, 53, 39, 3.2);
  sparks(b, [[13, 34, 1], [44, 28, 0], [8, 54, 0]]);
  return P.selout(b, body[2], O);
}

module.exports = { sparkgrub: front(), sparkgrubBack: back(), body, hair, spark, bristle, fuzz, glow, sparks };
