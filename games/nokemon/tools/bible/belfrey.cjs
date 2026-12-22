// belfrey (#28, pipling's evolution), 96x96, head-on: a bigger bat stood upright, its wings held
// half open and hanging round it like a cope, flaring at the hem. the same plum-brown fur, violet
// membrane and sickly green eyes as pipling, but its ears have grown into two bells, flared at the
// lip, banded like cast metal, and in each one the ear's tragus hangs like a clapper, the near one
// swung over mid-ring. its mouth is open on two long fangs, one beaded with venom. from behind: the
// bells' crowns, the wings spread over its back, and the fur hunched up between them.
const { P, RAMPS: R } = require("./palette.cjs");
const { fur, mem, skin, venom, poly, tufts, eye } = require("./pipling.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a bell's half-width along it, crown (u = 0) to lip (u = 1): a dome, a long waist, a flared lip */
const profile = (u) => {
  if (u < 0.24) return 0.52 * Math.sqrt(Math.max(0, 1 - ((0.24 - u) / 0.24) ** 2));
  const f = (u - 0.24) / 0.76;
  return 0.52 + f * 0.06 + f ** 3.2 * 0.42;
};

/**
 * an ear grown into a bell: its crown on the head at (x, y), its mouth along (dx, dy) and turned a
 * little towards us, so the dark inside shows with the tragus hung in it like a clapper. furred
 * outside in bands like cast metal, a bright lip. `swing` moves the clapper over, mid-ring.
 * `back` turns its mouth away, so only the crown and the outside show.
 */
function bellEar(b, { x, y, dx, dy, len, w, swing = 0, back = false }) {
  const l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  const mouth = w * 0.3;
  for (let py = Math.floor(y - len - w - 2); py <= y + len + w + 2; py++)
    for (let px = Math.floor(x - len - w - 2); px <= x + len + w + 2; px++) {
      const rx = px + 0.5 - x, ry = py + 0.5 - y;
      const u = (rx * ux + ry * uy) / len, off = -rx * uy + ry * ux;
      // the mouth's ellipse past the lip line, seen into
      const mu = (u - 1) * len / mouth, mv = off / w;
      const inMouth = !back && mu * mu + mv * mv <= 1;
      if (!inMouth && (u < 0 || u > 1 || Math.abs(off) > profile(u) * w)) continue;
      if (inMouth && mu * mu + mv * mv > 0.6) {
        // the lip's rim, lit along its near edge
        b.pset(px, py, mu > 0 ? fur[3] : fur[4]);
        continue;
      }
      if (inMouth) {
        // the inside: skin by the lip, dark up into the crown
        b.pset(px, py, mu < -0.2 ? fur[0] : mu < 0.35 ? skin[0] : skin[1]);
        continue;
      }
      const v = off / (profile(u) * w);
      // a normal round the bell's girth, lit from the top left
      const nz = Math.sqrt(Math.max(0, 1 - v * v));
      const nx = -uy * v, ny = ux * v;
      let lit = 0.3 + (nx * -0.55 + ny * -0.65 + nz * 0.52) * 0.75 - u * 0.1;
      let i = P.band(clamp(lit), 4, px, py, 0.25);
      if (Math.abs(u - 0.3) < 0.04 || Math.abs(u - 0.8) < 0.04) i = Math.min(3, i + 1);
      else if (Math.abs(u - 0.36) < 0.035 || Math.abs(u - 0.86) < 0.035) i = Math.max(0, i - 1);
      b.pset(px, py, fur[i]);
    }
  // the crown's loop, a tuft of fur bent over like the canon it hung from
  for (const [a, c] of [[0.55, 3], [0.8, 3], [1.1, 2], [1.4, 2], [1.7, 1], [2.0, 1]]) {
    const r = w * 0.22, cxx = x - ux * 1.2, cyy = y - uy * 1.2;
    const ang = Math.atan2(-uy, -ux) - Math.PI / 2 + a * 1.2;
    b.pset(Math.round(cxx + Math.cos(ang) * r), Math.round(cyy + Math.sin(ang) * r), fur[c]);
  }
  if (back) return;
  // the clapper: a stalk of skin from the crown's dark to a round knob just inside the lip
  const cx = x + ux * (len - mouth * 0.1) - uy * swing, cy = y + uy * (len - mouth * 0.1) + ux * swing;
  const sx = x + ux * (len - mouth * 0.9), sy = y + uy * (len - mouth * 0.9);
  for (let k = 0; k <= 1; k += 0.1) b.pset(Math.round(sx + (cx - sx) * k), Math.round(sy + (cy - sy) * k), skin[0]);
  for (const [ox, oy, c] of [[0, 0, skin[1]], [1, 0, skin[0]], [0, 1, skin[0]], [1, 1, fur[2]]]) b.pset(Math.round(cx) + ox, Math.round(cy) + oy, c);
}

/**
 * a wing held half open: the forearm from the shoulder up to the wrist, the fingers fanning down from
 * it to the hem, the membrane between them in panels that sag up between the finger tips
 */
function wing(b, { shoulder, wrist, tips, side, light, hem = 3 }) {
  const [wx, wy] = wrist;
  const ends = [...tips, side];
  for (let k = 0; k < ends.length - 1; k++) {
    const [ax, ay] = ends[k], [bx, by] = ends[k + 1];
    const mid = [(ax + bx) / 2 + (wx - (ax + bx) / 2) * 0.12 * hem / 3, (ay + by) / 2 + (wy - (ay + by) / 2) * 0.12 * hem / 3];
    const panel = [[wx, wy], ends[k], mid, ends[k + 1]];
    if (k === ends.length - 2) panel.push(shoulder);
    poly(b, panel, (x, y) => {
      // each panel lit nearest its leading finger and shadowed into the fold behind it
      const d = Math.hypot(x - wx, y - wy) / Math.hypot(ax - wx, ay - wy);
      const across = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
      const v = light + 0.2 - Math.abs(across - 0.3) * 0.5 - d * 0.25 - k * 0.05;
      return mem[P.band(clamp(v), 3, x, y, 0.3)];
    });
  }
  // the fingers, thin and dark-jointed, and the forearm over them
  for (const [tx, ty] of tips) {
    const n = Math.ceil(Math.hypot(tx - wx, ty - wy));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(wx + ((tx - wx) * i) / n), y = Math.round(wy + ((ty - wy) * i) / n);
      b.pset(x, y, i < n * 0.55 ? fur[2] : fur[1]);
    }
  }
  P.solid(b, [P.cap(shoulder[0], shoulder[1], wx, wy, 3, 2)], fur.slice(0, 4), { k: 0.9 });
  // the thumb's hook at the wrist
  const s = Math.sign(wx - shoulder[0]);
  for (const [dx, dy, c] of [[0, -2, fur[3]], [s, -3, fur[2]], [s * 2, -3, O]]) b.pset(wx + dx, wy + dy, c);
}

