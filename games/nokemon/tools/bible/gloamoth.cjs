// gloamoth (#18, sparkgrub's evolution), 96x96, head-on, wings spread wide: a big dusky moth with
// sparkgrub's dusky hide and its static, now a ruff of hair stood on end round its thorax, and
// feathered antennae. each forewing is marked like an old radio's tuning dial, a cream band of tick
// marks round the wing's root with a needle across it, the two needles tuned to different stations.
// the hindwings carry eyespots, and one of them is shut mid-blink. bright dust crackles off it.
const { P, RAMPS: R } = require("./palette.cjs");
const { body, hair, spark, fuzz, bristle, sparks, glow } = require("./sparkgrub.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));
const amber = [R.lantern[1], R.lantern[2]];
const red = R.abyss[3];

const inside = (poly, x, y) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/** a wing: a polygon round its root, coloured by how far out from the root each pixel is */
function wing(b, poly, root, paint) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
      if (!inside(poly, x + 0.5, y + 0.5)) continue;
      // how far to the edge along this ray from the root
      const dx = x + 0.5 - root[0], dy = y + 0.5 - root[1], d = Math.hypot(dx, dy) || 1;
      let edge = d;
      while (inside(poly, root[0] + (dx / d) * edge, root[1] + (dy / d) * edge) && edge < 200) edge += 0.5;
      b.pset(x, y, paint(x, y, d / edge, Math.atan2(dy, dx), edge - d));
    }
}

