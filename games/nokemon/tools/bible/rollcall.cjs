// rollcall (#61, never evolves), 96x96, head-on: a child-sized figure of chalk dust with an old
// school handbell for a head, sat mouth down on its narrow shoulders: dark iron gone near black, worn
// to a dull warm shine, a long turned wooden handle standing up from its crown. someone has drawn a
// face on the bell in chalk, two round eyes and a mouth open on the word "here", and one hand is up,
// out and as high as it will go, answering the register. the other hangs at its side. below the
// waist it comes apart into drifting dust. from behind, the bell's crown, the hand still up, and
// the register chalked on the back of the bell: three names, each one ticked.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { lathe } = require("./shellmit.cjs");
const S = 96;
const O = R.outline[0];

const iron = P.hueRamp(5, { hue: 30, shift: 22, sat: 0.17, satDrop: 0.25, light: [0.06, 0.38] }).map(snap);
const chalk = P.hueRamp(5, { hue: 195, shift: 40, sat: 0.14, satDrop: 0.1, light: [0.42, 0.92] }).map(snap);
const wood = [R.wood[1], R.wood[2], R.wood[3], R.wood[4]];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** the handbell's profile from its lip (t = 0) up: a flared lip, waisted sides, a round shoulder */
const BELL = { len: 20, shoulder: 16 };
const bellRadius = (r0) => (t) => {
  const r = r0 * (0.6 + 0.4 * Math.exp(-t / 3.4)) - t * 0.03;
  if (t <= BELL.shoulder) return r;
  const q = (t - BELL.shoulder) / (BELL.len - BELL.shoulder);
  return r * Math.sqrt(Math.max(0, 1 - q ** 2.4));
};

/** dark iron, worn to a dull warm shine where the light catches it, a cast band round the waist */
const bellPaint = ({ t, lit, out, x, y }) => {
  if (!out) return t < 1 ? iron[1] : O;
  let i = P.band(clamp(-0.12 + lit * 1.05), 4, x, y, 0.2);
  if (Math.abs(t - 12) < 0.45) i = Math.min(3, i + 1);
  else if (Math.abs(t - 12.9) < 0.45) i = Math.max(0, i - 1);
  if (lit > 0.8 && t > 2) return iron[4];
  return iron[i];
};

/** the bell, mouth down at (cx, cy), and its long turned handle, scaled to its lip's radius r0;
 * returns the middle of its waist */
function bell(b, { cx, cy, axis, r0 }) {
  const k = r0 / 13, len = BELL.len * k;
  const l = Math.hypot(...axis);
  const tx = cx + (axis[0] / l) * len, ty = cy + (axis[1] / l) * len;
  // the handle: a collar on the crown, a bead, a long grip swelling a little, a round knob
  P.solid(
    b,
    [
      P.ell(tx, ty, 2.8 * k, 1.4 * k),
      P.ell(tx, ty - 2.2 * k, 2 * k, 1.2 * k),
      P.cap(tx, ty - 3 * k, tx, ty - 9 * k, 1.5 * k, 1.9 * k),
      P.ell(tx, ty - 10.5 * k, 2.4 * k, 2.2 * k),
    ],
    wood,
    { k: 0.7 },
  );
  const radius = bellRadius(13);
  lathe(b, { cx, cy, axis, len, radius: (t) => radius(t / k) * k, paint: (q) => bellPaint({ ...q, t: q.t / k }) });
  return [cx + (axis[0] / l) * 7.5 * k, cy + (axis[1] / l) * 7.5 * k];
}

/** a stroke of chalk: dry and broken, a pixel missing here and there */
function stroke(b, pts, seed, c = chalk[3]) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n);
      if (P.hash(x, y, seed) < 0.12) continue;
      b.pset(x, y, P.hash(x, y, seed + 1) < 0.25 ? chalk[2] : c);
    }
  }
}
const ring = (x, y, rx, ry) => Array.from({ length: 17 }, (_, k) => [x + Math.cos((Math.PI * 2 * k) / 16) * rx, y + Math.sin((Math.PI * 2 * k) / 16) * ry]);

/**
 * the dust: soft chalk forms lit from the top left, ragged at the edge, coming apart below `fade`:
 * the lower it goes the more of it is gone, until it's only specks
 */
function dust(b, prims, { fade, gone, seed }) {
  const t = new P.Buf(b.w, b.h);
  P.solid(t, prims, chalk, { k: 1.6 });
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const c = t.get(x, y);
      if (!(c >>> 24)) continue;
      const k = clamp((y - fade) / (gone - fade));
      if (k > 0 && P.noise(x * 0.45, y * 0.3, seed) * 0.7 + P.hash(x, y, seed) * 0.3 < k) continue;
      let edge = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!(t.get(x + dx, y + dy) >>> 24)) edge++;
      if (edge && P.hash(x, y, seed + 3) < 0.25) continue;
      const i = chalk.indexOf(c), n = P.noise(x * 0.25, y * 0.7, seed + 4);
      b.pset(x, y, n > 0.84 ? chalk[Math.min(4, i + 1)] : n < 0.12 ? chalk[Math.max(0, i - 1)] : c);
    }
}

