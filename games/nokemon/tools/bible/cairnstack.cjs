// cairnstack (#34, cairnlet's evolution), 96x96, head-on: a tall teetering cairn of five stones, each
// shoved a different way so the whole stack sways, its arms two chains of stones held out wide for
// balance, flat stones for hands. the same gritstone and map lichen as cairnlet, the same pale eyes
// in the gap under the capstone, glancing aside, and more down the stack. its stones are never in the
// same order twice: one has come up the wrong way round, its lichen on the underside, and the one
// above it has slid out over the edge. from behind: the stack and its arms, two eyes in the back gap.
const { P, RAMPS: R } = require("./palette.cjs");
const { grit, stone, gap, eye, pebble } = require("./cairnlet.cjs");
const S = 96;
const O = R.outline[0];

/** an arm: a chain of stones from the hand in to the shoulder, each laid along the arm, smaller out towards the hand */
function arm(b, pts, seed) {
  for (let i = pts.length - 1; i >= 0; i--) {
    const [x, y, r] = pts[i];
    const [nx, ny] = pts[Math.max(0, i - 1)];
    const [fx, fy] = pts[Math.min(pts.length - 1, i + 1)];
    let rot = Math.atan2(fy - ny, fx - nx);
    if (Math.cos(rot) < 0) rot += Math.PI;
    stone(b, { x, y, rx: r * 1.3, ry: r * (i === pts.length - 1 ? 0.8 : 0.9), rot, p: 2.5, seed: seed + i, lichen: 0.5, cracks: 0 });
  }
}

function front() {
  const b = new P.Buf(S, S);
  pebble(b, 38, 88, 5, 4);
  pebble(b, 59, 88, 5, 5);
  // the hips: a broad flat slab
  stone(b, { x: 48, y: 81, rx: 17, ry: 6.5, rot: 0.04, p: 3, seed: 51, lichen: 0.5, cracks: 1 });
  gap(b, 46, 75, 10, 2.8);
  // the waist, turned over: its lichen underneath
  stone(b, { x: 44, y: 71.5, rx: 11.5, ry: 4.5, rot: -0.12, p: 2.8, seed: 52, lichen: 0.35, cracks: 0, flip: true });
  gap(b, 49, 66, 11, 2.8);
  // the arms, out from behind the chest: one up, one out and down
  arm(b, [[34, 57, 6.2], [25, 49, 5.6], [19, 39, 5.2]], 61);
  arm(b, [[63, 60, 6.2], [72, 65, 5.6], [79, 73, 5.2]], 71);
  // the chest: the biggest, chunkiest stone
  stone(b, { x: 50, y: 58, rx: 15, ry: 8, rot: 0.1, p: 2.4, seed: 53, lichen: 0.7, cracks: 1 });
  gap(b, 51, 50, 6, 2.2);
  // slid out over the edge
  stone(b, { x: 57, y: 47, rx: 8.5, ry: 4, rot: -0.2, p: 2.6, seed: 54, lichen: 0.6, cracks: 0 });
  gap(b, 50, 42.5, 9, 3.6);
  stone(b, { x: 47, y: 37, rx: 9, ry: 5.5, rot: 0.2, p: 2.3, seed: 55, lichen: 1, cracks: 0 });
  eye(b, 43, 43, 1);
  eye(b, 50, 43, 1);
  eye(b, 50, 66, 1, true);
  return P.selout(b, grit[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the stack's lichened tops, the arms held out to either side
  pebble(b, 18, 61, 4.5, 6);
  pebble(b, 46, 61, 4.5, 7);
  stone(b, { x: 32, y: 54, rx: 20, ry: 8, rot: 0.03, p: 3, seed: 81, lichen: 0.6 });
  gap(b, 30, 46, 11, 3.5);
  arm(b, [[18, 36, 5.2], [11, 29, 4.8], [7, 20, 4.4]], 91);
  arm(b, [[46, 38, 5.2], [53, 43, 4.8], [58, 51, 4.4]], 95);
  stone(b, { x: 32, y: 39, rx: 16, ry: 7, rot: -0.06, p: 2.8, seed: 83, lichen: 0.8, cracks: 0 });
  gap(b, 33, 32, 9, 3.5);
  stone(b, { x: 28, y: 27, rx: 11, ry: 6, rot: 0.12, p: 2.4, seed: 84, lichen: 0.9, cracks: 0 });
  gap(b, 31, 20, 8, 3.5);
  stone(b, { x: 32, y: 14, rx: 9, ry: 6.5, rot: -0.1, p: 2.2, seed: 85, lichen: 1, cracks: 0 });
  eye(b, 28, 20, 0);
  eye(b, 33, 20, 0);
  return P.selout(b, grit[1], O);
}

module.exports = { cairnstack: front(), cairnstackBack: back(), arm };
