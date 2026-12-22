// gorsehog (#22, urchling's evolution), 96x96, three-quarters on: a big, heavy hedgehog, head up,
// its gorse coat grown long and thick and in full yellow flower. the flowers come through a crust of
// snow lying along its back: it's in bloom in the dead of winter, as it always is. the same rose-buff
// face, beady eye and black nose, stronger forepaws with claws, and the old key still caught in its
// spines.
const { P, RAMPS: R } = require("./palette.cjs");
const { gorse, skin, bloom, spike, coat, face, bead, key, flower } = require("./urchling.cjs");
const S = 96;
const O = R.outline[0];

/** which clumps flower: most of the lit and upper ones, the bigger blooms on top */
const blooms = (seed) => (u, r) => {
  const h = P.hash(Math.round(u[0] * 50), Math.round(u[1] * 50), seed);
  if (u[1] > 0.45 || h > 0.62 - u[2] * 0.15) return null;
  return h < 0.25 ? 2 : 1;
};

/**
 * a crust of snow lying along the top of the coat between x0 and x1: a lumpy drift resting on the
 * dense part of the spines, deepest mid-back, lit on top and grey underneath, and the flowers
 * pushing up through it all the same
 */
function snow(b, { x0, x1, seed, deep = 6, flowers = 6 }) {
  const solid = (x, y) => b.get(x, y) >>> 24 && b.get(x, y + 1) >>> 24 && b.get(x, y + 2) >>> 24;
  const tops = [];
  for (let x = x0; x <= x1; x++) {
    let top = 0;
    while (top < b.h - 3 && !solid(x, top)) top++;
    tops.push(top);
  }
  // smooth the line it rests on, so it lies over the spikes as a drift and not a fringe
  const sm = tops.map((_, i) => {
    let s = 0, n = 0;
    for (let k = -2; k <= 2; k++) if (tops[i + k] !== undefined) (s += tops[i + k]), n++;
    return Math.round(s / n) + 1;
  });
  const rng = P.rng(seed);
  for (let i = 0; i < sm.length; i++) {
    const x = x0 + i;
    const m = Math.sin((i / (sm.length - 1)) * Math.PI) ** 0.6;
    const depth = Math.max(1, Math.round(m * deep * (0.55 + P.noise(x * 0.25, 0, seed) * 0.7)));
    for (let y = sm[i]; y < sm[i] + depth; y++) b.pset(x, y, y - sm[i] < depth * 0.5 && i < sm.length * 0.8 ? R.fog[2] : R.fog[1]);
  }
  for (let k = 0; k < flowers; k++) {
    const i = Math.floor(sm.length * (0.12 + rng() * 0.76));
    flower(b, x0 + i, sm[i] + 1 + Math.floor(rng() * 2), 1, rng() > 0.5 ? 2 : 1);
  }
}

function front() {
  const b = new P.Buf(S, S);
  P.solid(b, [P.ell(56, 68, 22, 15)], [gorse[0], gorse[0], gorse[1], gorse[2]], { k: 1.6 });
  P.solid(b, [P.ell(50, 80, 15, 6)], skin, { k: 1.2, dark: 0.85 });
  // the hind feet, then the forelegs, sturdy, with claws
  for (const [fx, fy] of [[70, 85], [60, 87]]) {
    P.solid(b, [P.ell(fx, fy, 3.6, 2.2)], skin, { k: 0.8 });
    for (const d of [-2, 0, 2]) b.pset(fx + d - 1, fy + 2, skin[0]);
  }
  P.solid(b, [P.cap(43, 78, 40, 86, 4, 3.4), P.ell(39, 87, 4.4, 2.4)], skin, { k: 1 });
  for (const d of [-3, 0, 3]) b.pset(38 + d, 90, R.fog[1]);
  coat(b, {
    cx: 57,
    cy: 67,
    rx: 23,
    ry: 16,
    rz: 19,
    n: 190,
    len: 12,
    w: 3,
    sweep: [1.05, -0.3, -0.4],
    keep: ([ux, uy]) => uy < 0.6 && !(ux < -0.5 && uy > -0.15),
    seed: 31,
    base: false,
    buds: blooms(32),
  });
  snow(b, { x0: 40, x1: 74, seed: 33 });
  face(b, { x: 34, y: 72, r: 11.5, snout: [19, 75] });
  bead(b, 31, 69, 2.2);
  // the fringe over its brow
  for (const [x, y, a, l] of [[37, 61, -0.25, 9], [43, 60, -0.45, 10], [34, 64, 0.0, 8], [40, 65, -0.12, 8], [46, 66, -0.3, 8]])
    spike(b, x, y, Math.cos(a), Math.sin(a), l, 3.4, 2);
  // the old key, still caught on it
  spike(b, 76, 70, 0.92, -0.38, 7, 2.2, 2);
  key(b, 80, 69, 0.6, 11);
  return P.selout(b, gorse[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind, above and a little to its right: the flowering coat, snow along its crest, the head
  // at the far end with its snout to the left, the key hanging off its flank
  P.solid(b, [P.ell(14, 27, 7.5, 6.5), P.cap(11, 28, 2, 29, 4, 1.6)], skin, { k: 1.1 });
  P.solid(b, [P.ell(18, 21, 2.8, 2.6)], skin, { k: 0.8 });
  for (const [x, y] of [[1, 28], [2, 28], [1, 29], [2, 29], [0, 29]]) b.pset(x, y, O);
  for (const [fx, fy] of [[14, 60], [48, 61]]) P.solid(b, [P.ell(fx, fy, 4.5, 2.6)], skin, { k: 0.8 });
  coat(b, {
    cx: 34,
    cy: 40,
    rx: 24,
    ry: 17,
    rz: 18,
    n: 260,
    len: 11,
    w: 3.2,
    sweep: [0.55, 0.3, 0.75],
    seed: 34,
    keep: ([ux, uy]) => uy < 0.7 && !(ux < -0.7 && uy < 0),
    buds: blooms(35),
  });
  snow(b, { x0: 20, x1: 54, seed: 36, deep: 7 });
  key(b, 54, 44, 0.6, 11);
  return P.selout(b, gorse[1], O);
}

module.exports = { gorsehog: front(), gorsehogBack: back(), blooms, snow };
