// settwarden (#50, brocklet's evolution), 96x96, head-on: a broad old badger, low and wide, planted on
// splayed black forelegs with long digging claws. the same warm grey, soft black and cream as
// brocklet, the same striped face, but a shaggy silver mane now hangs off its shoulders like a shawl.
// through its nose hangs a ring of the same old coin gold: a door knocker, as if the face were the
// front door of the sett. from behind: the mane spread over its broad back, its head turned so the
// knocker swings past its cheek.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { fur, ink, cream, coin, tarnish, form, grizzle, eye, claws } = require("./brocklet.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));
// the mane's silver, its lightest tone
const silver = snap(P.col(P.hsl(60, 0.06, 0.76)));

/**
 * the mane: a shawl of long silver hair over the shoulders, from a ridge behind the head down to a
 * ragged hem, combed into locks that fan outwards as they fall, each lit on its left and shaded on
 * its right, the whole lit from the top left
 */
function mane(b, { cx, top, width, hem, seed, gap = null, drop = 22 }) {
  const hair = [fur[1], fur[2], fur[3], silver];
  for (let y = top - 4; y < hem + 14; y++)
    for (let x = cx - width - 4; x <= cx + width + 4; x++) {
      const dx = (x - cx) / width;
      const fall = Math.max(0, y - top);
      // which lock: the locks fan out from the middle as they fall
      const u = x - cx - Math.sign(x - cx) * 0 - (x - cx) * fall * 0.004;
      const lock = Math.floor(u / 3.2 + 100);
      const k = (u / 3.2 + 100) - lock;
      const ux = (lock - 100 + 0.5) * 3.2 / width;
      const ridge = top + ux * ux * drop + P.hash(lock, 1, seed) * 2;
      const len = hem - top - 6 + ux * ux * (drop + 4) + P.hash(lock, 2, seed) * 8;
      if (Math.abs(ux) > 1 || y < ridge || y > top + len) continue;
      if (gap && gap(x, y)) continue;
      const f = (y - ridge) / Math.max(1, top + len - ridge);
      let v = 0.8 - ux * 0.42 - ux * ux * 0.2 - f * 0.42 + (P.hash(lock, 3, seed) - 0.5) * 0.2 + (k < 0.34 ? 0.14 : k > 0.67 ? -0.2 : 0);
      if (top + len - y < 2) v -= 0.25;
      b.pset(x, y, hair[P.band(clamp(v), 4, x, y, 0.2)]);
    }
}

/** the knocker: a heavy ring through its nose, lit on its top left, green in the crevices */
function knocker(b, cx, cy, rx, ry, w) {
  for (let y = Math.floor(cy - ry - w); y <= cy + ry + w; y++)
    for (let x = Math.floor(cx - rx - w); x <= cx + rx + w; x++) {
      const dx = x - cx, dy = y - cy;
      const d = Math.hypot(dx / rx, dy / ry);
      const t = (d - 1) * Math.min(rx, ry);
      if (Math.abs(t) > w) continue;
      // across the bar of the ring: lit on its outer top left and inner bottom right
      const ang = Math.atan2(dy, dx);
      const side = -Math.cos(ang) * 0.6 - Math.sin(ang) * 0.8;
      const lit = (t / w) * side;
      let c = lit > 0.35 ? coin[2] : lit > -0.3 ? coin[1] : coin[0];
      if (Math.abs(t) > w - 0.6 && lit < -0.2 && P.hash(x, y, 5) < 0.6) c = tarnish;
      b.pset(x, y, c);
    }
}

