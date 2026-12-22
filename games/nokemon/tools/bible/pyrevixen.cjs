// pyrevixen (#56, emberkit's evolution), 96x96, side on and turned a little towards us: a lean
// vixen mid-trot, its spine dipping behind the shoulders and rising to the hips, in the same cold
// ash fur, the charcoal of emberkit's socks and ears now spread into a dark saddle down its back. its ears and its long brush burn at the tips, and the brush
// streams out behind it shedding sparks. its head is thrown forward, jaws wide in a scream, the
// glow of the fire deep in its throat: the sound people hear in the woods and go to look for.
const { P, RAMPS: R } = require("./palette.cjs");
const { ash, char, ember, mold, tube, fur, soot, smoulder, along, eye, licks } = require("./emberkit.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** sparks shed along a path: single bright pixels and little crosses, thinning out as they go */
function sparks(b, pts, n, seed) {
  const rng = P.rng(seed);
  for (let i = 0; i < n; i++) {
    const t = rng();
    const j = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
    const u = t * (pts.length - 1) - j;
    const x = Math.round(pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u + (rng() - 0.5) * 8 * t);
    const y = Math.round(pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u + (rng() - 0.5) * 8 * t);
    if (b.get(x, y) >>> 24) continue;
    b.pset(x, y, t < 0.5 ? ember[3] : ember[2]);
    if (rng() > 0.7 && t < 0.6) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.pset(x + dx, y + dy, ember[1]);
  }
}

/** the picture moved by (dx, dy) */
function shift(b, dx, dy) {
  const o = new P.Buf(b.w, b.h);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.get(x, y) >>> 24) o.pset(x + dx, y + dy, b.get(x, y));
  return o;
}

/** a jointed leg through its points [x, y, r], charcoal below the joint `sock`, ending in a small paw */
function leg(b, pts, { sock = 2, dark = 0, paw = true } = {}) {
  const prims = [];
  for (let i = 0; i < pts.length - 1; i++) prims.push(P.cap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2]));
  const [px, py] = pts[pts.length - 1];
  const [qx] = pts[pts.length - 2];
  if (paw) prims.push(P.ell(px - (px <= qx + 1 ? 1 : -1) * 0.8, py + 0.6, 2.4, 1.3));
  const sy = pts[sock][1] - 1;
  mold(b, prims, (x, y, v) => (y > sy ? soot(x, y, v - dark) : fur(x, y, v - dark)), { cast: false });
}

/** the top edge of a form in each column, so the saddle can follow the line of the back */
function tops(prims, w) {
  const t = new P.Buf(w, w);
  P.solid(t, prims, [[255, 255, 255]], { k: 2.4 });
  const raw = Array.from({ length: w }, (_, x) => {
    for (let y = 0; y < w; y++) if (t.get(x, y) >>> 24) return y;
    return 999;
  });
  // smoothed, so the line flows over the joins between the blobs
  return raw.map((y, x) => {
    const near = raw.slice(Math.max(0, x - 3), x + 4).filter((v) => v < 999);
    return y === 999 ? y : near.reduce((a, v) => a + v, 0) / near.length;
  });
}

function front() {
  const b = new P.Buf(S, S);
  // the brush, streaming back from the hips in one curve, burning at the tip and shedding sparks
  const tail = [[62, 59, 3.6], [71, 58, 5.6], [80, 56, 7], [87, 52, 7.2], [92, 46, 5.8], [94, 40, 3.2], [93, 35, 0.8]];
  tube(b, tail, (x, y, v, k) => {
    if (k > 0.6) return smoulder(x, y, v, (k - 0.6) / 0.4);
    // the saddle runs on down the top of the brush, and it's shaded under
    const top = 54 - (x - 62) * 0.25;
    return y < top + 2 + (P.noise(x * 0.6, 1, 31) - 0.5) * 2 ? soot(x, y, v + 0.15) : fur(x, y, v - (y > top + 9 ? 0.15 : 0));
  });
  licks(b, 93, 36, 0.1, -1, 5, 21);
  sparks(b, [[92, 34], [87, 31], [81, 30], [75, 31]], 12, 5);
  // the far legs, in shadow: the trot's other diagonal, the fore one lifting back, the hind one reaching under
  leg(b, [[40, 66, 3], [40, 72, 2.4], [44, 78, 1.7], [47, 82, 1.4]], { dark: 0.3 });
  leg(b, [[59, 63, 4.2], [56, 71, 2.6], [61, 78, 1.8], [59, 87, 1.5]], { dark: 0.3 });
  // the body, one form: a deep narrow chest, the spine dipping behind the shoulders and rising to the
  // hips, the belly tucked up, and the neck thrust out of the chest into the head
  const body = [
    P.cap(33, 63, 42, 63, 7.2, 6),
    P.cap(42, 63, 52, 64, 6, 4.6),
    P.cap(52, 64, 61, 60, 4.6, 6.4),
    P.ell(62, 60, 5.5, 5.5),
    P.cap(34, 60, 27, 52, 5.6, 4.2),
  ];
  const top = tops(body, S);
  mold(
    b,
    body,
    (x, y, v) => {
      // the saddle: thickest over the shoulders and hips, thinning up the nape to nothing behind the ears
      const depth = x < 27 ? 0 : x < 36 ? ((x - 27) / 9) * 3.5 : 3.5;
      const edge = top[x] + depth + (P.noise(x * 0.4, 2, 31) - 0.5) * 0.8;
      // a core shadow under the belly and chest
      const under = clamp((y - top[x] - 8) / 5) * 0.35;
      return y < edge ? soot(x, y, v + 0.15) : fur(x, y, v - under);
    },
    { k: 2.4 },
  );
  // the pale throat and chest ruff
  mold(b, [P.ell(30, 62, 4.2, 6, 0.4)], (x, y, v) => fur(x, y, v + 0.15), { cast: false });
  // the near legs: the fore one reaching out, the hind one pushing off behind
  leg(b, [[34, 66, 3.4], [33, 72, 2.6], [28, 80, 1.8], [25, 87, 1.5]]);
  leg(b, [[63, 62, 4.6], [65, 70, 3], [71, 77, 2], [74, 87, 1.5]]);
  // the head: narrow, the far ear behind it, the near one up and back
  ear(b, 23, 47, 18, 34, 4.4, true);
  mold(b, [P.ell(25, 50, 6, 4.8, -0.2), P.ell(26, 54, 4, 2.6)], (x, y, v) => fur(x, y, v, y > 52 ? 0.15 : 0), { cast: false });
  ear(b, 28, 46, 33, 33, 4.8, false);
  // the jaws, flung wide on the scream: the lower one dropped, the dark of the throat between them
  // with the fire glowing deep in it, the upper one long and pointed
  mold(b, [P.cap(21, 54, 13, 59, 2.2, 1.1)], (x, y, v) => fur(x, y, v, -0.15), { cast: false });
  for (let y = 50; y <= 60; y++)
    for (let x = 12; x <= 22; x++) {
      const bot = 53.5 + (22 - x) * 0.55;
      if (y < 51.5 || y > bot) continue;
      const deep = Math.hypot(x - 21, y - 53);
      b.pset(x, y, deep < 1.8 ? ember[2] : deep < 3.4 ? ember[0] : O);
    }
  mold(b, [P.cap(23, 49, 11, 51.5, 3.4, 1)], (x, y, v) => fur(x, y, v, 0.05), { cast: false });
  for (const [x, y] of [[10, 51], [10, 52], [11, 51]]) b.pset(x, y, O);
  b.pset(13, 52, ash[4]);
  b.pset(14, 57, ash[4]);
  // the eye, narrowed
  eye(b, 25, 48, 1.6, 1.5);
  return P.selout(shift(b, -3, 0), ash[1], O);
}

