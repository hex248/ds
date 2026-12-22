// vesperwing (#29, belfrey's evolution), 96x96, head-on, wings spread wide and raised: a great bat
// with belfrey's plum-brown fur, bell ears and venom-green eyes, its fangs long now. its wings are no
// longer skin: each panel between the long dark fingers is a torn hymnbook page, yellowed and foxed,
// ragged along the trailing edge, ruled and printed in lines of tiny words, every letter the wrong
// way round. from behind, the print shows through the pages the right way, and almost reads.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { fur, skin, venom, poly, tufts, eye } = require("./pipling.cjs");
const { bellEar } = require("./belfrey.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

// the pages: an old yellowed paper, its shadow the fur's palest tone, the print in the fur's dark
const paper = [fur[3], ...P.hueRamp(2, { hue: 48, shift: 10, sat: 0.28, satDrop: 0.1, light: [0.66, 0.82] }).map(snap)];
const ink = fur[2];
const HYMN = ["ABIDE WITH ME", "FAST FALLS THE", "EVENTIDE", "THE DARKNESS", "DEEPENS LORD", "WITH ME ABIDE", "HOLD THOU THY", "CROSS BEFORE", "MY CLOSING EYES", "AMEN"];

/** a line of print in the 3x5 font, each letter mirrored when `mirror`, kept to where keep(x, y) says */
function print(b, x0, y, text, { mirror, keep }) {
  let x = x0;
  for (const ch of text) {
    const g = P.FONT[ch];
    if (g)
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 3; i++) if (g[j * 3 + (mirror ? 2 - i : i)] === "1" && keep(x + i, y + j)) b.pset(x + i, y + j, ink);
    x += 4;
  }
}

/**
 * a wing of pages: the forearm from the shoulder up to the wrist, the long fingers out to the tips,
 * and between each pair a torn page, lit from the top left, ruled and printed. `mirror` prints the
 * words the wrong way round, as they are on its front; from behind they read the right way.
 */
function wing(b, { shoulder, wrist, tips, side, light, mirror, seed, scale = 1 }) {
  const [wx, wy] = wrist;
  const ends = [...tips, side];
  let line = seed;
  for (let k = 0; k < ends.length - 1; k++) {
    const [ax, ay] = ends[k], [bx, by] = ends[k + 1];
    // the trailing edge sags up between the tips, and is torn: notches and a ragged run
    const n = 7;
    const hem = [];
    for (let i = 1; i < n; i++) {
      const f = i / n;
      const sag = Math.sin(f * Math.PI) * 0.22;
      const tear = (P.hash(i, k, seed) - 0.5) * 4 * scale + (P.hash(i, k, seed + 1) > 0.75 ? -3 * scale : 0);
      const hx = ax + (bx - ax) * f, hy = ay + (by - ay) * f;
      const dx = wx - hx, dy = wy - hy, dl = Math.hypot(dx, dy);
      hem.push([hx + dx * sag + (dx / dl) * tear, hy + dy * sag + (dy / dl) * tear]);
    }
    const panel = [[wx, wy], ends[k], ...hem, ends[k + 1]];
    if (k === ends.length - 2) panel.push(shoulder);
    const page = new P.Buf(b.w, b.h);
    poly(page, panel, (x, y) => {
      const d = Math.hypot(x - wx, y - wy) / Math.hypot(ax - wx, ay - wy);
      const across = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
      // each page bellies between its fingers: lit by the leading one, shadowed into the fold behind
      const v = light + 0.35 - Math.abs(across - 0.35) * 0.7 - d * 0.15 - k * 0.06 + (P.noise(x * 0.4, y * 0.4, seed + k) - 0.5) * 0.2;
      return paper[P.band(clamp(v), 3, x, y, 0.3)];
    });
    // foxing: the odd brown spot
    for (let i = 0; i < 4; i++) {
      const fx = Math.round(wx + (ax - wx) * (0.4 + P.hash(i, k, seed + 3) * 0.4) + (bx - ax) * P.hash(i, k, seed + 4) * 0.5);
      const fy = Math.round(wy + (ay - wy) * (0.4 + P.hash(i, k, seed + 5) * 0.4) + (by - ay) * P.hash(i, k, seed + 4) * 0.5);
      if (page.get(fx, fy) >>> 24) page.pset(fx, fy, paper[0]);
    }
    // the print: lines of mirrored words, kept a pixel in from the page's edges
    const on = (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0, 2]].every(([dx, dy]) => page.get(x + dx, y + dy) >>> 24);
    const ys = panel.map((p) => p[1]), xs = panel.map((p) => p[0]);
    const step = scale < 1 ? 5 : 7;
    for (let y = Math.ceil(Math.min(...ys)) + 2; y < Math.max(...ys) - 4; y += step) {
      const text = HYMN[line++ % HYMN.length];
      // set the line from the page's binding edge, nearest the body
      const x0 = Math.floor(Math.min(...xs)) - 1;
      if (scale < 1) {
        // too small for letters: a broken rule for each line of print
        for (let x = x0; x <= Math.max(...xs); x++) if (on(x, y) && P.hash(x >> 1, y, seed + 7) > 0.3) page.pset(x, y, ink);
      } else print(page, x0 + ((line * 3) % 5), y, (text + " " + text).split("").reverse().join(""), { mirror, keep: on });
    }
    b.sprite(page, 0, 0);
  }
  // the fingers: long and dark, the binding the pages are sewn to, a knuckle at the middle
  for (const [tx, ty] of tips) {
    const pts = [[wx, wy, 1.6 * scale], [(wx + tx) / 2, (wy + ty) / 2, 1.2 * scale], [tx, ty, 0.6]];
    for (let t = 0; t <= 1; t += 0.01) {
      const i = t < 0.5 ? 0 : 1, u = (t - i * 0.5) * 2;
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, r = pts[i][2] + (pts[i + 1][2] - pts[i][2]) * u;
      for (let yy = Math.floor(y - r); yy <= y + r; yy++)
        for (let xx = Math.floor(x - r); xx <= x + r; xx++)
          if (Math.hypot(xx - x, yy - y) <= r) b.pset(xx, yy, xx - x + yy - y < -0.5 ? fur[2] : fur[0]);
    }
    const mx = Math.round((wx + tx) / 2), my = Math.round((wy + ty) / 2);
    b.pset(mx - 1, my - 1, fur[3]);
  }
  P.solid(b, [P.cap(shoulder[0], shoulder[1], wx, wy, 3.6 * scale, 2.4 * scale)], fur.slice(0, 4), { k: 0.9 });
  const s = Math.sign(wx - shoulder[0]);
  for (const [dx, dy, c] of [[0, -2, fur[3]], [s, -3, fur[2]], [s * 2, -4, O]]) b.pset(wx + dx, wy + dy, c);
}

