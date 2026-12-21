// mirehulk (#25, peatlet's evolution), 96x96, head-on: the clod grown into a hunched hulk of the same wet
// red-brown peat, its shoulders a great hump with cotton grass growing along the top, its small head
// sunk low in front with the same deep-set eyes. its arms are cut sods: blocks of peat with a skin of
// dry turf on top and the layered cut showing on their faces. one knuckles the ground; the other is
// held out with its hand open, palm up, offering a small pale egg. a coin is kept in its hide.
const { P, RAMPS: R } = require("./palette.cjs");
const { peat, lump, wet, cotton, coinCol, texture, tuft, tooth, coin, eyes } = require("./peatlet.cjs");
const S = 96;
const O = R.outline[0];
const turf = [R.reed[1], R.reed[2], R.reed[3]];
const clamp = (v) => Math.max(0, Math.min(1, v));

/**
 * a cut sod: a block of peat along a to b, w wide, its front face towards us and the faces it shows
 * round its edges extruded along e (up and to the side): an upward face is the turf it was cut with,
 * a sideways one the dark of the cut. `turfOn` limits the turf to the edges whose index it lists.
 */
function sod(b, [ax, ay], [bx, by], w, e, { turfOn = null, seed = 0, palm = false } = {}) {
  const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l;
  const nx = -uy * (w / 2), ny = ux * (w / 2);
  const q = [
    [ax + nx, ay + ny],
    [bx + nx, by + ny],
    [bx - nx, by - ny],
    [ax - nx, ay - ny],
  ];
  const cx = (ax + bx) / 2, cy = (ay + by) / 2;
  const fill = (pts, colour) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) if (P.inPoly(x + 0.5, y + 0.5, pts)) b.pset(x, y, colour(x, y));
  };
  let turfEdge = null;
  for (let i = 0; i < 4; i++) {
    const p = q[i], r = q[(i + 1) % 4];
    const mx = (p[0] + r[0]) / 2 - cx, my = (p[1] + r[1]) / 2 - cy;
    if (mx * e[0] + my * e[1] <= 0) continue;
    const up = my < 0 && Math.abs(my) >= Math.abs(mx) * 0.6 && (!turfOn || turfOn.includes(i));
    if (up) turfEdge = [p, r];
    const face = [p, r, [r[0] + e[0], r[1] + e[1]], [p[0] + e[0], p[1] + e[1]]];
    fill(face, (x, y) => {
      if (!up) return P.hash(x, y, seed + 5) < 0.15 ? peat[0] : peat[1];
      if (palm) return P.noise(x * 0.5, y * 0.8, seed + 6) > 0.6 ? peat[4] : peat[3];
      const g = P.noise(x * 0.6, y * 0.6, seed + 6);
      return turf[g > 0.62 ? 2 : g > 0.3 ? 1 : 0];
    });
  }
  // the cut face: layered peat, lighter towards the turf and the top left, fibres along the layers
  fill(q, (x, y) => {
    const along = (x - ax) * ux + (y - ay) * uy;
    const across = ((x - cx) * nx + (y - cy) * ny) / ((w / 2) ** 2);
    const layer = P.noise(along * 0.25, across * 3.2, seed + 7);
    const v = 0.55 - across * 0.18 * Math.sign(ny || 1) - along / l * 0.2 + (layer - 0.5) * 0.5;
    return peat[1 + P.band(clamp(v), 3, x, y, 0.25)];
  });
  // turf hanging over the front edge, in ragged blades
  if (turfEdge && !palm) {
    const [p, r] = turfEdge;
    const n = Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(p[0] + ((r[0] - p[0]) * k) / n), y = Math.round(p[1] + ((r[1] - p[1]) * k) / n);
      const hang = Math.floor(P.hash(x, k, seed + 8) * 3);
      for (let d = 0; d < hang; d++) b.pset(x, y + d, turf[d === 0 ? 1 : 0]);
    }
  }
  return q;
}

