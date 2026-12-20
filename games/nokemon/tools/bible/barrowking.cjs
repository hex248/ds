// barrowking (#3, moldermole's evolution), 96x96, head-on: a huge mole down on all fours again under
// the weight of a grassy burial mound on its back, ringed by small standing stones like a crown. a
// stone doorway in the mound's face, dark inside. the same grey-violet fur and pink star-nose, no eyes;
// the spade hands planted wide in front, claws dug into the ground.
const { P, RAMPS: R } = require("./palette.cjs");
const { fur, pink } = require("./moldermole.cjs");
const S = 96;
const O = R.outline[0];
const grass = [R.marsh[1], R.marsh[2], R.marsh[3]];
const stone = [R.stone[1], R.stone[2], R.stone[3]];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** the mound: a grassy dome, lit from the top left, its turf ragged where it meets the fur */
function mound(b, { cx, top, base, rx, seed = 0 }) {
  for (let y = top; y <= base + 4; y++)
    for (let x = cx - rx - 3; x <= cx + rx + 3; x++) {
      const dx = (x - cx) / rx;
      if (Math.abs(dx) > 1) continue;
      const edge = top + (base - top) * (1 - Math.sqrt(1 - dx * dx)) + (P.noise(x * 0.5, 1, 61 + seed) - 0.5) * 3;
      const hem = base + (P.noise(x * 0.6, 2, 62 + seed) - 0.5) * 6;
      if (y < edge || y > hem) continue;
      const v = 0.75 - dx * 0.35 - (y - top) / (base - top + 10) + (P.noise(x * 0.3, y * 0.3, 63 + seed) - 0.5) * 0.5;
      b.pset(x, y, grass[P.band(clamp(v), 3, x, y, 0.3)]);
    }
}

/** a standing stone: a short slab, lit on its left, its top a little rounded */
function standing(b, x, y, w, h) {
  for (let yy = y - h; yy <= y; yy++)
    for (let xx = x - w; xx <= x + w; xx++) {
      if (yy === y - h && Math.abs(xx - x) === w) continue;
      b.pset(xx, yy, xx < x ? stone[2] : xx === x + w ? stone[0] : stone[1]);
    }
}

/** the ring of stones round the mound's crown, back ones first so the front ones stand over them */
function crown(b, { cx, cy, rx, ry, count, phase = 0, big = 3 }) {
  const stones = [];
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * Math.PI * 2;
    stones.push({ x: Math.round(cx + Math.cos(a) * rx), y: Math.round(cy + Math.sin(a) * ry), near: (Math.sin(a) + 1) / 2 });
  }
  stones.sort((p, q) => p.y - q.y);
  for (const s of stones) standing(b, s.x, s.y, s.near > 0.5 ? 2 : 1, Math.round(4 + s.near * big));
}

function front() {
  const b = new P.Buf(S, S);
  // low and wide, so the mound and its crown fit the screen above the foe's pad: the body, the head
  // down in front, the forelegs braced out to the sides
  P.solid(
    b,
    [P.ell(48, 72, 40, 15), P.ell(48, 78, 15, 10), P.cap(20, 72, 12, 86, 8, 7), P.cap(76, 72, 84, 86, 8, 7)],
    fur,
    { k: 1.5 },
  );
  mound(b, { cx: 48, top: 36, base: 70, rx: 42 });
  // the doorway in its face: two jambs and a lintel round the dark
  for (let y = 50; y <= 68; y++)
    for (let x = 41; x <= 55; x++) {
      const inside = Math.abs(x - 48) <= 4 && y >= 54;
      const frame = Math.abs(x - 48) <= 6 && y >= 50;
      if (inside) b.pset(x, y, O);
      else if (frame) b.pset(x, y, y < 54 ? (x < 48 ? stone[2] : stone[1]) : x < 48 ? stone[1] : stone[0]);
    }
  crown(b, { cx: 48, cy: 42, rx: 32, ry: 5, count: 11, phase: 0.2 });
  // the snout under the doorway, pointing at the viewer
  for (let y = 73; y <= 83; y++)
    for (let x = 41; x <= 55; x++) {
      const d = Math.hypot((x - 48) / 6.5, (y - 78) / 5);
      if (d <= 1) b.pset(x, y, d < 0.45 && y < 78 ? pink[2] : d < 0.8 ? pink[1] : pink[0]);
    }
  b.pset(46, 79, pink[0]);
  b.pset(50, 79, pink[0]);
  for (let x = 44; x <= 52; x++) b.pset(x, 85, fur[0]);
  // the spade hands planted wide, claws dug in, far too long
  for (const s of [-1, 1]) {
    const hx = 48 + s * 32;
    const hy = 87;
    for (let y = hy - 4; y <= hy + 4; y++)
      for (let x = hx - 9; x <= hx + 9; x++) {
        const d = Math.hypot((x - hx) / 9, (y - hy) / 4);
        if (d <= 1) b.pset(x, y, y < hy - 1 ? pink[2] : d > 0.8 ? pink[0] : pink[1]);
      }
    for (let c = 0; c < 5; c++) {
      const sx = hx - 7 + c * 3.5;
      for (let k = 0; k < 6; k++) b.pset(Math.round(sx + s * (k / 6) * 2), hy + 3 + k, k < 4 ? R.bone[3] : R.bone[1]);
    }
  }
  return P.selout(b, fur[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind: the mound covers it, its haunches and hind feet below, a stub of a tail
  P.solid(b, [P.ell(32, 48, 28, 13), P.cap(10, 50, 6, 60, 6, 5), P.cap(54, 50, 58, 60, 6, 5)], fur, { k: 1.3 });
  mound(b, { cx: 32, top: 10, base: 52, rx: 30, seed: 5 });
  crown(b, { cx: 32, cy: 15, rx: 24, ry: 5, count: 11, phase: 0.5, big: 2 });
  for (const [x0, dir] of [
    [6, -1],
    [58, 1],
  ])
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 5; k++) b.pset(x0 + dir * (i * 2 - 3 + Math.floor(k / 3)), 58 + k, k === 4 ? R.bone[1] : R.bone[3]);
  return P.selout(b, fur[1], O);
}

module.exports = { barrowking: front(), barrowkingBack: back() };