function front() {
  const b = new P.Buf(S, S);
  // the wings, spread wide and raised, each a sheaf of torn pages printed backwards
  wing(b, { shoulder: [41, 60], wrist: [13, 32], tips: [[0, 36], [2, 60], [11, 77], [27, 86]], side: [41, 79], light: 0.8, mirror: true, seed: 11 });
  wing(b, { shoulder: [55, 60], wrist: [83, 32], tips: [[96, 36], [94, 60], [85, 77], [69, 86]], side: [55, 79], light: 0.55, mirror: true, seed: 23 });
  // the body: broad and deep-furred, a pale ruff down its chest, feet gripping
  P.solid(b, [P.ell(48, 72, 12, 15)], fur, { k: 1.6, ambient: 0.2, dark: 0.85 });
  for (let y = 61; y <= 84; y++)
    for (let x = 41; x <= 55; x++)
      if (((x - 47.5) / 6.5) ** 2 + ((y - 70) / 10) ** 2 < 1 + (P.hash(x, y, 3) - 0.5) * 0.5)
        b.pset(x, y, fur[P.band(clamp(0.95 - (x - 44) / 14 - (y - 62) / 34), 2, x, y, 0.3) + 3]);
  for (const s of [-1, 1]) for (const d of [0, 2, 4]) b.pset(48 + s * (3 + d), 88, O), b.pset(48 + s * (3 + d), 87, fur[2]);
  tufts(b, 36, 56, 60, 87, 8, 0.07);
  // the bells, then the head
  bellEar(b, { x: 25, y: 31, dx: 0.5, dy: 0.87, len: 16, w: 10, swing: -2 });
  bellEar(b, { x: 71, y: 31, dx: -0.5, dy: 0.87, len: 16, w: 10 });
  P.solid(b, [P.ell(48, 52, 11, 9), P.ell(48, 58, 6.5, 4)], fur, { k: 1.5, ambient: 0.28 });
  tufts(b, 38, 44, 58, 60, 9, 0.06);
  eye(b, 43, 50, 1.8);
  eye(b, 53, 50, 1.8);
  for (const [x, y] of [[40, 47], [41, 47], [42, 47], [43, 48], [56, 47], [55, 47], [54, 47], [53, 48]]) b.pset(x, y, fur[1]);
  // the snout and the open mouth: long fangs, both beaded with venom
  for (const [x, y, c] of [[47, 55, skin[1]], [49, 55, skin[0]], [47, 56, O], [49, 56, O], [48, 56, fur[2]]]) b.pset(x, y, c);
  for (let x = 43; x <= 53; x++) for (let y = 59; y <= 60 + (Math.abs(x - 48) < 4 ? 1 : 0); y++) b.pset(x, y, O);
  b.pset(47, 60, skin[0]);
  b.pset(48, 60, skin[0]);
  b.pset(49, 60, skin[0]);
  for (const fx of [44, 52]) {
    for (let y = 59; y <= 63; y++) b.pset(fx, y, R.fog[y < 61 ? 2 : 1]);
    b.pset(fx, 64, venom[1]);
    b.pset(fx, 65, venom[0]);
  }
  b.pset(52, 66, venom[2]);
  return P.selout(b, fur[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the pages spread over its back, the print showing through the right way
  wing(b, { shoulder: [27, 34], wrist: [10, 14], tips: [[0, 16], [0, 38], [6, 52], [17, 60]], side: [27, 55], light: 0.7, mirror: false, seed: 31, scale: 0.7 });
  wing(b, { shoulder: [37, 34], wrist: [54, 14], tips: [[63, 16], [63, 38], [57, 52], [46, 60]], side: [37, 55], light: 0.45, mirror: false, seed: 37, scale: 0.7 });
  P.solid(b, [P.ell(32, 44, 9.5, 14)], fur, { k: 1.6, ambient: 0.2, dark: 0.8 });
  P.solid(b, [P.ell(32, 27, 9.5, 8)], fur, { k: 1.5, ambient: 0.2, dark: 0.85 });
  bellEar(b, { x: 17, y: 6, dx: 0.5, dy: 0.86, len: 15, w: 9.5, back: true });
  bellEar(b, { x: 47, y: 6, dx: -0.5, dy: 0.86, len: 15, w: 9.5, back: true });
  tufts(b, 22, 18, 42, 60, 10, 0.06);
  return P.selout(b, fur[1], O);
}

module.exports = { vesperwing: front(), vesperwingBack: back() };
