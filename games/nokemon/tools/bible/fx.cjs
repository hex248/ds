// the pieces moves are staged with (source/move_fx.cpp): small cells for each type, thrown, raised and
// scattered by the game, and a few larger ones for what lands on the target.
const { P, RAMPS: R, out } = require("./palette.cjs");

const cell = (size, draw) => {
  const b = new P.Buf(size, size);
  draw(b);
  return b;
};
/** fills a cell pixel by pixel: `at` gives a colour for a point from the cell's middle, or nothing */
const field = (size, at) => cell(size, (b) => {
  const m = size / 2 - 0.5;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const c = at(x - m, y - m, x, y);
    if (c) b.pset(x, y, c);
  }
});
/** a colour from hot to cold for a depth from 1 (the heart) to 0 (the rim) */
const step = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor((1 - v) * ramp.length)))];

// --- fire: a flame flickering through three shapes, a small one, an ember, then smoke ------------------

const HEAT = [R.bone[4], R.lantern[4], R.lantern[3], R.lantern[2], R.lantern[1], R.shoe[1], R.shoe[0]];
const flame = (h, w, lean, seed) => field(16, (dx, dy) => {
  // a teardrop: round at the foot, drawn up to a tip that leans, its sides licking
  const up = (h / 2 + 3 - (dy + 1)) / h;
  if (up < 0 || up > 1) return;
  const wide = w * Math.sqrt(up < 0.3 ? 1 - ((0.3 - up) / 0.3) ** 2 : 1) * (up < 0.3 ? 1 : (1 - (up - 0.3) / 0.7) ** 0.8);
  const x = dx - lean * up * up * 3 - Math.sin(up * 7 + seed) * up * 1.1;
  const r = Math.abs(x) / Math.max(wide, 0.6);
  if (r > 1) return;
  return step(HEAT, Math.max(0, (1 - r) * 0.75 + (1 - up) * 0.4 - (up < 0.1 ? 0.35 : 0)));
});
const puff = (r, holes, ramp, seed) => field(16, (dx, dy, x, y) => {
  const d = Math.hypot(dx, dy * 1.1) / r + (P.noise(x * 0.5, y * 0.5, seed) - 0.5) * 0.5;
  if (d > 1 || P.noise(x * 0.7, y * 0.7, seed + 4) < holes) return;
  return ramp[d > 0.7 ? 0 : dx + dy < -r * 0.3 ? 2 : 1];
});
const SMOKE = [R.slate[1], R.slate[2], R.slate[3]];
const fire = [
  flame(13, 4.6, 0.4, 0), flame(14, 4.2, -0.5, 2), flame(12, 4.8, 0.1, 4),
  flame(8, 3, 0.4, 1), flame(8, 2.8, -0.4, 3),
  field(16, (dx, dy) => { const d = Math.hypot(dx, dy); return d < 0.8 ? R.lantern[4] : d < 1.7 ? R.lantern[2] : d < 2.3 ? R.shoe[1] : null; }),
  puff(5, 0.1, SMOKE, 3), puff(6, 0.42, SMOKE, 7),
];

// --- water: bubbles, a pop, drops, and a splash that crowns and falls -----------------------------------

