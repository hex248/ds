// barghest (#32, lychhound's evolution), 96x96, three-quarters on: a huge shaggy black dog, the same
// soot-black cold-sheened coat as grimpup and lychhound, built as one great round mass: a massive deep
// chest and shoulders, the back sloping down to lower hindquarters, the big head low and thrust forward,
// thick legs feathered with shag and planted wide. the puppy's shag hangs off it everywhere, and the
// locks of its mane turn to dull iron chain at their ends. its eyes are grimpup's round lamps again,
// deep under a heavy brow. its footsteps fall a step behind it: a pale see-through double of its near
// hind leg stands a stride back. the back: the massive shaggy back and shoulders from above, chains
// hanging off the mane, the head turned to the foe with one ear and one lamp showing past it.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { fur, mist, lock, fringe, coat, eye } = require("./grimpup.cjs");
const S = 96;
const O = R.outline[0];

const iron = P.hueRamp(3, { hue: 30, shift: 10, sat: 0.1, satDrop: 0.2, light: [0.3, 0.68] }).map(snap);

/**
 * a hanging chain from (x, y), `n` links long, leaning by `lean` pixels per link: face-on links are an
 * oval ring round a dark hole, lit on the left; between them, edge-on links are a short bar
 */
function chain(b, x, y, n, lean = 0) {
  let cx = x, cy = y;
  for (let i = 0; i < n; i++) {
    const px = Math.round(cx), py = Math.round(cy);
    if (i % 2 === 0) {
      // an oval 4 wide and 5 tall, hollow
      for (const [dx, dy, c] of [[0, 0, 2], [1, 0, 1], [-1, 1, 2], [2, 1, 1], [-1, 2, 2], [2, 2, 0], [-1, 3, 1], [2, 3, 0], [0, 4, 1], [1, 4, 0]]) b.pset(px + dx, py + dy, iron[c]);
      for (let dy = 1; dy <= 3; dy++) {
        b.pset(px, py + dy, O);
        b.pset(px + 1, py + dy, O);
      }
      cy += 4;
    } else {
      b.pset(px, py, iron[2]);
      b.pset(px, py + 1, iron[1]);
      b.pset(px + 1, py, iron[1]);
      b.pset(px + 1, py + 1, iron[0]);
      cy += 2;
    }
    cx += lean;
  }
}

/** the lagging step: a pale see-through double of a leg, a stride behind it, never over the dog itself */
function echo(b, src, dx, dy) {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      if (!(src.get(x, y) >>> 24)) continue;
      const tx = x + dx + 1, ty = y + dy + 1;
      if (b.get(tx, ty) >>> 24) continue;
      const edge = !(src.get(x - 1, y) >>> 24) || !(src.get(x + 1, y) >>> 24) || !(src.get(x, y - 1) >>> 24) || !(src.get(x, y + 1) >>> 24);
      if (edge) b.pset(tx, ty, mist[1]);
      else if (P.bt(tx, ty) < 0.3) b.pset(tx, ty, mist[0]);
    }
}

/** a lock of the mane drawn on its own, a dark seam down its shaded side so it reads over the coat */
function strand(b, prim, seed) {
  const t = new P.Buf(b.w, b.h);
  coat(t, [prim], { seed, ambient: 0.3, k: 1, dark: 1.1 });
  for (let y = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++) {
      if (!(t.get(x, y) >>> 24)) continue;
      b.pset(x, y, !(t.get(x + 1, y) >>> 24) ? fur[0] : t.get(x, y));
    }
}

