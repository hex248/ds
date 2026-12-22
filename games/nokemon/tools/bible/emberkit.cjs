// emberkit (#55), 96x96, three-quarters on: a fox cub sitting up, all ears and head, in fur the
// pale grey of cold ash, with the fox's dark socks and ear backs gone to charcoal. its ears and the
// tip of its brush smoulder: charcoal kindling to red, orange and a bright yellow tip. its eyes glow
// the same, and its paws glow at the soles, warm enough that the frost steams up round them.
// the back: the ears' charcoal backs and smouldering tips, and the curled brush's ember tip.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const ash = P.hueRamp(5, { hue: 30, shift: 26, sat: 0.1, satDrop: 0.2, light: [0.26, 0.86] }).map(snap);
const char = P.hueRamp(3, { hue: 255, shift: 15, sat: 0.14, satDrop: 0.2, light: [0.11, 0.3] }).map(snap);
const ember = P.hueRamp(4, { hue: 22, shift: 22, sat: 0.82, satDrop: 0.15, light: [0.34, 0.74] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));

/**
 * shape a form from blobs and paint it pixel by pixel: the light falls on it as on a P.solid, and
 * `paint(x, y, light)` chooses the colour, so one form can change material across it
 */
function mold(b, prims, paint, o = {}) {
  const levels = Array.from({ length: 32 }, (_, i) => [i, 0, 0]);
  const t = new P.Buf(b.w, b.h);
  P.solid(t, prims, levels, { k: 1.2, ambient: 0.18, ...o });
  // the form's shadow on whatever it's in front of, a step or two darker just below and right of it
  if (o.cast !== false)
    for (let y = 0; y < b.h - 2; y++)
      for (let x = 0; x < b.w - 2; x++) {
        if (!(t.get(x, y) >>> 24)) continue;
        for (const [dx, dy] of [[0, 1], [1, 1], [0, 2]]) {
          if (t.get(x + dx, y + dy) >>> 24) continue;
          const c = b.get(x + dx, y + dy);
          const i = ash.indexOf(c);
          if (i > 0) b.pset(x + dx, y + dy, ash[Math.max(0, i - 2)]);
        }
      }
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const c = t.get(x, y);
      if (!(c >>> 24)) continue;
      const v = P.unpack(c)[0] / 31;
      const out = paint(x, y, v);
      if (out !== null) b.pset(x, y, out);
    }
}

/** fur: ash, banded with a little dither */
const fur = (x, y, v, lift = 0) => ash[P.band(clamp(v + lift), 5, x, y, 0.3)];
const soot = (x, y, v) => char[P.band(clamp(v), 3, x, y, 0.3)];

/** an ember: glowing from charcoal into red, orange and yellow as k (0..1) runs out to the tip */
function smoulder(x, y, v, k) {
  if (k < 0.2) return soot(x, y, v);
  const g = clamp((k - 0.2) / 0.8) * 3.2 + (v - 0.5) * 0.6;
  return ember[P.band(clamp(g / 3), 4, x, y, 0.35)];
}

/** the distance along a line from a to b (0 at a, 1 at b) */
const along = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  return clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
};

/**
 * a tapering tube along a polyline of [x, y, r], painted by `paint(x, y, light, k)` where k runs
 * 0..1 along it to the tip
 */
function tube(b, pts, paint, o) {
  const prims = pts.slice(0, -1).map((p, i) => P.cap(p[0], p[1], pts[i + 1][0], pts[i + 1][1], p[2], pts[i + 1][2]));
  const lens = prims.map((q) => Math.hypot(q.bx - q.ax, q.by - q.ay));
  const total = lens.reduce((a, l) => a + l, 0);
  mold(
    b,
    prims,
    (x, y, v) => {
      let best = 1e9, k = 0, run = 0;
      prims.forEach((q, i) => {
        const u = along(x, y, q.ax, q.ay, q.bx, q.by);
        const d = Math.hypot(x - q.ax - (q.bx - q.ax) * u, y - q.ay - (q.by - q.ay) * u) - (q.ra + (q.rb - q.ra) * u);
        if (d < best) (best = d), (k = (run + u * lens[i]) / total);
        run += lens[i];
      });
      return paint(x, y, v, k);
    },
    o,
  );
}

