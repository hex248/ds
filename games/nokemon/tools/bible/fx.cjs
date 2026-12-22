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

// --- normal: a blow's star, the front of a sound, a snore, dust, a glint ----------------------------------

const star = (r, points, turn) => field(16, (dx, dy) => {
  const d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + turn;
  const reach = r * (0.42 + 0.58 * Math.abs(Math.cos((a * points) / 2)) ** 3);
  if (d > reach) return;
  return d < reach * 0.55 ? R.bone[4] : d < reach * 0.8 ? R.lantern[4] : R.lantern[2];
});
const letter = (rows, colours) => cell(16, (b) => rows.forEach((r, y) => [...r].forEach((c, x) => c !== "." && b.pset(x + ((16 - r.length) >> 1), y + ((16 - rows.length) >> 1), colours[c]))));
const snore = letter(["#######", "#11112#", "####12#", ".#12##.", "#12####", "#11111#", "#######"], { "#": R.night[1], 1: R.bone[4], 2: R.fog[0] });
const DUST = [R.earth[2], R.earth[4], R.bone[3]];
const normal = [star(7.4, 6, 0.3), star(4.8, 5, 0), snore, puff(5.2, 0.12, DUST, 21), puff(6.4, 0.45, DUST, 23), star(6, 4, 0)];

// the front of a sound, 32x32, widening as it goes: three arcs, faint ones behind
const cry = [8, 11.5, 15].map((h) => field(32, (dx, dy) => {
  const d = Math.hypot(dx + 12, dy), edge = Math.abs(dy) / h;
  if (edge > 1) return;
  for (const [r, thick, light, dark] of [[20, 1.7, R.bone[4], R.fog[1]], [14.5, 1.2, R.fog[2], R.fog[0]], [9.5, 0.8, R.fog[0], R.slate[3]]]) {
    const off = Math.abs(d - r), wide = thick * (1 - edge * 0.6);
    if (edge < r / 20 && off < wide) return d < r ? dark : light;
  }
  return null;
}));

// --- grass: a leaf turning over, a spore, petals, sap, and a toadstool -----------------------------------

const leaf = (turn, wide, ramp) => field(16, (dx, dy) => {
  const c = Math.cos(turn), n = Math.sin(turn);
  const u = (dx * c + dy * n) / 6.4, v = -dx * n + dy * c;
  if (Math.abs(u) > 1) return;
  const half = wide * (1 - u * u) * (1 - u * 0.25);
  if (Math.abs(v) > half) return;
  if (Math.abs(v) < 0.5 && wide > 2) return ramp[3];
  return Math.abs(v) > half - 0.8 ? ramp[0] : v < 0 ? ramp[2] : ramp[1];
});
const LEAF = [R.marsh[1], R.marsh[2], R.marsh[3], R.marsh[4]];
const PETAL = [R.slate[3], R.fog[1], R.bone[4], R.fog[0]];
const mote = (r, a, b, c) => field(16, (dx, dy) => { const d = Math.hypot(dx, dy); return d > r ? null : d > r - 1 ? c : dx + dy < -r * 0.3 ? a : b; });
const toadstool = letter(["..####..", ".#1121#.", "#112111#", "#211121#", "########", "..#44#..", "..#44#..", "..####.."], { "#": R.night[1], 1: R.shoe[1], 2: R.bone[4], 4: R.bone[3] });
const grass = [leaf(0.5, 3, LEAF), leaf(1.9, 1.6, LEAF), leaf(-0.7, 3, LEAF), mote(2.2, R.bone[4], R.reed[4], R.reed[2]), leaf(0.3, 4, PETAL), leaf(1.6, 2.2, PETAL), mote(3.4, R.bone[4], R.marsh[4], R.marsh[2]), toadstool];

