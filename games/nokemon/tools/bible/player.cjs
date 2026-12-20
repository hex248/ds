// the player: 16x32, front / back / side, idle plus two steps each.
const { P, RAMPS, out } = require("./palette.cjs");
const R = RAMPS;

const K = {
  o: R.outline[0], E: R.outline[0],
  H: R.hair[0], h: R.hair[1], j: R.hair[2],
  S: R.skin[1], s: R.skin[2], k: R.skin[3],
  G: R.shirt[0], g: R.shirt[1], l: R.shirt[2],
  B: R.denim[0], b: R.denim[1], c: R.denim[2],
  R: R.shoe[0], r: R.shoe[1], w: R.shoe[2],
  L: R.leather[0], d: R.leather[1],
};

const W = 16, H = 32;
const blank = () => Array.from({ length: H }, () => Array(W).fill("."));
const fromRows = (rows) => rows.map((r) => [...r]);
const toBuf = (g) => {
  const b = new P.Buf(W, H);
  g.forEach((r, y) => r.forEach((ch, x) => ch !== "." && b.pset(x, y, K[ch])));
  return b;
};
const mirror = (g) => g.map((r) => [...r].reverse());

// --- front ---------------------------------------------------------------------------------------
const half = [
  "........", "........", "........",
  "....oooo", "...ohhjj", "...ohhhj", "...oHhhh", "...oHhsh", "...oHsss", "...oHEks",
  "...osSss", "....oSss", ".....oSS", "...ooggS", "..ogglgg",
  "oGgoGgll", "oGgoGggl", "oGgoGggl", "oSsoGggg", "oSsoGggg", "osSoBBbb", ".oooBbbc",
  "....oBbo", "....oBbo", "....oBbo", "....oBbo",
  "...oRrro", "...oRrro", "...owwwo", "....oooo", "........", "........",
];
const front = fromRows(half.map((r) => r + [...r].reverse().join("")));
const rowEdits = {
  1: ".........o......",
  2: "....oo..ojo.....",
  3: "...ohhoohhhoo...",
  4: "..ohhhjjjjhhho..",
  5: "...ohhhjjhhhhho.",
};
for (const [y, r] of Object.entries(rowEdits)) front[y] = [...r];
for (const [x, y, k] of [
  [4, 14, "L"], [5, 15, "L"], [6, 16, "L"], [7, 17, "d"], [8, 18, "L"], [9, 19, "L"], [10, 20, "L"],
  [1, 19, "r"], [2, 19, "r"],
]) front[y][x] = k;

// a step: one leg lifts a pixel, the opposite arm swings forward a pixel
function step(g, leg, arm) {
  const n = g.map((r) => [...r]);
  const shiftUp = (x0, x1, y0, y1) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) n[y][x] = y < y1 ? g[y + 1][x] : ".";
  };
  shiftUp(leg[0], leg[1], 22, 29);
  shiftUp(arm[0], arm[1], 15, 22);
  return n;
}
const frontFrames = [front, step(front, [3, 7], [12, 15]), step(front, [8, 12], [0, 3])];

// --- back: the front mirrored (the strap and bag swap sides), with no face -----------------------
const back = mirror(front);
for (let y = 0; y <= 11; y++)
  back[y] = back[y].map((ch) => ({ s: "h", k: "h", S: "H", E: "H" })[ch] ?? ch);
back[12] = back[12].map((ch) => (ch === "S" ? "S" : ch));
back[13] = back[13].map((ch) => (ch === "S" ? "g" : ch));
const backFrames = [back, step(back, [3, 7], [12, 15]), step(back, [8, 12], [0, 3])];