const bubble = (r) => field(16, (dx, dy) => {
  const d = Math.hypot(dx, dy);
  if (d > r) return;
  if (d > r - 1) return dx + dy > r * 0.3 ? R.water[1] : R.water[2];
  if (d > r - 2) return dx + dy > r * 0.5 ? R.water[3] : dx + dy < -r * 0.5 ? R.fog[2] : R.water[5];
  if (Math.hypot(dx + r * 0.38, dy + r * 0.42) < r * 0.24) return R.bone[4];
  // glassy: half see-through
  return (Math.round(dx) + Math.round(dy)) % 2 ? R.water[4] : null;
});
const pop = field(16, (dx, dy) => {
  const d = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / Math.PI) * 4;
  return Math.abs(a - Math.round(a)) < 0.16 && d > 3.4 && d < 6.4 ? (d > 5 ? R.water[3] : R.fog[2]) : null;
});
const drop = (r, tail) => field(16, (dx, dy) => {
  const up = -dy / tail;
  const wide = up > 0 ? r * (1 - up) : Math.sqrt(Math.max(0, r * r - dy * dy));
  if (Math.abs(dx) > wide || up > 1) return;
  return dx < -wide * 0.2 && dy < r * 0.5 ? R.fog[2] : dx > wide * 0.45 ? R.water[2] : R.water[3];
});
const splash = (t) => field(16, (dx, dy, x, y) => {
  // a crown: a sheet of water thrown up in a ring, its lip breaking into three curling points as it falls
  const foot = 7 - dy;
  const rim = 3.2 + t * 4.3;
  const height = [6.5, 9, 4][Math.round(t * 2)];
  const u = dx / rim;
  if (Math.abs(u) > 1.12 || foot < 0) return;
  if (foot < 1) return Math.abs(u) < 1 ? R.water[1] : null;
  const flare = 0.78 + (foot / height) * 0.34;
  if (Math.abs(u) > flare) return P.hash(x, y, 9) < 0.1 && foot > 3 ? R.fog[2] : null;
  const point = Math.abs(Math.cos(u * Math.PI * 1.5 + 0.2));
  const lip = height * (0.45 + point * 0.55) - Math.abs(u) * 0.8;
  if (foot > lip) return;
  // hollow in the middle, where you see the far side of it
  if (foot > lip - 1.4) return R.bone[4];
  if (foot > lip * 0.45 && Math.abs(u) < 0.45) return R.water[2];
  return u < -0.35 ? R.fog[2] : u > 0.55 ? R.water[2] : (x + y) % 3 ? R.water[4] : R.water[5];
});
const water = [bubble(6.6), bubble(4.6), bubble(3), pop, drop(3, 7), drop(1.8, 4.5), splash(0), splash(0.5), splash(1)];

// --- ghost: a pale face trailing off to nothing, an orb, and what's left of them -------------------------

const hy0 = (t) => [0, -0.5, 0.4][t];
const PALE = [R.fog[2], R.fog[1], R.fog[0], R.slate[3], R.slate[2]];
// faces the way it goes, to the right: a gaunt head, all sockets and jaw, on a long thinning trail
const wisp = (t) => field(16, (dx, dy, x, y) => {
  const hx = dx - 3.6, hy = dy + (hy0(t));
  // the skull narrows to its jaw
  const wide = hy < 0 ? 3.7 : 3.7 - hy * 0.45;
  const head = Math.hypot(hx / wide, hy / 5.2);
  if (Math.hypot((hx - 1.9) / 1.25, (hy + 0.9) / 1.9) < 1 || Math.hypot((hx + 1.1) / 1.15, (hy + 0.9) / 1.8) < 1) return R.night[0];
  if (Math.hypot((hx - 0.6) / 1.1, (hy - 3.1) / (t === 1 ? 1.9 : 1.2)) < 1) return R.night[0];
  if (head < 1) return step(PALE, 1 - head * 0.6 - (hx < -1.5 ? 0.15 : 0));
  // the trail: strands streaming out behind, waving
  if (hx > -1) return;
  const back = (-hx - 1) / 10.5;
  const off = Math.abs(hy + 0.6 - Math.sin(back * 5 + t * 2.1) * back * 3.4);
  const thick = 3.6 * (1 - back) + 0.4;
  if (back > 1 || off > thick || P.noise(x * 0.35 + t * 3, y * 1.1, 8) < back * 0.42) return;
  return step(PALE, Math.max(0, 0.72 - back * 0.6 - (off / thick) * 0.25));
});
const orb = field(16, (dx, dy) => {
  const d = Math.hypot(dx, dy);
  return d < 1.3 ? R.bone[4] : d < 2.4 ? R.fog[2] : d < 3.4 ? R.fog[0] : d < 4.3 && (Math.round(dx) + Math.round(dy)) % 2 ? R.slate[3] : null;
});
const MIST = [R.slate[2], R.slate[3], R.fog[1]];
const ghost = [wisp(0), wisp(1), wisp(2), orb, puff(5.4, 0.2, MIST, 11), puff(6.5, 0.48, MIST, 13)];

// --- the larger ones: the claw 32x32, the eyes and the hand 64x64 --------------------------------------------------------------------------