// roots bursting out of the ground, from the foot of the cell: breaking through, reaching, at full stretch
const roots = [0.32, 0.72, 1].map((grown) => field(32, (dx, dy, x, y) => {
  const foot = 15 - dy;
  for (const [x0, bend, tall, seed] of [[-9, 5, 23, 0], [-2, -6, 30, 2], [6, 5, 26, 4], [11, -4, 18, 1]]) {
    const h = tall * grown, t = foot / h;
    if (t < 0 || t > 1) continue;
    const mid = x0 + Math.sin(t * 2.6 + seed) * bend * t;
    const wide = 2.3 * (1 - t) + 0.5;
    const off = dx - mid;
    // thorns, turn about
    const thorn = foot % 6 === 2 && Math.abs(off) < wide + 2 && (Math.floor(foot / 6) % 2 ? off > 0 : off < 0) && t < 0.85;
    if (Math.abs(off) <= wide) return off < -wide * 0.3 ? R.wood[3] : off > wide * 0.4 ? R.wood[0] : R.wood[2];
    if (thorn) return R.bone[2];
  }
  return foot < 2 && P.hash(x, y, 2) < 0.5 * grown ? R.earth[1] : null;
}));

// --- ground and rock: clods, mud, stones turning over, dust, an ammonite ----------------------------------

const lump = (r, ramp, seed) => field(16, (dx, dy, x, y) => {
  const a = Math.atan2(dy, dx);
  // chipped flat here and there rather than lobed
  const edge = r * (0.93 + 0.07 * Math.sin(a * 2 + seed) - 0.12 * Math.max(0, Math.sin(a * 5 + seed * 2)));
  const d = Math.hypot(dx, dy);
  if (d > edge) return;
  if (d > edge - 1) return ramp[0];
  const v = (-dx * 0.6 - dy) / r + (P.hash(x, y, seed) - 0.5) * 0.4;
  return v > 0.35 ? ramp[3] : v > -0.25 ? ramp[2] : ramp[1];
});
const SOIL = [R.earth[0], R.earth[1], R.earth[2], R.earth[3]];
const STONE = [R.stone[0], R.stone[1], R.stone[3], R.stone[4]];
const MUD = [R.earth[0], R.earth[1], R.earth[1], R.earth[4]];
const splat = field(16, (dx, dy) => {
  const a = Math.atan2(dy * 1.6, dx), d = Math.hypot(dx, dy * 1.6);
  const edge = 4.4 + 2.6 * Math.max(0, Math.cos(a * 5 + 0.6)) ** 2;
  return d > edge ? null : d > edge - 1 ? R.earth[0] : dy < -1 && d < 3 ? R.earth[4] : R.earth[1];
});
const ammonite = field(16, (dx, dy) => {
  const d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  if (d > 7.4) return;
  if (d > 6.6) return R.stone[0];
  const coil = (d / 2.7 - a / (2 * Math.PI) + 4) % 1;
  if (coil < 0.36) return d < 1.2 ? R.bone[2] : R.stone[0];
  return Math.abs(Math.sin(a * 5)) < 0.24 && d > 3.4 ? R.stone[2] : coil < 0.7 ? R.bone[3] : R.bone[1];
});
const earth = [lump(6, SOIL, 1), lump(3.8, SOIL, 4), lump(4.6, MUD, 2), splat, lump(7, STONE, 0), lump(6.6, STONE, 3), lump(3.4, STONE, 5), puff(5.4, 0.12, [R.earth[1], R.earth[3], R.earth[4]], 31), puff(6.6, 0.46, [R.earth[1], R.earth[3], R.earth[4]], 33), ammonite];

// a standing stone rising from the foot of the cell
const slab = [0.35, 0.75, 1].map((up) => field(32, (dx, dy, x, y) => {
  const foot = 15 - dy;
  const top = 29 * up;
  const wide = 6.4 - foot * 0.07;
  const lean = foot * 0.06;
  const u = dx - lean;
  if (foot < 0 || Math.abs(u) > wide || foot > top - Math.abs(u + 2) * 0.55) return foot < 2.5 && foot >= 0 && Math.abs(dx) < 11 && P.hash(x, y, 4) < 0.45 ? R.earth[2] : null;
  if (Math.abs(u) > wide - 1 || foot > top - 1.4 - Math.abs(u + 2) * 0.55) return u > 0 ? R.stone[0] : R.stone[4];
  const n = P.noise(x * 0.3, y * 0.18, 9);
  if (Math.abs(n - 0.5) < 0.03) return R.stone[0];
  return u < -wide * 0.35 ? R.stone[4] : u > wide * 0.35 ? R.stone[1] : n > 0.62 ? R.stone[3] : R.stone[2];
}));

