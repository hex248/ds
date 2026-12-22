// brocklet (#49), 96x96, three-quarters on: a badger cub, all head and paws, trotting towards us from
// the left. warm grey grizzled fur, black legs and belly, a cream face with the two black stripes
// running from its nose back through its eyes to its little white-rimmed ears. long pale digging
// claws, still caked with churchyard soil, and in its mouth an old coin, worn smooth and gone green
// at the edge, that nobody has spent for centuries. from behind: the stripes running back over its
// crown, its grizzled back, the coin's edge showing past its cheek.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const ramp = (n, opt) => P.hueRamp(n, opt).map(snap);
// the line's colours: a warm grizzled grey, a soft black, a cream, and old coin gold gone green
const fur = ramp(4, { hue: 32, shift: 16, sat: 0.1, satDrop: 0.2, light: [0.2, 0.62] });
// the black's darkest tone is the outline itself, to spare a colour
const ink = [O, ...ramp(3, { hue: 250, shift: 10, sat: 0.14, satDrop: 0.2, light: [0.13, 0.32] }).slice(1)];
const cream = ramp(3, { hue: 44, shift: 14, sat: 0.3, satDrop: 0.2, light: [0.56, 0.88] });
const coin = ramp(3, { hue: 50, shift: 18, sat: 0.5, satDrop: 0.25, light: [0.34, 0.7] });
const tarnish = snap(P.col(P.hsl(150, 0.22, 0.36)));
const clamp = (v) => Math.max(0, Math.min(1, v));
const LIGHT = (() => {
  const l = Math.hypot(-0.55, -0.65, 0.52);
  return [-0.55 / l, -0.65 / l, 0.52 / l];
})();

/**
 * a body of blended shapes shaded from the top left, like P.solid, but each pixel takes its ramp
 * from `material(x, y)` (or none, to leave it), so stripes and patches keep the form's shading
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

/** distance from p to the segment a-b, and how far along it (0..1) */
function seg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const u = clamp(((px - ax) * dx + (py - ay) * dy) / l2);
  return [Math.hypot(px - ax - dx * u, py - ay - dy * u), u];
}

/** distance to a polyline, and how far along it (0..1) */
function along(px, py, pts) {
  let best = [1e9, 0];
  for (let i = 0; i < pts.length - 1; i++) {
    const [d, u] = seg(px, py, ...pts[i], ...pts[i + 1]);
    if (d < best[0]) best = [d, (i + u) / (pts.length - 1)];
  }
  return best;
}

/** grizzle: short pale and dark hairs flecked over the grey, thickest on the lit side */
function grizzle(b, x0, y0, x1, y1, seed, density = 0.16) {
  const marks = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const c = b.get(x, y);
      const i = fur.indexOf(c);
      if (i < 0 || fur.indexOf(b.get(x, y + 1)) < 0 || P.hash(x, y, seed) > density) continue;
      marks.push([x, y, i]);
    }
  for (const [x, y, i] of marks) {
    if (i < 3) b.pset(x, y, fur[i + 1]);
    if (i > 0) b.pset(x, y + 1, fur[i - 1]);
  }
}

/** a beady eye in the stripe: dark, a soft rim of the stripe round it and a cream glint */
function eye(b, x, y, big = false) {
  const r = big ? 1.9 : 1.3;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx + 0.5, dy + 0.5);
      if (d <= r + 0.9) b.pset(x + dx, y + dy, d <= r ? O : ink[2]);
    }
  b.pset(x - 1, y - 1, cream[2]);
  if (big) b.pset(x, y, cream[0]);
}

/** an old coin seen a little edge-on: a worn rim, a faint cross, green creeping in at the edge */
function oldCoin(b, cx, cy, rx, ry, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = x - cx, dy = y - cy, u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry;
      const d = Math.hypot(u, v);
      if (d > 1) continue;
      // the rim lit on its top left, the field a step down, the cross struck into it
      const lit = -u * 0.6 - v * 0.8;
      let col = d > 0.72 ? coin[lit > 0.1 ? 2 : lit > -0.45 ? 1 : 0] : coin[lit > 0.35 ? 2 : 1];
      // a worn head struck on it, facing left, and the beaded ring round it
      if (d > 0.56 && d < 0.72) col = coin[0];
      else if (Math.hypot(u + 0.05, v + 0.05) < 0.3 || (Math.abs(v + 0.05) < 0.1 && u > -0.5 && u < 0)) col = coin[lit > 0 ? 1 : 0];
      if (d > 0.72 && lit < -0.2 && P.hash(x, y, 9) < 0.7) col = tarnish;
      b.pset(x, y, col);
    }
}

/** clods of soil on the claws */
function soil(b, pts) {
  for (const [x, y] of pts) {
    b.pset(x, y, R.earth[1]);
    b.pset(x + 1, y, R.earth[1]);
    b.pset(x, y + 1, R.earth[1]);
  }
}

