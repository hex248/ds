// heathadder (#48, adderling's evolution), 96x96, face on and from a little above: a long dark adder,
// the peat of adderling's zigzag spread over all of it, reared up out of its own loops with its
// neck in a tall s and its broad head level with yours. the zigzag is black now, and only its edges
// keep adderling's straw, so it shows like writing scratched into the dark; and it reads the same
// both ways, the strokes from its tail to its middle mirrored from its middle to its neck. the v on
// its crown in straw, and its eyes red. from behind and above, the loops and the word along them.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { render } = require("./ringcap.cjs");
const { straw, peat, WORD, basking, project, drawHead, paintSnake } = require("./adderling.cjs");
const S = 96;
const O = R.outline[0];

const dusk = P.hueRamp(5, { hue: 168, shift: 24, sat: 0.15, satDrop: 0.2, light: [0.07, 0.34] }).map(snap);
const red = P.hueRamp(2, { hue: 2, shift: 10, sat: 0.78, satDrop: 0.1, light: [0.36, 0.58] }).map(snap);

// the palindrome: the first half of adderling's word, then the same strokes back again
const HALF = WORD.slice(0, 9);
const PALINDROME = [...HALF, ...HALF.slice(0, -1).reverse()];

/** its body: the zigzag black, edged with straw, on the dusk of its scales */
const paint = (B, zig) => paintSnake({ B, zig, scale: dusk, dark: [O, O, peat[0], peat[1]], edge: [straw[0], straw[1], straw[2]] });
const head = (b, x, y, s, back = false) => drawHead(b, x, y, { s, scale: dusk, dark: [O, peat[0]], mark: straw[2], eye: [red[0], red[1]], hooded: true, back });

function front() {
  const ground = [[94, -6, 1], [88, -12, 2.6], [76, -14, 4.2], [66, -9, 5.4], [64, 1, 6], [70, 9, 6.2], [60, 15, 6.4], [44, 15, 6.4], [28, 12, 6.2], [17, 4, 6], [22, -5, 5.8], [34, -7, 5.6]];
  const neck = [[42, 10, -3, 5.8], [47, 23, 1, 5.5], [43, 35, 4, 5.2], [41, 44, 6, 5]];
  const { B, end, zig } = basking({ gy: 88, ground, neck, word: PALINDROME, fit: true, w: 0.34 });
  const view = { tilt: 0.5, pivot: [48, 88] };
  const b = render(S, S, { scene: B.sdf, ...view, paint: paint(B, zig) });
  const [hx, hy] = project(end, view.tilt, view.pivot);
  head(b, hx, hy - 4, 1.85);
  return P.selout(b, dusk[2], O);
}

function back() {
  const ground = [[60, -4, 1], [58, 4, 2.8], [48, 8, 4.4], [36, 6, 5.4], [26, 0, 6], [16, 6, 6.2], [14, 15, 6.2], [26, 20, 6], [38, 17, 5.8]];
  const neck = [[40, 10, 19, 5.4], [36, 21, 21, 5], [34, 29, 20, 4.8]];
  const { B, end, zig } = basking({ gy: 64, ground, neck, flip: -1, word: PALINDROME, fit: true, from: 1, w: 0.34 });
  const view = { tilt: 0.9, pivot: [32, 64] };
  const b = render(64, 64, { scene: B.sdf, ...view, paint: paint(B, zig) });
  const [hx, hy] = project(end, view.tilt, view.pivot);
  head(b, hx, hy - 3, 1.65, true);
  return P.selout(b, dusk[2], O);
}

module.exports = { heathadder: front(), heathadderBack: back() };