// --- poison: gobbets, a bubble and its pop, fumes. purple is the cloaks', so it's a sick green ---------------

const BILE = [R.marsh[0], R.reed[1], R.reed[2], R.reed[4]];
const FUME = [R.marsh[1], R.reed[2], R.reed[3]];
const poison = [lump(5.4, BILE, 1), lump(3.4, BILE, 2),
  field(16, (dx, dy) => { const d = Math.hypot(dx, dy); return d > 4.6 ? null : d > 3.6 ? R.reed[1] : dx + dy < -3 && d < 3.2 ? R.bone[4] : (Math.round(dx) + Math.round(dy)) % 2 ? R.reed[3] : null; }),
  field(16, (dx, dy) => { const d = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) / Math.PI) * 3; return Math.abs(a - Math.round(a)) < 0.2 && d > 3 && d < 6 ? (d > 4.6 ? R.reed[2] : R.reed[4]) : null; }),
  puff(6.6, 0.04, FUME, 23), puff(7.4, 0.36, FUME, 33)];

// --- dark: a black feather, shade, and a set of jaws, 64x64 ------------------------------------------------

const plume = (turn, wide, ramp) => field(16, (dx, dy, x, y) => {
  const c = Math.cos(turn), n = Math.sin(turn);
  const u = (dx * c + dy * n) / 7.2, v = -dx * n + dy * c - u * u * 1.4;
  if (Math.abs(u) > 1) return;
  if (Math.abs(v) < 0.5) return ramp[2];
  const half = u < -0.55 ? 0 : wide * Math.sqrt(1 - u * u) * (0.75 + u * 0.25);
  // the vane, split here and there
  if (Math.abs(v) > half || (P.hash(Math.round(u * 7), v > 0 ? 1 : 0, 3) < 0.16 && Math.abs(v) > half * 0.4)) return;
  return Math.abs(v) > half - 0.9 ? ramp[0] : ramp[1];
});
const BLACK = [R.slate[4], R.night[1], R.fog[0]];
const SHADE = [R.night[0], R.night[1], R.night[3]];
const dark = [plume(0.5, 5, BLACK), plume(1.7, 3.4, BLACK), plume(-0.6, 5, BLACK), puff(6.2, 0.12, SHADE, 51), puff(7, 0.42, SHADE, 53)];
const jaws = [1, 0.55, 0.06].map((open) => field(64, (dx, dy) => {
  // two rows of teeth on their gums, meeting in the middle, longest at the sides like a dog's
  const across = dx / 27;
  if (Math.abs(across) > 1) return;
  const bow = Math.sqrt(1 - across * across);
  for (const way of [-1, 1]) {
    const gum = 25 * open * bow + 3;
    const v = way * -dy + gum; // 0 at the gum line, growing towards the bite
    const slot = dx / 6.75 + (way > 0 ? 0.5 : 0);
    const k = Math.round(slot), off = (slot - k) * 6.75;
    const long = (Math.abs(k) === 2 ? 15 : Math.abs(k) < 2 ? 9 : 8) * (0.55 + bow * 0.45);
    if (v < 0 && v > -4.5 * bow - 0.5) return v < -3.2 * bow ? R.night[0] : R.shoe[0];
    if (v < 0 || v > long) continue;
    const wide = 3.1 * (1 - v / long) ** 0.75;
    if (Math.abs(off) > wide + 0.5) continue;
    if (Math.abs(off) > wide - 0.4) return R.night[1];
    return off < -wide * 0.1 ? R.bone[4] : off > wide * 0.45 ? R.bone[1] : R.bone[3];
  }
  return null;
}));
// the claw again, in pale steel, for what isn't on fire
const STEEL = [R.bone[4], R.bone[4], R.fog[2], R.fog[1], R.fog[0], R.slate[2], R.night[1]];
const slash = claw.map((c) => {
  const b = new P.Buf(c.w, c.h);
  const of = new Map(HEAT.map((h, i) => [P.col(h), STEEL[i]]));
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.get(x, y) >>> 24) b.pset(x, y, of.get(c.get(x, y)) ?? STEEL[3]);
  return b;
});