/** an ear: as emberkit's, longer; `inner` shows its hollow (the near one faces away) */
function ear(b, bx, by, tx, ty, r, inner) {
  mold(b, [P.cap(bx, by, tx, ty, r, 0.6)], (x, y, v) => {
    const k = along(x, y, bx, by, tx, ty);
    if (k > 0.6) return smoulder(x, y, v, (k - 0.6) / 0.4);
    if (inner) {
      const mx = bx + (tx - bx) * k + 0.6, my = by + (ty - by) * k + 0.5;
      if (Math.hypot(x - mx, y - my) < r * (1 - k) * 0.55) return char[0];
    }
    return k > 0.2 ? soot(x, y, v + 0.2) : fur(x, y, v);
  });
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: a lean back narrowing to the waist and widening to the hips, the dark
  // saddle flowing up its spine and neck, the head turned to scream off to the left, the ears burning,
  // and the brush streaming out from the hips to the right in one curve, shedding sparks
  leg(b, [[24, 56, 3.2], [20, 62, 2.2], [18, 66, 1.6]], { sock: 1, paw: false });
  leg(b, [[40, 56, 3.2], [44, 62, 2.2], [46, 66, 1.6]], { sock: 1, paw: false });
  const body = [P.ell(25, 55, 6.5, 7.5), P.ell(39, 55, 6.5, 7.5), P.cap(32, 50, 32, 41, 6.4, 8), P.ell(32, 38, 9.5, 6.5), P.cap(31, 34, 27, 26, 5.6, 4.8)];
  mold(
    b,
    body,
    (x, y, v) => {
      const half = y < 26 ? 1.6 : 2.4 + (y - 26) * 0.04;
      const mid = 32 - (y < 36 ? (36 - y) * 0.45 : 0);
      return Math.abs(x - mid) < half + (P.noise(y * 0.4, 2, 33) - 0.5) * 0.8 ? soot(x, y, v + 0.2) : fur(x, y, v - (x > 39 ? 0.15 : 0));
    },
    { k: 1.8 },
  );
  tube(b, [[38, 56, 3.6], [46, 54, 5.4], [53, 48, 6], [57, 39, 5.2], [59, 30, 3.4], [59, 22, 1.4], [58, 18, 0.6]], (x, y, v, k) =>
    k > 0.6 ? smoulder(x, y, v, (k - 0.6) / 0.4) : fur(x, y, v),
  );
  licks(b, 58, 19, 0, -1, 3, 22);
  sparks(b, [[60, 16], [54, 8], [46, 4]], 9, 6);
  // the head, turned to the left in profile: narrow, the long muzzle open on the scream
  mold(b, [P.ell(24, 21, 6.5, 5.5), P.cap(20, 21, 9, 22, 3.2, 1.1), P.cap(20, 25, 11, 28, 2.2, 1)], (x, y, v) => fur(x, y, v), { cast: false });
  for (let x = 11; x <= 20; x++)
    for (let y = 23; y <= 26; y++) if (y - 23 <= (x - 11) * 0.38) b.pset(x, y, x > 18 ? ember[1] : O);
  for (const [bx, by, tx, ty] of [
    [21, 17, 16, 4],
    [28, 16, 32, 3],
  ])
    mold(b, [P.cap(bx, by, tx, ty, 4, 0.6)], (x, y, v) => {
      const k = along(x, y, bx, by, tx, ty);
      return k > 0.6 ? smoulder(x, y, v, (k - 0.6) / 0.4) : k > 0.15 ? soot(x, y, v + 0.2) : fur(x, y, v);
    }, { cast: false });
  return P.selout(b, ash[1], O);
}

module.exports = { pyrevixen: front(), pyrevixenBack: back() };