// --- side (facing right), drawn in layers, then outlined ------------------------------------------
function side(phase) {
  const g = blank();
  const set = (x, y, k) => x >= 0 && y >= 0 && x < W && y < H && (g[y][x] = k);
  const rect = (x0, y0, x1, y1, k) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, k); };
  const bob = phase === 0 ? 0 : 0;

  // legs: far leg darker, near leg in front
  const feet = [[7, 7], [9, 5], [5, 9]][phase];
  const leg = (fx, dark) => {
    for (let y = 22; y <= 26; y++) {
      const t = (y - 22) / 4, x = Math.round(7 + (fx - 7) * t);
      set(x, y, dark ? "B" : "b");
      set(x + 1, y, dark ? "B" : y < 24 ? "c" : "b");
    }
    const lift = phase !== 0 && !dark ? 0 : 0;
    rect(fx - 1 + 0, 27 - lift, fx + 2, 27 - lift, dark ? "R" : "r");
    rect(fx - 1, 28 - lift, fx + 2, 28 - lift, "w");
    set(fx + 2, 27 - lift, dark ? "R" : "r");
  };
  leg(feet[1], true);
  leg(feet[0], false);

  // torso and jeans top
  rect(5, 14 + bob, 10, 19 + bob, "g");
  rect(5, 14, 5, 19, "G");
  rect(6, 14, 9, 14, "l");
  rect(10, 15, 10, 18, "l");
  rect(5, 20, 10, 21, "b");
  rect(5, 20, 5, 21, "B");
  // strap across the chest
  for (let i = 0; i <= 5; i++) set(9 - Math.round(i * 0.8), 14 + i, "L");

  // near arm swings against the near leg
  const sw = [0, -1, 1][phase];
  const ax = 7 + sw;
  rect(ax, 15, ax + 1, 17, "g");
  set(ax, 15, "G"); set(ax, 16, "G"); set(ax, 17, "G");
  rect(ax, 18, ax + 1, 20, "s");
  set(ax, 18, "S"); set(ax, 19, "S"); set(ax, 20, "S");
  set(ax, 19, "r"); set(ax + 1, 19, "r");
  set(ax + 1, 21, "s"); set(ax, 21, "S");

  // neck and head
  rect(7, 12, 9, 13, "S");
  for (let y = 3; y <= 11; y++) for (let x = 4; x <= 12; x++) {
    const dx = (x - 8) / 4.6, dy = (y - 7.2) / 4.8;
    if (dx * dx + dy * dy <= 1) set(x, y, "h");
  }
  // face on the right
  for (let y = 7; y <= 11; y++) for (let x = 9; x <= 12; x++) {
    const dx = (x - 8) / 4.6, dy = (y - 7.2) / 4.8;
    if (dx * dx + dy * dy <= 1.08) set(x, y, "s");
  }
  set(12, 10, "s"); // a soft nose, flush with the face
  set(12, 8, "k");
  set(11, 9, "E"); // eye
  set(9, 11, "S"); set(10, 11, "S");
  set(8, 9, "S"); set(8, 10, "s"); // ear
  // hair: fringe over the brow, darker at the back and nape
  for (const [x, y] of [[8, 6], [9, 6], [10, 6], [11, 6], [12, 6], [12, 7], [9, 7], [8, 7], [8, 8]]) set(x, y, "h");
  for (const [x, y] of [[4, 7], [4, 8], [5, 9], [5, 10], [6, 11], [4, 6], [5, 11], [7, 11]]) set(x, y, "H");
  for (const [x, y] of [[6, 4], [7, 4], [8, 4], [7, 5], [8, 5], [9, 5]]) set(x, y, "j");
  // cowlick and spikes
  set(8, 2, "h"); set(9, 1, "h"); set(3, 6, "h"); set(3, 7, "H"); set(12, 4, "h");

  // outline: every empty pixel touching the sprite
  const out = g.map((r) => [...r]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== ".") continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b]?.[x + a] && g[y + b][x + a] !== ".");
    if (n) out[y][x] = "o";
  }
  // a dark seam between the near arm and the torso
  for (let y = 15; y <= 20; y++) if (out[y][ax - 1] === "g" || out[y][ax - 1] === "G") out[y][ax - 1] = "G";
  return out;
}
const sideFrames = [side(0), side(1), side(2)];

const all = { front: frontFrames, back: backFrames, side: sideFrames };
module.exports = { all, toBuf, mirror };

if (require.main === module) {
  const items = [];
  for (const [name, fr] of Object.entries(all))
    fr.forEach((g, i) => items.push({ buf: toBuf(g), label: `${name.toUpperCase()} ${i}`, scale: 6 }));
  items.push({ buf: toBuf(mirror(sideFrames[0])), label: "LEFT", scale: 6 });

  // 1x and 3x on marsh ground, all frames
  const strip = new P.Buf(12 * 20, 40);
  strip.rect(0, 0, strip.w, strip.h, R.marsh[1]);
  let x = 4;
  for (const fr of Object.values(all)) for (const g of fr) {
    const b = toBuf(g);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      const p = b.get(xx, yy);
      if (p >>> 24) strip.pset(x + xx, 4 + yy, p);
    }
    x += 20;
  }
  const frames = P.sheet(items, { cols: 10, gap: 10 });
  P.save(P.sheet([{ buf: frames, label: "FRAMES" }, { buf: strip, label: "1X", scale: 1 }, { buf: strip, label: "3X", scale: 3 }], { cols: 1, gap: 10 }), out("player.png"));

  // walk cycles as gifs: idle, a, idle, b
  const cycle = (fr) => [fr[1], fr[0], fr[2], fr[0]];
  const gframes = [];
  for (const fr of Object.values(all)) for (const g of cycle(fr)) {
    const b = new P.Buf(24, 36);
    b.rect(0, 0, 24, 36, R.marsh[1]);
    const s = toBuf(g);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      const p = s.get(xx, yy);
      if (p >>> 24) b.pset(4 + xx, 2 + yy, p);
    }
    gframes.push(b);
  }
  require("node:fs").writeFileSync(out("player-walk.gif"), P.gif(gframes, { delay: 140, scale: 6 }));
  console.log("ok");
}