/** long pale digging claws off a paw, curving down */
function claws(b, x, y, s, n = 4, len = 4) {
  for (let i = 0; i < n; i++) {
    const cx = x + i * 2 * s;
    for (let k = 0; k < len; k++) b.pset(cx, y + k, k === 0 ? cream[2] : k < len - 1 ? cream[1] : cream[0]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  // the face: a cream mask, two black stripes from the nose back through the eyes to the ears. the
  // stripes run along these lines, the far one squeezed by the turn of the head
  const near = [[25, 69], [33, 65], [40, 60], [46, 51]];
  const far = [[24, 67], [28, 61], [32, 55], [35, 49]];
  const headPrims = [P.ell(39, 61, 13, 12), P.cap(37, 64, 24, 69, 8.5, 3.6), P.ell(33, 69, 8, 5.5)];
  const inHead = (x, y) => headPrims.some((q) => P.shapeHeight(q, x, y) > 0.3);
  const material = (x, y) => {
    if (!inHead(x, y)) return null;
    const [dn, un] = along(x, y, near), [df, uf] = along(x, y, far);
    if (dn < 2.9 - un * 0.5 && un > 0.04) return ink;
    if (df < 2 && uf > 0.04) return ink;
    return cream;
  };
  // the far legs, then the body: a round cub's barrel, a grey back, black underneath
  form(b, [P.cap(50, 76, 52, 86, 4, 3.4)], () => ink, { k: 1 });
  form(b, [P.ell(58, 71, 14, 11, -0.1), P.ell(67, 74, 9, 9.5), P.ell(48, 70, 9, 9.5)], (x, y) => {
    const belly = y > 77 - (x - 56) * 0.08 + (P.hash(x, 1, 3) < 0.5 ? 1 : 0);
    return belly ? ink : fur;
  });
  // the stub of a tail
  form(b, [P.ell(77, 67, 4, 3, -0.7)], () => fur);
  // the near legs, short, thick and black, the front paw out in front with its claws
  form(b, [P.cap(41, 73, 37, 86, 5, 4), P.cap(67, 78, 66, 87, 5, 4)], () => ink, { k: 1 });
  // the head: big for its body, the ears small and round with white rims
  for (const [x, y, r] of [[46, 50, 4], [35, 49, 3.4]]) {
    form(b, [P.ell(x, y, r, r * 0.9)], () => ink, { k: 0.8 });
    for (let dx = -1; dx <= 1; dx++) b.pset(x + dx, y - Math.round(r * 0.9) + 1, cream[dx < 1 ? 2 : 1]);
  }
  form(b, headPrims, material, { k: 1.6, bias: 0.06 });
  // where the cream face meets the grey neck, a few tufts
  for (const [x, y] of [[50, 57], [51, 60], [51, 64], [50, 68], [49, 71]]) if (b.get(x, y) === fur[1] || b.get(x, y) === fur[2]) b.pset(x, y, cream[0]);
  grizzle(b, 52, 58, 90, 78, 11, 0.07);
  // the nose, a black button on the end of the snout
  form(b, [P.ell(22.5, 69, 2.8, 2.3)], () => ink, { k: 0.6, bias: 0.15 });
  b.pset(21, 68, cream[0]);
  // the eyes, set in the stripes
  eye(b, 36, 63, true);
  eye(b, 28, 61);
  // the coin, held in its mouth under the snout
  oldCoin(b, 29, 76, 4.6, 5, 0.25);
  for (const [x, y] of [[25, 72], [26, 72], [27, 73], [32, 72], [33, 72]]) b.pset(x, y, cream[0]);
  // the claws, with the soil still on them
  claws(b, 33, 86, 1, 4, 3);
  claws(b, 62, 87, 1, 4, 2);
  soil(b, [[35, 87], [38, 86], [64, 88]]);
  return P.selout(b, fur[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: a broad grey back with its shoulders, the hind legs and stub tail at the
  // bottom, the head beyond with the stripes running back over its
  // crown, and the coin's edge past its cheek
  form(b, [P.cap(18, 54, 13, 64, 5.4, 4.6), P.cap(46, 54, 51, 64, 5.4, 4.6)], () => ink, { k: 1 });
  form(b, [P.ell(32, 48, 18, 14), P.ell(32, 36, 14, 9)], () => fur, { k: 2.2 });
  form(b, [P.ell(32, 61, 4.4, 3.4)], () => fur);
  for (const [x, y, r] of [[20, 13, 4.4], [44, 13, 4.4]]) {
    form(b, [P.ell(x, y, r, r * 0.9)], () => ink, { k: 0.8 });
    for (let dx = -1; dx <= 1; dx++) b.pset(x + dx, y - Math.round(r * 0.9) + 1, cream[dx < 1 ? 2 : 1]);
  }
  // the head from behind: cream down the middle and over the cheeks, a black stripe each side
  // running back from the eyes over the ears
  form(b, [P.ell(32, 22, 14, 11.5)], (x, y) => {
    const dx = Math.abs(x - 32) - (y - 12) * 0.2;
    if (dx < 3.6) return cream;
    if (dx < 8.6 && y < 31) return ink;
    return y < 28 ? cream : fur;
  }, { k: 1.6, bias: 0.05 });
  oldCoin(b, 16, 32, 3.4, 4, -0.3);
  grizzle(b, 12, 30, 52, 62, 13, 0.09);
  return P.selout(b, fur[1], O);
}

module.exports = { brocklet: front(), brockletBack: back(), fur, ink, cream, coin, tarnish, form, along, grizzle, eye, oldCoin, soil, claws };