/** the moth, drawn about a centre line cx and scaled, so the back can reuse it */
function moth(b, { cx, top, k, needles, face, shut }) {
  const X = (x) => cx + (x - 48) * k;
  const Y = (y) => top + (y - 26) * k;
  const pt = (s, [x, y]) => [X(48 - s * (x - 48)), Y(y)];
  for (const s of [-1, 1]) {
    // the hindwing first, under the forewing: dusky, a dark margin, an eyespot
    const hroot = pt(s, [45, 57]);
    const hind = [[45, 55], [30, 56], [16, 62], [9, 72], [13, 83], [24, 89], [34, 84], [41, 74], [45, 64]].map((p) => pt(s, p));
    const eye = pt(s, [24, 74]);
    const er = 6.5 * k;
    wing(b, hind, hroot, (x, y, t, a, gap) => {
      const e = Math.hypot(x - eye[0], y - eye[1]) / er;
      if (e <= 1) {
        // the eyespot: one open, the other shut mid-blink
        if (s !== shut) {
          const g = Math.hypot(x - eye[0] + 1 * k, y - eye[1] + 1.5 * k) / er;
          return g < 0.22 ? spark[2] : e < 0.45 ? O : e < 0.78 ? (y < eye[1] ? amber[1] : amber[0]) : body[0];
        }
        // shut: the same ring, the lid down over the middle, its edge a dark curve
        const edge = eye[1] + Math.cos(((x - eye[0]) / er) * 1.3) * 1.5 * k;
        if (e > 0.82) return body[0];
        if (e > 0.62) return y < eye[1] ? amber[1] : amber[0];
        if (Math.abs(y - edge) < 0.8) return O;
        return y < edge ? body[2] : body[1];
      }
      if (gap < 1.5 * k) return body[0];
      if (gap < 2.5 * k && (x + y) % 2) return body[0];
      if (Math.abs(gap - 4.5 * k - Math.sin(a * 14) * 0.8) < 0.5) return body[3];
      const v = 0.75 - t * 0.35 - (s > 0 ? 0.08 : 0) + (P.noise(x * 0.3, y * 0.3, 5) - 0.5) * 0.25;
      return body[1 + P.band(clamp(v), 3, x, y, 0.3)];
    });
    // the lashes on the shut eye
    if (s === shut) for (const dx of [-3, 0, 3]) {
        const lx = Math.round(eye[0] + dx * k), ly = Math.round(eye[1] + Math.cos((dx / 6.5) * 1.3) * 1.5 * k);
        b.pset(lx + Math.sign(dx), ly + 1, O);
        b.pset(lx + Math.sign(dx), ly + 2, O);
      }
    // the forewing: the dial round its root, ticks, the needle, a dark margin
    const root = pt(s, [46, 50]);
    const fore = [[46, 47], [36, 39], [22, 33], [8, 29], [2, 33], [4, 43], [11, 53], [24, 60], [40, 58], [46, 53]].map((p) => pt(s, p));
    const needle = needles[s < 0 ? 0 : 1];
    wing(b, fore, root, (x, y, t, a, gap) => {
      // mirror the angle so both dials read from the leading edge round
      const m = s < 0 ? Math.PI - a : a;
      const deg = ((((m * 180) / Math.PI + 540) % 360) - 180);
      const dist = Math.hypot(x + 0.5 - root[0], y + 0.5 - root[1]);
      if (dist < 30 * k && dist > 12 * k && Math.abs(Math.sin(((deg - needle) * Math.PI) / 180)) * dist < 0.6 && Math.cos(((deg - needle) * Math.PI) / 180) > 0) return red;
      if (gap < 1.5 * k) return body[0];
      // the scale: an arc round the root, a cream band between two dark rules, ticks off the outer one
      const r = dist / k;
      if (r > 19 && r < 28 && gap > 2 * k) {
        if (r < 20.2 || r > 26.8) return body[0];
        const step = ((deg + 360) * Math.PI * 23.5 * k) / 180;
        const i = Math.round(step / 3);
        if (Math.abs(step - i * 3) * (r / 23.5) < 0.55 && (r > 23.5 || i % 3 === 0)) return body[0];
        return hair[2];
      }
      if (gap < 3 * k && (x + y) % 2) return body[0];
      if (r < 19 && r > 7) return body[(x + y) % 2 && r > 17 ? 2 : 1];
      const v = 0.85 - t * 0.5 - (s > 0 ? 0.1 : 0) + (P.noise(x * 0.35, y * 0.35, 7) - 0.5) * 0.3;
      return body[P.band(clamp(v), 4, x, y, 0.3) + (t < 0.46 ? 0 : 1)];
    });
  }
  // the abdomen: a segmented taper hanging below the thorax
  P.solid(b, [P.cap(X(48), Y(60), X(48), Y(78), 5.5 * k, 2.5 * k)], body, { k: 1.2 });
  for (let i = 0; i < 4; i++) {
    const y = Math.round(Y(64 + i * 4));
    const w = Math.round((5 - i) * k);
    for (let x = -w; x <= w; x++) b.pset(Math.round(X(48)) + x, y + Math.round(Math.abs(x) / 3), body[0]);
  }
  // the tail's tip still glows, as it did on the grub
  glow(b, X(48), Y(80), 1.6 * k);
  // antennae: feathered, sweeping up and out
  for (const s of [-1, 1]) {
    const [ax, ay] = pt(s, [46, 42]);
    const [bx, by] = pt(s, [33, 29]);
    const n = Math.round(Math.hypot(bx - ax, by - ay));
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n - Math.sin((i / n) * Math.PI) * 2 * k;
      b.pset(Math.round(x), Math.round(y), body[2]);
      if (i % 2 === 0 && i > 1 && i < n) {
        const len = Math.round((1 + Math.sin((i / n) * Math.PI) * 2) * k);
        for (let j = 1; j <= len; j++) b.pset(Math.round(x - s * j * 0.5), Math.round(y + j), body[1]);
      }
    }
  }
  // the thorax: sparkgrub's static, grown into a ruff of hair on end
  fuzz(b, X(48), Y(52), 7 * k, -Math.PI * 1.2, Math.PI * 0.2, 11, 1.2 * k);
  P.solid(b, [P.ell(X(48), Y(52), 7 * k, 7.5 * k)], body, { k: 1.2 });
  for (let i = -3; i <= 3; i++) bristle(b, X(48 + i * 1.6), Y(47), -Math.PI / 2 + i * 0.2, Math.round((3 + (i % 2) * 2) * k), i < 1);
  // the head, and its eyes: big, black and glossy, with the dial's warm light in them
  P.solid(b, [P.ell(X(48), Y(42), 5 * k, 4.5 * k)], body, { k: 1.2 });
  if (face)
    for (const s of [-1, 1]) {
      const ex = Math.round(X(48 + s * 3)), ey = Math.round(Y(42));
      for (let y = ey - 2; y <= ey + 2; y++) for (let x = ex - 2; x <= ex + 2; x++) if (Math.hypot(x - ex, y - ey) <= 2.3) b.pset(x, y, O);
      b.pset(ex - 1, ey - 1, spark[2]);
      b.pset(ex + 1, ey + 1, amber[0]);
    }
}

function front() {
  const b = new P.Buf(S, S);
  moth(b, { cx: 48, top: 26, k: 1, needles: [-24, 4], face: true, shut: 1 });
  // its dust, crackling off the wings
  sparks(b, [[7, 30, 1], [91, 42, 1], [16, 86, 0], [80, 86, 1], [40, 86, 0], [63, 30, 0], [3, 58, 0], [93, 64, 0]]);
  return P.selout(b, body[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  moth(b, { cx: 32, top: 14, k: 0.68, needles: [-30, 0], face: false, shut: -1 });
  sparks(b, [[6, 12, 1], [58, 10, 0], [3, 50, 0], [61, 46, 1]]);
  return P.selout(b, body[2], O);
}

module.exports = { gloamoth: front(), gloamothBack: back() };
