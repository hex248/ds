// tallymag (#11, magpip's evolution), 96x96, three-quarters on: a gangly young magpie, too much leg
// and neck, the last of its down in tufts on its crown. the same blue-black and white. its near wing
// hangs half open like a tired arm, and along its flight feathers are scratched tally marks, one more
// every night. a key it has stolen hangs from its beak, the kind that opens nothing round here.
const { P, RAMPS: R } = require("./palette.cjs");
const { K, W, tube, form, patch, eye, fill, fuzz, down } = require("./magpip.cjs");
const S = 96;
const O = R.outline[0];
const brass = [R.lantern[0], R.lantern[2], R.lantern[3]];

/** a bird's leg: thigh hidden, a long shin back to the heel, then down to the toes */
function leg(b, hx, hy, kx, ky, fx, fy) {
  tube(b, [[hx, hy, 1.3], [kx, ky, 0.9], [fx, fy, 0.8]], { ramp: [K[0], K[1], K[2]], sheen: false });
  b.pset(kx, ky, K[2]);
  for (const [dx, dy] of [[-4, 1], [-3, 1], [-2, 0], [-1, 0], [1, 0], [2, 1], [3, 1]]) b.pset(fx + dx, fy + dy, K[dx < 0 ? 2 : 1]);
}

/** tally marks, scratched in: groups of four strokes and a slash, then what's left over, each
 * scratch pale with a dark lip on its shadowed side */
function tally(b, x, y, n, h = 4) {
  const on = (px, py) => b.get(px, py) >>> 24 && !W.includes(b.get(px, py));
  const scratch = (px, py, c) => {
    if (!on(px, py)) return;
    if (on(px + 1, py)) b.pset(px + 1, py, K[0]);
    b.pset(px, py, c);
  };
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 5), k = i % 5, gx = x + g * 8;
    if (k < 4) for (let d = 0; d < h; d++) scratch(gx + k * 2, y + d, d === 0 ? W[2] : W[1]);
    else for (let d = 0; d <= 7; d++) if (b.get(gx - 1 + d, y + h - 1 - Math.round((d * (h - 1)) / 7)) >>> 24) b.pset(gx - 1 + d, y + h - 1 - Math.round((d * (h - 1)) / 7), W[2]);
  }
}

/** the key: a ring, a shaft and a bit */
function key(b, x, y, len) {
  for (let yy = y - 2; yy <= y + 2; yy++)
    for (let xx = x - 2; xx <= x + 2; xx++) {
      const d = Math.hypot(xx - x, yy - y);
      if (d > 1.2 && d <= 2.5) b.pset(xx, yy, xx + yy < x + y ? brass[2] : brass[1]);
    }
  for (let k = 3; k <= len; k++) {
    b.pset(x, y + k, brass[1]);
    b.pset(x + 1, y + k, brass[0]);
  }
  b.pset(x + 2, y + len - 1, brass[1]);
  b.pset(x + 3, y + len - 1, brass[0]);
  b.pset(x + 2, y + len - 3, brass[1]);
  b.pset(x + 3, y + len - 3, brass[0]);
}

/** a raised wing: the arm from shoulder to wrist, the feathers fanning back off it, longest at the
 * wrist, pale-tipped */
function wing(b, sx, sy, wx, wy, { n = 7, len = 22, a0 = 0.35, a1 = -0.45 }) {
  const feathers = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1), t = 0.25 + f * 0.75;
    feathers.push({ bx: sx + (wx - sx) * t, by: sy + (wy - sy) * t, a: a0 + (a1 - a0) * f, l: len * (0.55 + 0.45 * f) * (i % 2 ? 0.94 : 1) });
  }
  // the vane under them, so the fan is one surface
  const am = (a0 + a1) / 2, mx = sx + (wx - sx) * 0.6 + Math.cos(am) * len * 0.38, my = sy + (wy - sy) * 0.6 + Math.sin(am) * len * 0.38;
  form(b, [P.ell(mx, my, len * 0.4, Math.hypot(wx - sx, wy - sy) * 0.42, am)], { k: 0.8 });
  // inner feathers last, so each lies over the one beyond it
  for (const f of feathers.slice().reverse()) {
    const c = Math.cos(f.a), s = Math.sin(f.a), tx = f.bx + c * f.l, ty = f.by + s * f.l;
    tube(b, [[f.bx, f.by, 2.4], [f.bx + c * f.l * 0.6, f.by + s * f.l * 0.6, 2.1], [tx, ty, 0.8]], { from: 0.2, to: 0.75 });
    b.pset(Math.round(tx), Math.round(ty), W[1]);
  }
  tube(b, [[sx, sy, 3.6], [wx, wy, 2.4]]);
  patch(b, sx + (wx - sx) * 0.2, sy + (wy - sy) * 0.2, 3.5, 2.5, Math.atan2(wy - sy, wx - sx));
  return [Math.round(mx), Math.round(my)];
}