/** flame licks off an ember tip at (x, y), flickering up and away along (dx, dy) */
function licks(b, x, y, dx, dy, n, seed) {
  const rng = P.rng(seed);
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(dy, dx) + (rng() - 0.5) * 1.4;
    const l = 2 + rng() * 4;
    const ox = x + (rng() - 0.5) * 3, oy = y + (rng() - 0.5) * 3;
    for (let k = 0; k <= l; k++) {
      const px = Math.round(ox + Math.cos(a) * k), py = Math.round(oy + Math.sin(a) * k);
      if (b.get(px, py) >>> 24 && k < 1) continue;
      b.pset(px, py, k > l - 1.5 ? ember[3] : ember[2]);
    }
  }
}

/** an ear: a tall tapering cone, ash on its face with a charcoal hollow, its tip smouldering */
function ear(b, bx, by, tx, ty, r, { inner = true } = {}) {
  mold(b, [P.cap(bx, by, tx, ty, r, 0.6)], (x, y, v) => {
    const k = along(x, y, bx, by, tx, ty);
    if (k > 0.62) return smoulder(x, y, v, (k - 0.62) / 0.38);
    if (inner) {
      // the hollow of the ear, offset to the side away from the light
      const mx = bx + (tx - bx) * k + 0.7, my = by + (ty - by) * k + 0.6;
      if (Math.hypot(x - mx, y - my) < r * (1 - k) * 0.55) return k > 0.45 ? char[1] : char[0];
    }
    return fur(x, y, v);
  });
}

/** an eye: glowing amber round a dark slit, a bright glint */
function eye(b, x, y, w = 2, h = 3, round = false) {
  for (let yy = y - h; yy <= y + h; yy++)
    for (let xx = x - w - 1; xx <= x + w + 1; xx++) {
      const d = Math.hypot((xx - x) / (w + 0.5), (yy - y) / (h + 0.3));
      if (d > 1) continue;
      const pupil = round ? Math.abs(xx - x) <= 0.5 && yy >= y - 1 && yy <= y + 1 : xx === x && Math.abs(yy - y + 0.3) < h - 1.2;
      b.pset(xx, yy, d > 0.78 || pupil ? O : yy < y ? ember[3] : ember[2]);
    }
  b.pset(x - 1, y - h + 1, ash[4]);
}

