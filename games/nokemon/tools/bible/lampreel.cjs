// lampreel (#37, glasseel's evolution), 96x96, three-quarters on: the glass has clouded over into a
// thick grey eel, dark along its back and pale underneath, rearing up off the ground with the same
// soft fin round its tail. it has no face: where its head should be, the end of it turns to look at
// you and is only a round sucker, a fleshy lip fringed with little lobes round ring after ring of
// pale hooked teeth, closing in on a dark throat. a row of seven gill holes runs down its neck.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { eelGrey, button, along, tube, fin } = require("./glasseel.cjs");
const S = 96;
const O = R.outline[0];

const belly = P.hueRamp(3, { hue: 34, shift: 12, sat: 0.12, satDrop: 0.1, light: [0.42, 0.7] }).map(snap);
const TEETH = [R.bone[3], R.bone[4]];
const FLESH = [button[0], button[1], button[2]];
const clamp = (v) => Math.max(0, Math.min(1, v));

/**
 * the eel's hide: lit from the top left in the grey ramp along its back, turning to the pale belly
 * underneath, with a darker stripe down its spine and soft mottling. `lat` is across the body,
 * positive on its back. seen from above, `under` hides the belly.
 */
function hide(map, w, h, { grey = eelGrey, pale = belly, seed = 5, under = -0.3 } = {}) {
  const b = new P.Buf(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const q = map[y * w + x];
      if (!q) continue;
      const v = clamp(0.32 + q.lit * 0.62);
      if (q.lat < under + P.noise(x * 0.4, y * 0.4, seed) * 0.15) {
        b.pset(x, y, pale[P.band(clamp(v + 0.1), pale.length, x, y, 0.3)]);
        continue;
      }
      let i = P.band(v, grey.length, x, y, 0.3);
      if (q.lat > 0.7) i = Math.max(0, i - 1);
      if (i > 0 && i < 4 && P.noise(x * 0.3, y * 0.3, seed + 3) > 0.72) i--;
      b.pset(x, y, grey[i]);
    }
  return b;
}

/** a row of gill holes along the body from t0 to t1, a little off its middle towards its flank */
function gills(b, map, pts, { t0, t1, n = 7, off = 0, size = 1, col = eelGrey[0], lip = eelGrey[3] }) {
  for (let k = 0; k < n; k++) {
    const t = t0 + ((t1 - t0) * k) / (n - 1);
    const [x, y, , r] = along(pts, t);
    const [ax, ay] = along(pts, t - 0.003);
    const [bx, by] = along(pts, t + 0.003);
    const tl = Math.hypot(bx - ax, by - ay) || 1;
    const px = (by - ay) / tl, py = -(bx - ax) / tl;
    const gx = Math.floor(x + px * off * r), gy = Math.floor(y + py * off * r);
    const q = map[gy * b.w + gx];
    if (!q || Math.abs(q.t - t) > 0.05) continue;
    b.pset(gx, gy, col);
    if (size > 1) {
      b.pset(gx + 1, gy, col);
      b.pset(gx, gy + 1, col);
      b.pset(gx + 1, gy + 1, col);
      b.pset(gx, gy - 1, lip);
      b.pset(gx + 1, gy - 1, lip);
    } else b.pset(gx, gy - 1, lip);
  }
}

/**
 * the sucker, turned towards us: an oval at (cx, cy), a fleshy grey lip fringed with lobes, then the
 * red flesh set with rings of pale hooked teeth pointing in, and the dark throat at the middle
 */