// --- bug: a moth's wingbeat, a gnat's, scale dust, and silk spun across the cell ------------------------------

const moth = (spread) => field(16, (dx, dy, x, y) => {
  if (Math.abs(dx) < 1 && dy > -3 && dy < 4) return dy < -1 ? R.bone[2] : R.earth[1];
  const ax = Math.abs(dx) / spread;
  const upper = Math.hypot((ax - 3.6) / 3.6, (dy + 1.6 + ax * 0.35) / 2.9);
  const lower = Math.hypot((ax - 2.6) / 2.4, (dy - 2.4) / 2.2);
  if (upper > 1 && lower > 1) return;
  if (upper < 1 && Math.hypot((ax - 4) / 1.1, dy + 2.6) < 1) return R.night[1];
  const d = Math.min(upper, lower);
  return d > 0.75 ? R.earth[2] : P.hash(x, y, 6) < 0.2 ? R.earth[3] : R.bone[3];
});
const gnat = (up) => letter(up ? ["11..11", ".1111.", "..##..", ".####.", "..##.."] : ["..##..", "11##11", "11##11", "..##.."], { "#": R.night[0], 1: R.bone[3] });
const bug = [moth(1), moth(0.5), gnat(true), gnat(false), mote(1.8, R.bone[4], R.reed[4], R.reed[3])];
const web = [0.45, 0.8, 1].map((spun) => field(32, (dx, dy) => {
  const d = Math.hypot(dx, dy), a = ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 8;
  if (d > 15.4 * spun) return;
  const off = Math.abs(a - Math.round(a)) * d * 0.78;
  if (off < 0.34 && d > 0.5) return d > 9 ? R.fog[1] : R.bone[4];
  // the rounds, sagging between the spokes
  const sag = Math.abs((a % 1) - 0.5) * 2;
  const round = d * (1.12 - (1 - sag) * 0.14);
  return Math.abs((round % 4.4) - 2.2) < 0.4 ? R.fog[0] : null;
}));

// --- flying: a pale feather, and a curl of wind drawing itself out ------------------------------------------

const DOWN = [R.fog[0], R.bone[4], R.slate[3]];
// 32x32: long thin lines side by side, the top one curling over at its end
const gust = [0.5, 0.8, 1.2].map((drawn) => field(32, (dx, dy) => {
  let near = 9, at = 0;
  for (let k = 0; k <= 120; k++) {
    const t = k / 120, turn = ((t - 0.6) / 0.4) * 5;
    const tight = 5.5 - ((t - 0.6) / 0.4) * 2.6;
    const px = t < 0.6 ? -15 + (t / 0.6) * 21 : 6 + Math.sin(turn) * tight;
    const py = t < 0.6 ? 2 + Math.sin(t * 5) : -2.9 + Math.cos(turn) * tight;
    const d = Math.hypot(dx - px, dy - py);
    if (d < near) { near = d; at = t; }
  }
  if (near < 1.1 && at < drawn && at > drawn - 0.75) return near < 0.6 ? R.bone[4] : R.fog[1];
  for (const [y, from, to] of [[7, -9, 9], [11, -14, 1]]) {
    const u = (dx - from) / (to - from);
    if (Math.abs(dy - y - Math.sin(u * 4) * 0.8) < 0.6 && u > drawn - 0.8 && u < drawn && u > 0 && u < 1) return u > drawn - 0.3 ? R.fog[2] : R.fog[0];
  }
  return null;
}));
const wind = [plume(0.4, 4.4, DOWN), plume(1.6, 3, DOWN), plume(-0.6, 4.4, DOWN)];

// --- electric: bolts, 32x32, and sparks ------------------------------------------------------------------------