/** the open hand, held out towards us palm up: a lit palm, the blunt fingers along its near rim, the thumb */
function hand(b, x, y, r = 8) {
  const k = r / 8;
  P.solid(b, [P.ell(x, y, r, r * 0.5)], lump, { k: 1.2, ambient: 0.3, light: [-0.3, 0.5, 0.6] });
  const fingers = [];
  for (let i = 0; i < 4; i++) fingers.push(P.cap(x - r * 0.75 + i * r * 0.46, y + r * 0.3, x - r * 0.8 + i * r * 0.48, y + r * 0.62, 1.7 * k, 1.5 * k));
  P.solid(b, fingers, lump, { k: 0.6, ambient: 0.3 });
  P.solid(b, [P.cap(x - r * 0.85, y - r * 0.05, x - r * 1.15, y - r * 0.45, 1.8 * k, 1.5 * k)], lump, { k: 0.8, ambient: 0.35 });
  // the hollow of the palm
  for (let xx = Math.round(x - r * 0.5); xx <= x + r * 0.4; xx++) b.pset(xx, Math.round(y + r * 0.2), peat[2]);
}

/** lay `top` over `b`, with a dark line round it wherever it crosses what's already drawn */
function over(b, top) {
  const lined = P.selout(top, O, O);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const p = top.get(x, y);
      if (p >>> 24) b.pset(x, y, p);
      else if (lined.get(x + 1, y + 1) >>> 24 && b.get(x, y) >>> 24) b.pset(x, y, O);
    }
}

/** a skin of turf over the top of what's drawn: the top few pixels of each column, its lower edge ragged */
function turfCap(b, x0, x1, depth, seed = 0) {
  for (let x = x0; x <= x1; x++) {
    let y = 0;
    while (y < b.h && !(b.get(x, y) >>> 24)) y++;
    if (y >= b.h) continue;
    const d = depth + Math.floor(P.noise(x * 0.5, 0, seed) * 3) - 1;
    for (let k = 0; k < d; k++) {
      if (!(peat.indexOf(b.get(x, y + k)) >= 0 || b.get(x, y + k) === wet)) continue;
      const g = P.noise(x * 0.6, (y + k) * 0.6, seed + 1);
      b.pset(x, y + k, k === d - 1 ? turf[0] : turf[g > 0.6 ? 2 : 1]);
    }
  }
}

/** a small pale egg, sat on whatever is under it, its shadow on the right */
function egg(b, x, y, rx = 2.5, ry = 3.2) {
  for (let yy = Math.floor(y - ry - 1); yy <= y + ry + 1; yy++)
    for (let xx = Math.floor(x - rx - 1); xx <= x + rx + 2; xx++) {
      const top = yy < y ? (yy - y) / ry : (yy - y) / (ry * 0.85);
      const d = Math.hypot((xx - x) / rx, top);
      const sh = Math.hypot((xx - x - 1.2) / rx, (yy - y - 0.8) / ry);
      if (d <= 1) {
        const lit = -(xx - x) / rx - (yy - y) / ry;
        b.pset(xx, yy, lit > 0.7 ? cotton[1] : lit > -0.6 ? wet : cotton[0] === wet ? wet : peat[3]);
      } else if (sh <= 1) b.pset(xx, yy, peat[1]);
    }
  b.pset(Math.round(x) + 1, Math.round(y) - 2, cotton[0]);
}

