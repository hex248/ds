// moldermole (#2, mossling's evolution), 96x96, head-on: half upright now, sitting up like a small
// bear, its moss grown into a shaggy cloak that hangs from its crown over its shoulders and down its
// back. the same grey-violet fur, pink star-nose and no eyes; more toadstools; the spade hands at its
// sides with their claws, longer than mossling's, hanging to the ground.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const fur = P.hueRamp(4, { hue: 255, shift: 20, sat: 0.12, satDrop: 0.2, light: [0.1, 0.46] }).map(snap);
const moss = [R.marsh[1], R.marsh[2], R.marsh[3]];
const pink = P.hueRamp(3, { hue: 355, shift: 15, sat: 0.32, satDrop: 0.2, light: [0.36, 0.7] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** the cloak of moss: from the crown, over the shoulders, down to a ragged hem of hanging strands */
function cloak(b, { cx, crown, width, hem, front }) {
  for (let y = crown; y < hem + 8; y++)
    for (let x = cx - width; x <= cx + width; x++) {
      const dx = x - cx;
      // the cloak's outline: round over the head, sloping over the shoulders, then hanging, a little
      // narrower towards the hem, its edges ragged
      const top = crown + Math.max(0, (Math.abs(dx) - 5) * 0.7) - Math.cos(dx / 9) * 2 + (P.noise(x * 0.4, 1, 51) - 0.5) * 3;
      const fall = (y - crown) / (hem - crown);
      const side = width * (fall < 0.35 ? 0.45 + fall * 1.6 : 1 - (fall - 0.35) * 0.18) + (P.noise(y * 0.35, 2, 52) - 0.5) * 6;
      // strands: the hem hangs much lower in some columns than others, longest at the sides
      const strand = hem - 10 + Math.floor(P.noise(x * 0.6, 5, 53) ** 1.5 * 20) + (Math.abs(dx) > width * 0.6 ? 4 : 0);
      if (y < top || Math.abs(dx) > side || y > strand) continue;
      // from the front the face and belly show through the opening
      if (front && y > crown + 15 && Math.abs(dx) < front(y)) continue;
      const lump = P.noise(x * 0.32, y * 0.32, 54);
      const v = 0.62 - dx / (width * 2.2) - (y - crown) / 70 + (lump - 0.5) * 0.55 - (y > strand - 3 ? 0.25 : 0);
      b.pset(x, y, moss[P.band(clamp(v), 3, x, y, 0.3)]);
    }
}

/** a toadstool on the moss: a pale stalk and a glowing cap */
function toadstool(b, x, y, big = false) {
  for (let k = 0; k < (big ? 4 : 3); k++) b.pset(x, y + k, R.bone[3]);
  const w = big ? 3 : 2;
  for (let dx = -w; dx <= w; dx++) b.pset(x + dx, y - 1, R.lantern[2]);
  for (let dx = -w + 1; dx <= w - 1; dx++) b.pset(x + dx, y - 2, R.lantern[3]);
}

function front() {
  const b = new P.Buf(S, S);
  // the cloak behind: down its back and out past its sides
  cloak(b, { cx: 48, crown: 18, width: 31, hem: 80 });
  // the body, sitting up: haunches, a pear of a body, the head, the arms held up at the chest
  P.solid(
    b,
    [
      P.ell(48, 64, 21, 20),
      P.ell(48, 46, 16, 15),
      P.ell(48, 32, 14, 11),
      P.ell(33, 80, 10, 6),
      P.ell(63, 80, 10, 6),
      P.cap(34, 46, 24, 64, 6, 5),
      P.cap(62, 46, 72, 64, 6, 5),
    ],
    fur,
    { k: 1.5 },
  );
  // the hood of the cloak over its crown and shoulders, in front of the body
  cloak(b, { cx: 48, crown: 18, width: 28, hem: 52, front: (y) => (y < 42 ? 11 : 16) });
  // toadstools in the moss, one bigger than the rest
  toadstool(b, 40, 21, true);
  toadstool(b, 58, 20);
  toadstool(b, 24, 36);
  toadstool(b, 73, 40);
  for (const [x, y] of [[50, 19], [51, 18], [30, 30], [66, 28], [21, 50], [76, 55]]) b.pset(x, y, R.marsh[3]);
  // the snout, pointing at the viewer, and the faint creases where eyes should be
  for (let y = 31; y <= 41; y++)
    for (let x = 42; x <= 54; x++) {
      const d = Math.hypot((x - 48) / 5.5, (y - 36) / 4.5);
      if (d <= 1) b.pset(x, y, d < 0.45 && y < 36 ? pink[2] : d < 0.8 ? pink[1] : pink[0]);
    }
  b.pset(46, 37, pink[0]);
  b.pset(50, 37, pink[0]);
  for (let x = 44; x <= 52; x++) b.pset(x, 42, fur[0]);
  for (const ex of [40, 56]) for (let x = ex - 2; x <= ex + 2; x++) b.pset(x, 29, fur[1]);
  // the spade hands at its sides, out from under the cloak, the claws hanging to the ground: longer
  // than mossling's, and curving inwards
  for (const s of [-1, 1]) {
    const hx = 48 + s * 26;
    const hy = 68;
    for (let y = hy - 4; y <= hy + 4; y++)
      for (let x = hx - 7; x <= hx + 7; x++) {
        const d = Math.hypot((x - hx) / 7, (y - hy) / 4);
        if (d <= 1) b.pset(x, y, y < hy - 1 ? pink[2] : d > 0.8 ? pink[0] : pink[1]);
      }
    for (let c = 0; c < 4; c++) {
      const sx = hx - 5 + c * 3.3;
      for (let k = 0; k < 14; k++) {
        const x = Math.round(sx - s * (k / 14) ** 2 * 4);
        b.pset(x, hy + 3 + k, k < 11 ? R.bone[3] : R.bone[1]);
      }
    }
  }
  // its feet, splayed under it
  for (const s of [-1, 1])
    for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) b.pset(48 + s * (22 + c * 3) + s * Math.floor(k / 2), 85 + k, R.bone[2]);
  return P.selout(b, fur[1], O);
}

module.exports = { moldermole: front(), cloak, toadstool, fur, moss, pink };