const bolt = [3, 8, 14].map((seed) => field(32, (dx, dy, x, y) => {
  // a forked line down the cell, kinking every few pixels
  const kink = (row, k) => (P.hash(Math.floor(row), k, seed) - 0.5) * 11;
  const path = (k, from) => {
    const r = (y - from) / 5, i = Math.floor(r), f = r - i;
    return kink(i, k) * (1 - f) + kink(i + 1, k) * f;
  };
  const main = Math.abs(dx - path(0, 0));
  const fork = y > 14 ? Math.abs(dx - path(0, 0) - (y - 14) * (seed % 2 ? 0.55 : -0.55) - path(1, 0) * 0.35) + (y - 14) * 0.03 : 9;
  if (main < 0.9) return R.bone[4];
  if (main < 1.7) return R.lantern[4];
  if (main < 2.5) return R.lantern[2];
  return fork < 0.6 ? R.lantern[4] : fork < 1.3 ? R.lantern[2] : null;
}));
const zap = (seed) => field(16, (dx, dy) => {
  const d = Math.hypot(dx, dy), a = ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 5 + seed * 0.37;
  if (d < 1.4) return R.bone[4];
  const off = Math.abs(a - Math.round(a) + Math.sin(d * 1.9 + seed) * 0.09) * d * 1.2;
  const reach = 4.5 + (P.hash(Math.round(a), seed, 5) * 3.4);
  return d > reach ? null : off < 0.55 ? R.bone[4] : off < 1.05 ? R.lantern[3] : null;
});
const lamp = field(16, (dx, dy, x, y) => { const d = Math.hypot(dx, dy) / 7.4; return d > 1 ? null : d < 0.4 ? R.bone[4] : P.bt(x, y) < (1 - d) * 1.7 ? (d < 0.65 ? R.lantern[4] : R.lantern[3]) : null; });
const spark = [zap(1), zap(2), zap(3), mote(1.7, R.bone[4], R.lantern[4], R.lantern[2]), lamp];

// --- signs, for what isn't a move: stats going up and down, strength coming back, and seeing stars -----------------

const chevron = (up, ramp) => field(16, (dx, dy) => {
  const v = (up ? dy : -dy) - Math.abs(dx) * 0.75;
  if (Math.abs(dx) > 6 || v < -3.4 || v > 1.6) return;
  return v < -2.4 || v > 0.6 || Math.abs(dx) > 5 ? R.night[1] : v < -0.9 ? ramp[0] : ramp[1];
});
const plus = letter(["..###..", "..#1#..", "###1###", "#11111#", "###2###", "..#2#..", "..###.."], { "#": R.marsh[1], 1: R.bone[4], 2: R.marsh[4] });
const twinkle = field(16, (dx, dy) => { const m = Math.min(Math.abs(dx), Math.abs(dy)), l = Math.max(Math.abs(dx), Math.abs(dy)); return l + m * 3 < 4.4 ? (l < 1.6 ? R.bone[4] : R.marsh[4]) : null; });
const sign = [chevron(true, [R.bone[4], R.lantern[3]]), chevron(false, [R.water[5], R.water[3]]), plus, twinkle, star(4.6, 5, Math.PI / 10)];

const SHEETS = { fire, water, ghost, claw, eyes, hand, normal, grass, roots, earth, slab, poison, dark, jaws, slash, bug, web, wind, gust, cry, bolt, spark, sign };
module.exports = { SHEETS };

if (require.main === module) {
  const items = Object.entries(SHEETS).map(([name, cells]) => {
    const size = cells[0].w, b = new P.Buf(cells.length * (size + 2), size + 2);
    b.rect(0, 0, b.w, b.h, R.marsh[1]);
    cells.forEach((c, i) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (c.get(x, y) >>> 24) b.pset(1 + i * (size + 2) + x, 1 + y, c.get(x, y)); });
    return { buf: b, label: name.toUpperCase(), scale: size === 16 ? 6 : size === 32 ? 4 : 3 };
  });
  P.save(P.sheet(items, { cols: 2, gap: 10 }), out("fx.png"));
}