/** loose specks of dust drifting off to one side, put on after the outline so they stay soft */
function specks(b, x0, y0, x1, y1, n, seed, drift = 0) {
  const rng = P.rng(seed);
  for (let i = 0; i < n; i++) {
    const v = rng(), x = Math.round(x0 + rng() * (x1 - x0) + drift * v), y = Math.round(y0 + v * (y1 - y0));
    if (b.get(x, y) >>> 24) continue;
    b.pset(x, y, rng() < 0.5 ? chalk[1] : chalk[2]);
  }
}

/** an open hand held up: a palm and four fingers, the thumb out to the side */
function hand(x, y, s, k = 1) {
  return [
    P.ell(x, y, 3 * k, 2.8 * k),
    P.cap(x - 2 * k, y - 1.8 * k, x - 3 * k, y - 5.8 * k, 0.95 * k, 0.8 * k),
    P.cap(x - 0.7 * k, y - 2.2 * k, x - 0.9 * k, y - 6.8 * k, 0.95 * k, 0.8 * k),
    P.cap(x + 0.7 * k, y - 2.2 * k, x + 1 * k, y - 6.4 * k, 0.95 * k, 0.8 * k),
    P.cap(x + 2 * k, y - 1.8 * k, x + 2.8 * k, y - 5 * k, 0.9 * k, 0.7 * k),
    P.cap(x + s * 2.6 * k, y + 0.8 * k, x + s * 5 * k, y - 1.4 * k, 0.95 * k, 0.7 * k),
  ];
}

/** a hand hanging down, fingers together, the thumb forward */
const limp = (x, y) => [P.ell(x, y, 2.4, 2.8), P.cap(x, y + 1, x + 0.4, y + 5, 1.8, 1.2), P.cap(x - 1.6, y, x - 2.4, y + 3, 0.9, 0.7)];

function front() {
  const b = new P.Buf(S, S);
  // the dust: narrow shoulders, a small chest, a waist that frays away into a drift; one arm hanging
  // at its side, the other reached out and up as high as it goes
  dust(
    b,
    [
      P.ell(49, 61, 11.5, 5),
      P.ell(49, 66, 8.5, 6.5),
      P.cap(49, 70, 47, 79, 6.5, 5),
      P.cap(47, 79, 41, 86, 5, 2),
      P.cap(59, 61, 62, 70, 2.6, 2.2),
      P.cap(62, 70, 63, 76, 2.2, 2),
      ...limp(63.5, 78),
      P.cap(39, 61, 29, 53, 2.8, 2.4),
      P.cap(29, 53, 21, 43, 2.4, 2.1),
      ...hand(18.5, 39.5, -1, 1.45),
    ],
    { fade: 73, gone: 89, seed: 3 },
  );
  // the bell for a head, sat mouth down on its shoulders
  const [fx, fy] = bell(b, { cx: 49, cy: 59, axis: [0.04, -0.99, -0.12], r0: 12 });
  // a face drawn on it in chalk: two round eyes, a mouth open on "here"
  stroke(b, ring(fx - 4, fy - 0.5, 2.2, 2.4), 11);
  stroke(b, ring(fx + 4, fy - 0.5, 2.2, 2.4), 12);
  b.pset(Math.round(fx - 4), Math.round(fy - 0.5), chalk[4]);
  b.pset(Math.round(fx + 4), Math.round(fy - 0.5), chalk[4]);
  stroke(b, ring(fx, fy + 4.5, 1.7, 1.5), 13);
  const out = P.selout(b, chalk[2], O);
  specks(out, 36, 77, 60, 87, 22, 5, -10);
  specks(out, 10, 36, 26, 46, 5, 6);
  return out;
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the dust's narrow back, the hand still up and out on its right, the bell
  // over its crown with the handle on top
  dust(
    b,
    [
      P.ell(30, 45, 13, 6),
      P.ell(30, 52, 10, 8),
      P.cap(30, 56, 28, 66, 8, 6),
      P.cap(18, 46, 16, 56, 2.8, 2.4),
      ...limp(16, 58),
      P.cap(41, 44, 49, 34, 3, 2.6),
      P.cap(49, 34, 54, 22, 2.6, 2.3),
      ...hand(55.5, 18, 1, 1.3),
    ],
    { fade: 58, gone: 72, seed: 8 },
  );
  const [wx, wy] = bell(b, { cx: 30, cy: 43, axis: [0, -0.96, 0.26], r0: 13 });
  // chalked on the back of it, the register: a column of scribbled names, each one ticked
  for (const [k, w] of [[0, 6], [1, 4], [2, 5]]) {
    const y = Math.round(wy - 4 + k * 3), x = Math.round(wx - 5);
    stroke(b, [[x, y], [x + w, y]], 20 + k, chalk[2]);
    stroke(b, [[x + 7, y - 1], [x + 8, y], [x + 10, y - 2]], 30 + k);
  }
  const out = P.selout(b, chalk[2], O);
  specks(out, 14, 56, 46, 64, 14, 9, -6);
  return out;
}

module.exports = { rollcall: front(), rollcallBack: back() };