function front() {
  const b = new P.Buf(S, S);
  // behind: the long tail sloping down to the right
  for (const [dy, l, r, sheen] of [[-2, 28, 2.2, false], [2, 26, 2.2, false], [0, 33, 2.6, true]])
    tube(b, [[52, 66 + dy, r], [52 + l * 0.88, 66 + dy + l * 0.42, r * 0.8]], { sheen });
  // long thin legs
  leg(b, 44, 68, 47, 78, 42, 87);
  leg(b, 50, 68, 55, 78, 52, 87);
  // the body leaning forward, a long neck, a small head with scruffy tufts; the white of its belly
  // running out to the body's edge
  form(b, [P.ell(47, 57, 10, 13, 0.35), P.ell(42, 53, 7, 8), P.cap(42, 49, 36, 39, 4.5, 4), P.ell(34, 36, 7, 6)], {
    k: 1.6,
    white: (x, y) => ((x - 42) / 8) ** 2 + ((y - 64) / 12) ** 2 < 1 + (P.hash(x, y, 34) - 0.5) * 0.2,
  });
  fuzz(b, 40, 62, 58, 74, 5);
  down(b, 30, 30, 58, 50, 2, 0.05);
  for (const [x, y, dx, dy] of [[31, 31, -2, -2], [35, 30, 1, -3], [39, 32, 3, -2]]) tube(b, [[x, y, 1.4], [x + dx, y + dy, 0.6]], { sheen: false });
  // the near wing raised and open, so its whole length shows, the tallies scratched across it
  const [fx, fy] = wing(b, 50, 53, 61, 38, { n: 7, len: 24, a0: 0.25, a1: -0.4 });
  tally(b, fx - 6, fy - 6, 10, 5);
  tally(b, fx - 4, fy + 1, 3, 5);
  // the face: an eye on you, a long beak, the key hanging from it
  eye(b, 33, 35, 2.2);
  fill(b, 18, 35, 30, 41, (x, y) => x <= 29 && Math.abs(y - 38 + (29 - x) * 0.12) <= 1.6 - (29 - x) * 0.11, (x, y) => (y < 38 - (29 - x) * 0.12 ? K[3] : K[1]));
  key(b, 22, 42, 10);
  return P.selout(b, K[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the scruffy crown, the tallied wing raised and open to the right, the
  // other folded at its side, the tail down below
  for (const dx of [-3, 0, 3]) tube(b, [[28 + dx, 50, 2.4], [24 + dx * 1.6, 63, 1.8]]);
  form(b, [P.ell(27, 44, 12, 14), P.ell(22, 24, 8, 8), P.cap(22, 28, 25, 36, 5, 7)], { k: 1.6 });
  down(b, 14, 16, 40, 58, 4, 0.06);
  for (const [x, y, dx, dy] of [[18, 17, -2, -3], [22, 16, 0, -4], [26, 17, 3, -3]]) tube(b, [[x, y, 1.4], [x + dx, y + dy, 0.6]], { sheen: false });
  tube(b, [[16, 36, 3], [12, 48, 2.4], [13, 56, 1.2]]);
  patch(b, 17, 36, 3, 4, -0.3);
  const [fx, fy] = wing(b, 34, 38, 42, 20, { n: 7, len: 20, a0: 0.3, a1: -0.4 });
  tally(b, fx - 3, fy - 6, 5, 5);
  tally(b, fx - 3, fy + 1, 3, 5);
  // the beak's tip past its cheek, the key's ring
  for (const [x, y] of [[13, 25], [14, 25]]) b.pset(x, y, K[3]);
  b.pset(12, 27, brass[1]);
  b.pset(12, 28, brass[0]);
  return P.selout(b, K[1], O);
}

module.exports = { tallymag: front(), tallymagBack: back(), tally, key, leg, brass };