function sucker(b, cx, cy, rx, ry, { rings = 2, rot = 0, flesh = FLESH, teeth = TEETH } = {}) {
  const ca = Math.cos(rot), sa = Math.sin(rot);
  const at = (u, v) => [cx + u * ca - v * sa, cy + u * sa + v * ca];
  for (let y = Math.floor(cy - rx - 2); y <= cy + rx + 2; y++)
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
      const d = Math.hypot(u, v);
      const ang = Math.atan2(v, u);
      // the lobes round the rim
      const rim = 1 + 0.09 * Math.max(0, Math.cos(ang * 9));
      if (d > rim) continue;
      const lit = -(u + v) * 0.7;
      if (d > 0.78) b.pset(x, y, lit > 0.25 ? eelGrey[4] : lit > -0.2 ? eelGrey[3] : eelGrey[2]);
      else if (d > 0.7) b.pset(x, y, eelGrey[1]);
      else if (d > 0.26) b.pset(x, y, d > 0.62 ? flesh[0] : lit > 0.2 ? flesh[2] : flesh[1]);
      else b.pset(x, y, O);
    }
  // the teeth: rings of pale hooks pointing in to the throat, the outer ring the biggest
  for (let k = 0; k < rings; k++) {
    const rr = 0.64 - k * 0.2;
    const n = Math.round(11 - k * 4);
    for (let i = 0; i < n; i++) {
      const ang = ((i + (k % 2) * 0.5) / n) * Math.PI * 2;
      const tip = (k === 0 ? 0.18 : 0.12);
      for (let e = 0; e <= tip; e += 0.03) {
        const [x, y] = at(Math.cos(ang) * (rr - e) * rx, Math.sin(ang) * (rr - e) * ry);
        b.pset(Math.floor(x), Math.floor(y), e < tip * 0.5 && Math.sin(ang - 0.6) > 0 ? teeth[0] : teeth[1]);
      }
    }
  }
}

function blit(b, src) {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (src.get(x, y) >>> 24) b.pset(x, y, src.get(x, y));
}

function front() {
  const b = new P.Buf(S, S);
  // the end of it reared up and turned to face us, the neck dropping back behind it into an S, the
  // body along the ground and the tail curling up at the right
  const pts = [
    [39, 53, 16, 8.6],
    [44, 59, 9, 8.6],
    [50, 66, 4, 8.2],
    [50, 74, 2, 7.6],
    [45, 81, 4, 6.8],
    [47, 87, 4, 5.8],
    [59, 89, 2, 5],
    [70, 87, 1, 4],
    [78, 82, 0, 3],
    [81, 75, 0, 1.8],
    [79, 70, 0, 1],
  ];
  const finInk = new P.Buf(S, S);
  fin(finInk, pts, { from: 0.52, belly: 0.74, fh: (t) => 0.5 + (t - 0.52) * 6, cols: [eelGrey[1], eelGrey[1], eelGrey[3]] });
  blit(b, finInk);
  const map = tube(S, S, pts);
  blit(b, hide(map, S, S));
  gills(b, map, pts, { t0: 0.14, t1: 0.36, off: 0.3, size: 2 });
  sucker(b, 37, 50, 10.5, 10, { rot: -0.25 });
  return P.selout(b, eelGrey[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the body coiled low, the neck rising away with its gill holes down both
  // sides, and the sucker's lobed rim and the tips of its teeth showing round the top
  const pts = [
    [30, 12, -8, 6.6],
    [31, 20, -2, 7.4],
    [33, 30, 3, 8],
    [28, 40, 6, 8],
    [18, 48, 8, 7.4],
    [14, 57, 6, 6.6],
    [26, 61, 8, 6],
    [42, 61, 6, 5.2],
    [53, 55, 2, 4.2],
    [56, 45, 0, 3],
    [53, 38, 0, 1.6],
  ];
  const finInk = new P.Buf(64, 64);
  fin(finInk, pts, { from: 0.58, belly: 0.76, fh: (t) => 0.5 + (t - 0.58) * 7, cols: [eelGrey[1], eelGrey[1], eelGrey[3]] });
  blit(b, finInk);
  // the sucker's rim, behind the head, facing away
  sucker(b, 30, 8, 9, 6, { rot: 0.05 });
  const map = tube(64, 64, pts);
  blit(b, hide(map, 64, 64, { under: -0.85 }));
  gills(b, map, pts, { t0: 0.06, t1: 0.26, off: 0.75, size: 2 });
  gills(b, map, pts, { t0: 0.06, t1: 0.26, off: -0.75, size: 2 });
  return P.selout(b, eelGrey[2], O);
}

module.exports = { lampreel: front(), lampreelBack: back(), belly, teeth: TEETH, flesh: FLESH, hide, gills, sucker, blit };