function front() {
  const b = new P.Buf(S, S);
  // the broad body behind, the forelegs splayed wide and planted
  form(b, [P.ell(48, 68, 31, 13)], (x, y) => (y > 72 ? ink : fur), { k: 2.2 });
  form(b, [P.cap(28, 68, 22, 85, 7.4, 6.4), P.cap(68, 68, 74, 85, 7.4, 6.4)], () => ink, { k: 1.4 });
  for (const [x, s] of [[16, 1], [69, 1]]) {
    claws(b, x, 86, s, 5, 4);
  }
  // the mane over its shoulders, parted round its face
  mane(b, { cx: 48, top: 38, width: 33, hem: 70, seed: 61, drop: 19, gap: (x, y) => y > 60 && Math.abs(x - 48) < 12 + (y - 60) * 0.6 });
  // the ears, round and rimmed with cream
  for (const [x, y] of [[34, 43], [62, 43]]) {
    form(b, [P.ell(x, y, 4.4, 4)], () => ink, { k: 0.8 });
    for (let dx = -2; dx <= 2; dx++) b.pset(x + dx, y - 3, cream[dx < 1 ? 2 : 1]);
  }
  // the head, low and wedge shaped, the snout coming at us: a cream stripe up the middle, the black
  // stripes either side through the eyes, cream cheeks
  form(b, [P.ell(48, 54, 15, 11), P.cap(48, 56, 48, 70, 10, 4.4)], (x, y) => {
    const dx = Math.abs(x - 48), up = clamp((72 - y) / 28);
    const mid = 1.8 + up * 3.4, side = mid + 3.6 + up * 3;
    if (dx < mid) return cream;
    if (dx < side) return ink;
    return cream;
  }, { k: 1.8, bias: 0.05 });
  eye(b, 42, 57, true);
  eye(b, 54, 57, true);
  // the nose, and the ring through it
  form(b, [P.ell(48, 70.5, 4, 3)], () => ink, { k: 0.8, bias: 0.15 });
  b.pset(46, 69, cream[0]);
  knocker(b, 48, 80, 6, 6.4, 1.9);
  // the pins it hangs from, either side of the nose
  for (const x of [44, 52]) form(b, [P.ell(x, 73, 1.6, 1.5)], () => coin, { k: 0.5, bias: 0.1 });
  return P.selout(b, fur[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the broad back, the hind legs splayed at the bottom, the mane spread over
  // its shoulders, and the head beyond turned to its right so the knocker swings past its cheek
  form(b, [P.cap(14, 54, 8, 64, 6, 5), P.cap(50, 54, 56, 64, 6, 5)], () => ink, { k: 1.2 });
  form(b, [P.ell(32, 50, 23, 13)], () => fur, { k: 2.4, bias: -0.12 });
  form(b, [P.ell(32, 62, 5, 3.4)], () => fur);
  mane(b, { cx: 32, top: 20, width: 28, hem: 44, seed: 63, drop: 14 });
  for (const [x, y] of [[23, 9], [42, 10]]) {
    form(b, [P.ell(x, y, 4, 3.6)], () => ink, { k: 0.8 });
    for (let dx = -1; dx <= 1; dx++) b.pset(x + dx, y - 3, cream[dx < 1 ? 2 : 1]);
  }
  form(b, [P.ell(32, 17, 13, 10), P.cap(26, 20, 13, 25, 7, 3.4)], (x, y) => {
    // the stripes run back from the snout over the crown, bending with the turn of the head
    const c = 32 - (y - 8) * 0.1 - Math.max(0, 22 - x) * 0.25;
    const dx = Math.abs(x - c + (x < 26 ? (26 - x) * 0.2 : 0) - (y > 20 ? (y - 20) * 0.4 : 0));
    if (x < 24 && y > 15) return ((y - 15) + (24 - x) * 0.45 < 4.2 && (y - 15) + (24 - x) * 0.45 > 1) ? ink : cream;
    if (dx < 3.4) return cream;
    if (dx < 8.4 && y < 27) return ink;
    return cream;
  }, { k: 1.6, bias: 0.05 });
  form(b, [P.ell(12, 25.5, 2.4, 2)], () => ink, { k: 0.6, bias: 0.15 });
  knocker(b, 13, 32, 3.8, 4.4, 1.3);
  grizzle(b, 6, 50, 58, 62, 23, 0.06);
  return P.selout(b, fur[1], O);
}

module.exports = { settwarden: front(), settwardenBack: back() };