// three burning gashes, torn from the top right to the bottom left: opening, open, closing
const claw = [0.45, 1, 1].map((reach, i) => field(32, (dx, dy, x, y) => {
  const u = (dx + dy * -1) / Math.SQRT2, v = (dx + dy) / Math.SQRT2; // u along the tear, v across it
  const along = (14.5 - u) / 29;
  if (along < 0 || along > reach) return;
  for (const [k, len] of [[-8, 0.84], [0, 1], [8, 0.84]]) {
    const a = (along - (1 - len) / 2) / len;
    if (a < 0 || a > 1) continue;
    const off = Math.abs(v - k + Math.sin(a * Math.PI) * 2.2);
    const wide = Math.sin(a * Math.PI) ** 0.7 * (i === 2 ? 1.1 : 2.5) + 0.2;
    if (off < wide && !(i === 2 && P.noise(x * 0.4, y * 0.4, 2) < 0.4)) return step(HEAT, 1 - (off / wide) * 0.95 - (i === 2 ? 0.25 : 0));
  }
}));
// two eyes opening in the dark: shut, half open, wide, and looking down
const LOOM = 1.8;
const eyes = [0.12, 0.55, 1, 1].map((open, i) => field(64, (fx, fy) => {
  const dx = fx / LOOM, dy = fy / LOOM;
  for (const side of [-1, 1]) {
    const x = (dx - side * 7.5) / 6, y = (dy - Math.abs(x) * -0.8) / (4.6 * open);
    const lid = 1 - x * x;
    if (lid <= 0) continue;
    if (Math.abs(y) > lid) {
      if (Math.abs(y) < lid + 0.34 / open) return R.night[0];
      continue;
    }
    const pupil = Math.hypot(dx - side * 7.5, (dy - (i === 3 ? 1.6 : 0)) * 0.55);
    if (pupil < 1) return R.night[0];
    if (pupil < 2.1) return Math.hypot(dx - side * 7.5 + 0.8, dy + 1.2) < 0.5 ? R.bone[4] : R.slate[1];
    if (pupil < 2.6) return R.slate[3];
    // bloodshot towards the corners
    const vein = Math.abs(x) > 0.5 && Math.abs(dy - Math.sin(dx * 1.7) * 0.7) < 0.3;
    return Math.abs(y) > lid - 0.3 ? R.fog[0] : vein ? R.slate[4] : R.bone[4];
  }
  return null;
}));
// a long pale hand coming down from above: open, closing, shut. fingers hang to the bottom of the cell
const hand = [0, 0.55, 1].map((shut) => field(64, (fx, fy, x, y) => {
  const dx = fx / LOOM, dy = fy / LOOM;
  const shade = (v) => step(PALE, v);
  // the wrist fades away upwards
  if (dy < -6) {
    if (Math.abs(dx) > 3.6 || P.noise(x * 0.3, y * 0.3, 5) < (-6 - dy) / 11) return;
    return shade(0.55 - (dx / 3.6) * 0.3);
  }
  const palm = Math.hypot(dx / 7.2, (dy + 2.5) / 5.4);
  let best = palm < 1 ? 0.95 - palm * 0.35 - dx * 0.03 : -1;
  if (palm < 1 && palm > 0.86) best = 0.2;
  // four fingers and a thumb, each bending in as it closes
  for (const [k, len] of [[-6, 12], [-2.2, 15], [2, 15], [5.8, 12.5], [9, 8]]) {
    const t = (dy - (k > 8 ? -4 : 0)) / (len * (1 - shut * 0.4));
    if (t < 0 || t > 1) continue;
    const spread = k * (1 + t * (k > 8 ? 0.35 : 0.5) * (1 - shut)) - k * shut * t * t * 0.8;
    const off = dx - spread;
    const wide = 1.75 - t * 0.75 + (Math.abs(t - 0.45) < 0.07 ? 0.35 : 0);
    if (Math.abs(off) > wide) continue;
    // long nails
    best = t > 0.88 ? 0.05 : Math.abs(off) > wide - 0.55 ? 0.12 : 0.85 - (off / wide) * 0.25 - t * 0.15 - shut * 0.1;
  }
  return best < 0 ? null : shade(best);
}));

const SHEETS = { fire, water, ghost, claw, eyes, hand };
module.exports = { SHEETS };

if (require.main === module) {
  const items = Object.entries(SHEETS).map(([name, cells]) => {
    const size = cells[0].w, b = new P.Buf(cells.length * (size + 2), size + 2);
    b.rect(0, 0, b.w, b.h, R.marsh[1]);
    cells.forEach((c, i) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (c.get(x, y) >>> 24) b.pset(1 + i * (size + 2) + x, 1 + y, c.get(x, y)); });
    return { buf: b, label: name.toUpperCase(), scale: size === 16 ? 6 : size === 32 ? 4 : 3 };
  });
  P.save(P.sheet(items, { cols: 1, gap: 10 }), out("fx.png"));
}
