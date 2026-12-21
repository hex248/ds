// brackmaw (#9, mistoad's evolution), 96x96, head-on: a huge toad sitting bolt upright on its
// haunches like a stone idol, heavy and still, the hips broad and the chest narrower, the forelegs
// straight down to the ground. the line's skin gone deep teal-black, its warts, and its haunches still
// coming apart into mist; the lantern eyes, half-lidded, are the brightest thing on it. the wrong
// detail grown all the way: its mouth runs right round its head, just open, a dark gap with a wet
// glint of teeth at the sides, the crown sitting on it like a lid.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { mist, eye, disc, dissolve } = require("./mistoad.cjs");
const S = 96;
const O = R.outline[0];
const body = P.hueRamp(5, { hue: 196, shift: 30, sat: 0.26, satDrop: 0.25, light: [0.08, 0.46] }).map(snap);

function warts(b, pts) {
  for (const [x, y] of pts) {
    if (!(b.get(x, y) >>> 24)) continue;
    b.pset(x, y, body[4]);
    b.pset(x + 1, y, body[3]);
    b.pset(x, y + 1, body[2]);
    b.pset(x + 1, y + 1, body[0]);
  }
}

/** the mouth: a dark gap round the head, its arc bowing toward the viewer, the lid's rim lit above and
 * the lower lip below, and where it turns away at the sides, cut clean through the silhouette */
function seam(b, { cx, y, rx, bow, gap = 2, teeth = true }) {
  for (let x = cx - rx - 2; x <= cx + rx + 2; x++) {
    const u = (x - cx) / rx;
    if (Math.abs(u) > 1.08) continue;
    const yy = Math.round(y + bow * Math.sqrt(Math.max(0, 1 - u * u)));
    const side = Math.abs(u) > 0.95;
    for (let k = 0; k < gap; k++) {
      if (!(b.get(x, yy + k) >>> 24)) continue;
      if (side) b.px[(yy + k) * b.w + x] = 0;
      else b.pset(x, yy + k, O);
    }
    if (side) continue;
    // the lid's lip overhangs, lit along its edge; the lower lip catches a line of light
    if (b.get(x, yy - 1) >>> 24) b.pset(x, yy - 1, u < 0.3 ? body[3] : body[2]);
    if (b.get(x, yy + gap) >>> 24) b.pset(x, yy + gap, body[1]);
    // a wet glint of small teeth deep in the gap, toward the sides
    if (teeth && Math.abs(u) > 0.55 && Math.abs(u) < 0.9 && x % 3 === 0) b.pset(x, yy + gap - 1, mist[1]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 48;
  // the idol: broad haunches low and wide, a narrower chest rising out of them, the head on top
  P.solid(
    b,
    [
      P.ell(cx, 79, 26, 6),
      P.ell(cx - 26, 77, 15, 11),
      P.ell(cx + 26, 77, 15, 11),
      P.cap(cx, 75, cx, 58, 20, 17),
      P.ell(cx, 48, 26, 11),
      P.ell(cx - 14, 38, 7, 6),
      P.ell(cx + 14, 38, 7, 6),
    ],
    body,
    { k: 1.5, ambient: 0.18 },
  );
  dissolve(b, { cx, y0: 68, y1: 92, reach: 34, soft: 8 });
  // the emptied sac: a loose dewlap in dull folds, hanging down the chest
  P.solid(b, [P.ell(cx, 64, 11, 9)], [body[2], body[3], mist[0]], { k: 1.2, ambient: 0.2 });
  for (const [y, w] of [[61, 8], [66, 9], [70, 6]]) for (let x = cx - w; x <= cx + w; x++) b.pset(x, Math.round(y + ((x - cx) / w) ** 2 * 2), body[1]);
  // the forelegs: straight pillars to the ground, the hands spread flat
  P.solid(b, [P.cap(cx - 15, 66, cx - 16, 82, 6, 5), P.cap(cx + 15, 66, cx + 16, 82, 6, 5)], body, { k: 1.3, ambient: 0.18 });
  for (const s of [-1, 1]) {
    P.solid(b, [P.ell(cx + s * 17, 85, 8, 3)], body, { k: 1.2, ambient: 0.18 });
    for (const dx of [-5, -1, 3]) b.pset(cx + s * 17 + s * dx, 87, body[0]);
  }
  warts(b, [[cx - 20, 43], [cx - 6, 41], [cx + 6, 41], [cx + 20, 43], [cx - 30, 70], [cx + 30, 70], [cx - 24, 64], [cx + 24, 64], [cx - 34, 78], [cx + 33, 78], [cx - 20, 56], [cx + 19, 56], [cx - 27, 84], [cx + 26, 84]]);
  // eyes: the same lantern globes, lids down to half
  for (const ex of [cx - 14, cx + 14]) {
    disc(b, ex, 38, 4.6, (x, y, d) => {
      if (y < 37) b.pset(x, y, d > 3.7 ? body[2] : body[3]);
      else b.pset(x, y, d > 3.7 ? eye[0] : y > 39 ? eye[1] : eye[2]);
    });
    for (let x = ex - 4; x <= ex + 4; x++) b.pset(x, 37, body[0]);
    for (let x = ex - 1; x <= ex + 1; x++) b.pset(x, 39, O);
  }
  b.pset(cx - 3, 46, body[0]);
  b.pset(cx + 3, 46, body[0]);
  seam(b, { cx, y: 49, rx: 26, bow: 4, gap: 2 });
  return P.selout(b, body[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the head on the narrower shoulders, the eye domes, and the mouth running
  // right round the back of its head under the lid; broad haunches below, coming apart into mist
  P.solid(
    b,
    [P.ell(32, 58, 26, 9), P.ell(10, 54, 12, 10), P.ell(54, 54, 12, 10), P.cap(32, 56, 32, 40, 17, 15), P.ell(32, 27, 23, 11), P.ell(20, 17, 7, 6), P.ell(44, 17, 7, 6)],
    body,
    { k: 1.5, ambient: 0.18 },
  );
  for (const ex of [20, 44]) for (let x = ex - 3; x <= ex + 3; x++) b.pset(x, 12 + (Math.abs(x - ex) > 2 ? 1 : 0), Math.abs(x - ex) < 2 ? eye[1] : eye[0]);
  warts(b, [[32, 18], [25, 22], [38, 22], [32, 42], [25, 47], [38, 47], [32, 52], [14, 50], [49, 50], [8, 56], [55, 56], [16, 24], [47, 24]]);
  // a ridge down the spine
  for (let y = 38; y < 60; y += 4) b.pset(32, y, body[3]);
  dissolve(b, { cx: 32, y0: 48, y1: 64, reach: 26, soft: 8 });
  seam(b, { cx: 32, y: 28, rx: 23, bow: 4, gap: 2, teeth: false });
  return P.selout(b, body[2], O);
}

module.exports = { brackmaw: front(), brackmawBack: back() };