/** steam: a thin wisp curling up from (x, y), broken as it rises */
function steam(b, x, y, n, phase = 0) {
  for (let k = 0; k < n; k++) {
    if (k > 2 && k % 3 === 2) continue;
    const px = Math.round(x + Math.sin(k * 0.7 + phase) * 1.3), py = y - k;
    const c = b.get(px, py);
    if (!(c >>> 24) || c === O) b.pset(px, py, k < 3 ? ash[4] : ash[3]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  // the brush, curled up behind it, its tip smouldering
  tube(b, [[60, 86, 5], [70, 82, 6.5], [76, 73, 6.5], [75, 63, 5], [70, 56, 3], [65, 54, 0.8]], (x, y, v, k) => (k > 0.6 ? smoulder(x, y, v, (k - 0.6) / 0.4) : fur(x, y, v)));
  licks(b, 66, 55, -0.6, -1, 3, 11);
  // the far hind foot and the haunch, the body sitting up
  mold(b, [P.ell(62, 80, 8, 8), P.ell(55, 77, 10, 11), P.ell(48, 73, 8, 9), P.cap(58, 87, 52, 88, 2.6, 2.4)], (x, y, v) =>
    y > 85 && x > 50 ? soot(x, y, v) : fur(x, y, v),
  );
  // the chest ruff, pale
  mold(b, [P.ell(45, 72, 6, 7)], (x, y, v) => fur(x, y, v, 0.2));
  // the forelegs, planted side by side, sooted from the elbow down
  mold(b, [P.cap(49, 75, 50, 87, 3, 2.6), P.ell(50, 88, 3.4, 1.7)], (x, y, v) => (y > 80 ? soot(x, y, v - 0.2) : fur(x, y, v - 0.2)), { cast: false });
  mold(b, [P.cap(43, 74, 41, 87, 3.2, 2.7), P.ell(40, 88, 3.6, 1.8)], (x, y, v) => (y > 79 ? soot(x, y, v) : fur(x, y, v)), { cast: false });
  // the head: big and round, a pale cheek ruff, a short muzzle
  ear(b, 50, 52, 56, 36, 5);
  mold(b, [P.ell(45, 56, 11, 9.5), P.ell(38, 62, 6.5, 5), P.ell(51, 62, 6, 4.5)], (x, y, v) => fur(x, y, v, y > 61 ? 0.18 : 0));
  ear(b, 38, 51, 32, 35, 5);
  mold(b, [P.cap(37, 61, 32, 62, 3.6, 2.4)], (x, y, v) => fur(x, y, v, 0.12));
  // the nose, the mouth and the eyes
  for (const [x, y] of [[30, 61], [31, 61], [30, 62], [31, 62]]) b.pset(x, y, O);
  b.pset(30, 60, char[2]);
  for (const [x, y] of [[32, 65], [33, 65], [34, 64]]) b.pset(x, y, char[1]);
  eye(b, 39, 57, 2, 3, true);
  eye(b, 49, 57, 2, 3, true);
  // its paws glow at the soles, warm enough to melt the frost, and it steams up round them
  for (const [x0, x1] of [[37, 43], [48, 53], [53, 58]])
    for (let x = x0; x <= x1; x++) if (b.get(x, 89) >>> 24) b.pset(x, 89, x === x0 || x === x1 ? ember[0] : ember[1]);
  // (after the outline, which is a pixel bigger all round, so the wisps stay soft)
  const o = P.selout(b, ash[1], O);
  steam(o, 35, 89, 8, 0);
  steam(o, 46, 89, 6, 2);
  steam(o, 59, 89, 5, 4);
  return o;
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: its back and haunches, the brush curled round its side with the ember
  // tip up by its shoulder, the head from behind, the ears' charcoal backs and smouldering tips
  mold(b, [P.ell(32, 52, 14, 12), P.ell(32, 40, 10, 9), P.cap(20, 60, 16, 64, 3.6, 3), P.cap(44, 60, 48, 64, 3.6, 3)], (x, y, v) =>
    y > 59 ? soot(x, y, v) : fur(x, y, v),
  );
  tube(b, [[42, 62, 6], [52, 57, 7], [57, 47, 6.5], [54, 37, 4.5], [48, 32, 2.5], [44, 31, 0.8]], (x, y, v, k) => (k > 0.6 ? smoulder(x, y, v, (k - 0.6) / 0.4) : fur(x, y, v)));
  licks(b, 45, 31, -0.6, -1, 3, 12);
  mold(b, [P.ell(31, 26, 11, 9.5)], (x, y, v) => fur(x, y, v));
  // the ears from behind: their backs charcoal, the tips smouldering
  for (const [bx, by, tx, ty] of [
    [24, 20, 18, 3],
    [38, 20, 44, 3],
  ])
    mold(b, [P.cap(bx, by, tx, ty, 5.2, 0.7)], (x, y, v) => {
      const k = along(x, y, bx, by, tx, ty);
      return k > 0.6 ? smoulder(x, y, v, (k - 0.6) / 0.4) : k > 0.15 ? soot(x, y, v + 0.2) : fur(x, y, v);
    }, { cast: false });
  return P.selout(b, ash[1], O);
}

module.exports = { emberkit: front(), emberkitBack: back(), ash, char, ember, mold, tube, fur, soot, smoulder, along, ear, eye, steam, licks };