function front() {
  const b = new P.Buf(S, S);
  // the wings half open, hanging round it like a cope
  wing(b, { shoulder: [41, 63], wrist: [24, 52], tips: [[11, 76], [17, 86], [28, 89]], side: [40, 86], light: 0.75 });
  wing(b, { shoulder: [55, 63], wrist: [72, 52], tips: [[85, 76], [79, 86], [68, 89]], side: [56, 86], light: 0.45 });
  // the body: a pear of fur, a pale ruff down its chest, feet gripping
  P.solid(b, [P.ell(48, 74, 10.5, 14)], fur, { k: 1.6, ambient: 0.2, dark: 0.85 });
  for (let y = 64; y <= 84; y++)
    for (let x = 42; x <= 54; x++)
      if (((x - 47.5) / 5.5) ** 2 + ((y - 72) / 9) ** 2 < 1 + (P.hash(x, y, 3) - 0.5) * 0.5)
        b.pset(x, y, fur[P.band(clamp(0.95 - (x - 44) / 14 - (y - 64) / 34), 2, x, y, 0.3) + 3]);
  for (const s of [-1, 1]) for (const d of [0, 2, 4]) b.pset(48 + s * (3 + d), 89, O), b.pset(48 + s * (3 + d), 88, fur[2]);
  tufts(b, 38, 60, 58, 88, 8, 0.07);
  // the bells, flared up and out from the top of the head, their mouths towards us
  // the bells, rising off the top of the head and turned out, so their mouths show under the lips
  bellEar(b, { x: 25, y: 33, dx: 0.5, dy: 0.87, len: 15, w: 9.5, swing: -2 });
  bellEar(b, { x: 71, y: 33, dx: -0.5, dy: 0.87, len: 15, w: 9.5 });
  // the head
  P.solid(b, [P.ell(48, 56, 10, 8.5), P.ell(48, 61, 6, 4)], fur, { k: 1.5, ambient: 0.28 });
  tufts(b, 40, 48, 56, 64, 9, 0.06);
  eye(b, 43, 54, 1.8);
  eye(b, 53, 54, 1.8);
  // brows drawn down over them
  for (const [x, y] of [[41, 51], [42, 51], [43, 52], [55, 51], [54, 51], [53, 52]]) b.pset(x, y, fur[1]);
  // the snout and the open mouth: two long fangs, one beaded with venom
  for (const [x, y, c] of [[47, 58, skin[1]], [49, 58, skin[0]], [47, 59, O], [49, 59, O], [48, 59, fur[2]]]) b.pset(x, y, c);
  for (let x = 44; x <= 52; x++) for (let y = 62; y <= 63 + (Math.abs(x - 48) < 3 ? 1 : 0); y++) b.pset(x, y, O);
  for (const [x, y] of [[45, 63], [46, 64], [52, 62], [51, 63], [50, 64]]) b.pset(x, y, O);
  for (const fx of [45, 51]) {
    b.pset(fx, 62, R.fog[2]);
    b.pset(fx, 63, R.fog[2]);
    b.pset(fx, 64, R.fog[1]);
    b.pset(fx, 65, R.fog[1]);
  }
  b.pset(47, 63, skin[0]);
  b.pset(48, 63, skin[0]);
  // the venom on the near fang
  b.pset(51, 66, venom[1]);
  b.pset(51, 67, venom[2]);
  b.pset(52, 67, venom[1]);
  b.pset(51, 68, venom[0]);
  return P.selout(b, fur[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the wings spread over its back, the bells' crowns turned to us
  wing(b, { shoulder: [27, 36], wrist: [10, 26], tips: [[1, 48], [6, 58], [15, 63]], side: [26, 60], light: 0.7 });
  wing(b, { shoulder: [37, 36], wrist: [54, 26], tips: [[63, 48], [58, 58], [49, 63]], side: [38, 60], light: 0.45 });
  P.solid(b, [P.ell(32, 46, 10, 15)], fur, { k: 1.6, ambient: 0.2, dark: 0.8 });
  P.solid(b, [P.ell(32, 29, 10, 8.5)], fur, { k: 1.5, ambient: 0.2, dark: 0.85 });
  bellEar(b, { x: 18, y: 6, dx: 0.42, dy: 0.9, len: 16, w: 9.5, back: true });
  bellEar(b, { x: 46, y: 6, dx: -0.42, dy: 0.9, len: 16, w: 9.5, back: true });
  tufts(b, 20, 20, 44, 62, 10, 0.06);
  return P.selout(b, fur[1], O);
}

module.exports = { belfrey: front(), belfreyBack: back(), bellEar, wing };