/** an old key, lying flat: a ring of a bow, a shank, two teeth */
function key(b, x, y, len = 8, shadow = false) {
  if (shadow) {
    for (const [dx, dy] of [[0, 3], [1, 3], [2, 3], [4, 3], [-1, 2], [3, 2], [4, 2]]) b.pset(x + dx + 1, y + dy - 1, peat[0]);
    for (let k = 4; k <= len + 1; k++) b.pset(x + k, y + 2, peat[0]);
  }
  for (const [dx, dy] of [[0, -1], [1, -1], [2, -1], [-1, 0], [3, 0], [-1, 1], [3, 1], [0, 2], [1, 2], [2, 2]]) b.pset(x + dx, y + dy, dy < 2 ? coinCol[1] : coinCol[0]);
  for (let k = 4; k <= len; k++) {
    b.pset(x + k, y, coinCol[1]);
    b.pset(x + k, y + 1, coinCol[0]);
  }
  b.pset(x, y - 1, cotton[1]);
  b.pset(x + len, y + 2, coinCol[0]);
  b.pset(x + len - 2, y + 2, coinCol[0]);
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 46;
  // the legs: short thick stumps under the hump
  P.solid(b, [P.cap(cx - 9, 82, cx - 11, 89, 6, 5.5), P.cap(cx + 9, 82, cx + 11, 89, 6, 5.5)], lump, { k: 1.2 });
  // hunched: a great hump of shoulders high behind, the belly slung under it, skinned with turf on top
  P.solid(
    b,
    [P.ell(cx, 64, 24, 13), P.ell(cx, 77, 17, 9), P.ell(cx - 14, 58, 12, 9), P.ell(cx + 14, 58, 12, 9), P.ell(cx, 53, 15, 8)],
    lump,
    { k: 2.6, ambient: 0.3 },
  );
  texture(b, 23, { glints: 0.3 });
  turfCap(b, cx - 26, cx + 26, 4, 3);
  tuft(b, cx - 15, 51, [[-1, 7, -6, 2.8], [1, 5, 3, 2.4], [-3, 3, -7, 2.2]]);
  tuft(b, cx, 46, [[-1, 8, -3, 3], [2, 6, 6, 2.6], [0, 9, 1, 3]]);
  tuft(b, cx + 15, 51, [[1, 8, 6, 2.8], [-1, 5, -3, 2.4], [3, 3, 7, 2.2]]);
  // the head, jutting low under the hump
  P.solid(b, [P.ell(cx, 67, 9.5, 7.5)], lump, { k: 1.5, ambient: 0.3 });
  texture(b, 24, { glints: 0.3 });
  eyes(b, [cx - 4, cx + 4], 65);
  coin(b, cx - 10, 79, 3);
  // the knuckling arm, down at its side: upper arm, forearm, a blocky fist on the ground
  sod(b, [cx - 23, 55], [cx - 27, 70], 10, [3, -3], { seed: 1 });
  sod(b, [cx - 27, 70], [cx - 29, 82], 9, [3, -3], { seed: 2 });
  sod(b, [cx - 34, 85], [cx - 22, 85], 8, [3, -3], { seed: 3 });
  // the offering arm: the upper arm down its side, then the hand held out to us, open, palm up, with
  // something in it
  sod(b, [cx + 23, 55], [cx + 27, 70], 10, [-3, -3], { seed: 4 });
  const h = new P.Buf(S, S);
  sod(h, [cx + 28, 68], [cx + 21, 77], 8, [-2, -3], { seed: 5 });
  hand(h, cx + 15, 80, 9);
  egg(h, cx + 14, 76, 2.6, 3.4);
  over(b, h);
  return P.selout(b, peat[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the broad hump with the cotton grass along its top, the sod arms at its
  // sides, the open hand held out to the right, and the things kept in its back
  P.solid(b, [P.cap(22, 56, 20, 62, 5, 4.5), P.cap(42, 56, 44, 62, 5, 4.5)], lump, { k: 1.2 });
  P.solid(b, [P.ell(30, 42, 21, 15), P.ell(30, 54, 15, 8), P.ell(21, 34, 10, 8), P.ell(39, 34, 10, 8)], lump, { k: 2.6, ambient: 0.3 });
  texture(b, 29, { glints: 0.35 });
  tuft(b, 21, 28, [[-1, 7, -6, 3], [1, 5, 4, 2.6], [-3, 3, -7, 2.4]]);
  tuft(b, 30, 24, [[-1, 9, -3, 3.2], [2, 6, 6, 2.8], [0, 12, 1, 3.2]]);
  tuft(b, 39, 28, [[1, 8, 6, 3], [-1, 5, -3, 2.6], [3, 3, 7, 2.4]]);
  coin(b, 22, 47, 3);
  tooth(b, 37, 44, 2);
  sod(b, [9, 34], [6, 50], 8, [3, -3], { seed: 11 });
  sod(b, [6, 50], [5, 60], 7, [3, -3], { seed: 12 });
  sod(b, [51, 34], [53, 48], 8, [-3, -3], { seed: 13 });
  sod(b, [51, 50], [58, 50], 6, [-2, -3], { seed: 14 });
  sod(b, [55, 52], [62, 52], 4, [-2, -3], { seed: 15 });
  egg(b, 58, 47, 2, 2.6);
  return P.selout(b, peat[2], O);
}

module.exports = { mirehulk: front(), mirehulkBack: back(), turf, sod, hand, egg, key, over, turfCap };