/** toes: dark splits across the front of a paw */
function toes(b, x, y, n = 3) {
  for (let i = 0; i < n; i++) {
    b.pset(x + i * 2.5, y, fur[0]);
    b.pset(x + i * 2.5, y + 1, fur[0]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  // the far legs and tail, in shade, feathered down their backs
  coat(
    b,
    [
      P.cap(48, 66, 52, 89, 5.4, 4),
      P.ell(53, 90.5, 5.5, 2.6),
      P.cap(61, 66, 59, 89, 5.4, 4),
      P.ell(58, 90.5, 5.5, 2.6),
      ...fringe([[54, 74], [54, 79], [55, 84]], 0.9, 4, 60, 1.8),
      ...fringe([[64, 73], [63, 78], [62, 83]], 0.9, 4, 61, 1.8),
    ],
    { seed: 61, dark: 0.75 },
  );
  coat(b, [P.cap(76, 55, 83, 65, 4.4, 3.6), P.cap(83, 65, 82, 74, 3.6, 2.6), ...fringe([[81, 60], [84, 65], [84, 70], [82, 73]], 1.2, 6, 62, 2)], { seed: 62, dark: 0.8 });
  // the near hind leg on its own, so it can be doubled: a thick hock, a big foot
  const hind = new P.Buf(S, S);
  coat(hind, [P.cap(69, 64, 75, 82, 5.8, 4), P.cap(75, 82, 72, 89, 4, 4), P.ell(70, 90.5, 6, 3), ...fringe([[75, 70], [77, 75], [77, 80]], 0.7, 5, 63, 2)], { seed: 63, ambient: 0.2 });
  toes(hind, 67, 90);
  for (let i = 0; i < hind.px.length; i++) if (hind.px[i] >>> 24) b.px[i] = hind.px[i];
  // the near foreleg, thick and planted out wide, feathered down its back
  coat(b, [P.cap(35, 66, 29, 88, 6.6, 5), P.ell(27, 90, 7, 3.2), ...fringe([[37, 72], [36, 77], [35, 82]], 0.8, 5, 67, 2.2)], { seed: 65, ambient: 0.16, k: 1.6 });
  toes(b, 23, 90);
  // everything above the legs sits a little higher, on longer legs
  b.oy = 5;
  // one great mass: the shoulders' hump, the deep chest, the barrel sloping down to the haunch, shag
  // breaking every edge
  coat(
    b,
    [
      P.ell(41, 53, 15, 14),
      P.ell(36, 66, 13, 14),
      P.cap(46, 58, 63, 63, 13, 9),
      P.ell(67, 67, 10, 10),
      // the top line: locks lying back off the hump, the back and the rump
      ...fringe([[44, 40], [50, 42], [55, 46], [60, 50], [65, 54], [70, 57]], -0.2, 4, 64, 2.8),
      // the chest ruff and the belly's fringe
      ...fringe([[28, 76], [33, 79], [39, 79], [44, 76]], Math.PI / 2 + 0.15, 6, 65, 2.8),
      ...fringe([[49, 70], [54, 71], [59, 71], [63, 71]], Math.PI / 2 + 0.25, 5, 66, 2.4),
      // feathering down the back of the haunch
      ...fringe([[75, 63], [76, 68]], 0.6, 6, 68, 2.4),
    ],
    { seed: 64, ambient: 0.1, k: 2.2 },
  );
  // the head, big and low, thrust forward: a broad skull, a deep blunt muzzle, the heavy jaw, ears up
  coat(b, [P.cap(21, 51, 17, 42, 3.6, 0.8)], { seed: 69, dark: 0.65 });
  coat(
    b,
    [
      P.ell(24, 57, 11, 10),
      P.cap(18, 62, 9, 65, 6, 5),
      P.cap(20, 69, 11, 69.5, 4, 3.4),
      ...fringe([[29, 66], [33, 64], [25, 68]], Math.PI / 2 + 0.2, 5, 70, 2.4),
      ...fringe([[33, 50], [34, 56]], 0.3, 5, 71, 2.2),
    ],
    { seed: 67, k: 1.6, ambient: 0.16 },
  );
  coat(b, [P.cap(29, 51, 34, 41, 4.2, 0.8), lock(32, 50, -0.4, 4, 1.6)], { seed: 72, ambient: 0.2 });
  // the lamps deep under a heavy brow, the brow's shadow over their tops
  for (const [ex, ey, r] of [[16, 56, 2.6], [26, 56, 3]])
    for (let x = Math.floor(ex - r - 1); x <= ex + r + 1; x++) for (const dy of [-1, 0]) b.pset(x, Math.round(ey - r + dy + Math.abs(x - ex) * 0.2), fur[0]);
  eye(b, 16, 56.5, 2.3, { halo: false });
  eye(b, 26, 56.5, 2.7, { halo: false });
  for (let x = 12; x <= 31; x++) if (Math.abs(x - 21) > 1) b.pset(x, Math.round(52.5 + Math.abs(x - 21) * 0.12), fur[3]);
  // nose, mouth, a fang
  for (const [x, y] of [[4, 62], [5, 62], [6, 62], [7, 62], [4, 63], [5, 63], [6, 63], [5, 64]]) b.pset(x, y, O);
  b.pset(5, 61, fur[3]);
  b.pset(6, 61, fur[2]);
  for (let x = 7; x <= 23; x++) b.pset(x, Math.round(66.5 + (x - 7) * 0.08), fur[0]);
  b.pset(11, 67, R.bone[3]);
  // the mane's locks off the neck and shoulders, ending in chain
  const mane = [[37, 46, 66, 5, -0.2], [44, 47, 70, 5, 0], [51, 49, 67, 3, 0.15]];
  mane.forEach(([x, y0, y1], i) => strand(b, P.cap(x + 2, y0, x, y1 - 1, 3.2, 1.2), 73 + i));
  for (const [x, , y1, n, lean] of mane) chain(b, x - 1, y1 - 1, n, lean);
  b.oy = 0;
  const o = P.selout(b, fur[1], O);
  // a step behind it, the sound of its feet: the near hind leg again, pale, a stride back
  echo(o, hind, 12, 0);
  return o;
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the massive shaggy back and shoulders filling the frame, the haunches low
  // at the bottom, the mane hanging in chain off the shoulders, the head beyond them turned right
  // to the foe, one ear and one lamp showing past its cheek
  coat(b, [P.ell(52, 21, 10, 8.5), P.cap(56, 24, 63, 27, 5, 3.6)], { seed: 85, k: 1.3, ambient: 0.22 });
  coat(b, [P.cap(51, 16, 55, 3, 4.6, 0.8)], { seed: 86, ambient: 0.22 });
  eye(b, 58, 20.5, 2.4, { halo: false, pupil: false });
  for (let x = 55; x <= 62; x++) b.pset(x, Math.round(17 + (x - 55) * 0.15), fur[0]);
  coat(
    b,
    [
      P.ell(32, 30, 22, 13),
      P.ell(31, 46, 21, 14),
      P.ell(15, 56, 9, 9),
      P.ell(47, 56, 9, 9),
      ...fringe([[14, 22], [20, 18], [27, 16], [34, 16], [41, 17], [48, 21]], Math.PI + 0.5, 3, 81, 3),
      ...fringe([[11, 28], [10, 36], [9, 44], [8, 52]], Math.PI / 2 + 0.7, 5, 82, 2.8),
      ...fringe([[52, 30], [53, 38], [54, 46], [55, 53]], Math.PI / 2 - 0.7, 5, 83, 2.8),
    ],
    { seed: 82, ambient: 0.1, k: 2.2 },
  );
  // the spine's parting down its back
  for (let y = 36; y <= 60; y++) b.pset(31 + Math.round(Math.sin(y * 0.3) * 0.5), y, y % 3 === 0 ? fur[2] : fur[0]);
  // the mane over the shoulders, its locks hanging down its back and ending in chain
  const mane = [[17, 22, 38, 3, -0.2], [27, 19, 42, 4, -0.05], [38, 20, 40, 4, 0.1], [47, 24, 36, 3, 0.2]];
  mane.forEach(([x, y0, y1], i) => strand(b, P.cap(x, y0, x + (x - 32) * 0.1, y1 - 1, 3.4, 1.2), 84 + i));
  for (const [x, , y1, n, lean] of mane) chain(b, Math.round(x + (x - 32) * 0.1) - 1, y1 - 1, n, lean);
  return P.selout(b, fur[1], O);
}

module.exports = { barghest: front(), barghestBack: back() };
