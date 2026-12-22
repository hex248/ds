// the player: 16x32, front / back / side, idle plus two strides each, and the same nine again running.
// a stride plants one leg forward, near the middle, with the other tucked behind it and the opposite arm
// swung across; the game drops the whole figure a pixel on it (source/actor.cpp). running leans in, head
// down and elbows bent, and kicks the back leg up.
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

/** lays rows of letters over a grid from (x0, y0); a dot leaves what's there, a slash clears it */
function lay(g, x0, y0, rows) {
  rows.forEach((r, dy) => [...r].forEach((ch, dx) => {
    if (ch === "." || x0 + dx < 0 || x0 + dx >= W) return;
    g[y0 + dy][x0 + dx] = ch === "/" ? "." : ch;
  }));
}
const flip = (rows) => rows.map((r) => [...r].reverse().join(""));

// drawn for the leg on the left of the picture forward; the other stride is the mirror image
const STRIDE = [
  "/////oBbbBBo////", "/////obcbBBo////", "/////obcbBBo////", "/////obbbRRo////",
  "/////orrrRRo////", "////orrrroo/////", "////owwwwo//////", "/////oooo///////",
];
const SPRINT = [
  "/////oBbbBo/////", "/////obcbBo/////", "/////obbbo//////", "/////orrro//////",
  "////orrrro//////", "////owwwwo//////", "/////oooo///////", "////////////////",
];
// the arm that's forward (on the right) reaches across; the one that's back is short and in shade
const REACH = ["oGgo", "oGgo", "oggo", "oggo", "osso", "okso", ".oo."];
const AWAY = ["oGGo", "oGGo", "oGGo", ".oSo", ".oo.", "....", "...."];
const PUMP = ["...oGgo", ".oooggo", "osSgggo", "osSggo.", ".oooo..", ".......", "......."];
const TUCK = [".oGo", "oGGo", "oGGo", ".ooo", "....", "....", "...."];

/** the front or back view part way through a stride, `side` the leg that's forward, or passing (running only) */
function stride(g, side, { run = false, band = null } = {}) {
  const n = g.map((r) => [...r]);
  const right = side === "right";
  const put = (rows, x, y) => (right ? lay(n, W - x - rows[0].length, y, flip(rows)) : lay(n, x, y, rows));
  // take the arms off, leaving the torso's own outline
  for (let y = 15; y <= 21; y++) for (const x of [0, 1, 2, 13, 14, 15]) n[y][x] = ".";
  for (let y = 15; y <= 19; y++) { n[y][3] = "o"; n[y][12] = "o"; }
  if (side) put(run ? SPRINT : STRIDE, 0, 22);
  else {
    // passing: both feet under him and off the ground
    for (let y = 24; y < H - 1; y++) n[y] = [...g[y + 1]];
  }
  if (run && !side) {
    lay(n, 9, 15, PUMP);
    lay(n, 0, 15, flip(PUMP));
  } else if (run) {
    put(PUMP, 9, 15);
    put(TUCK, 0, 15);
  } else {
    // the reaching arm works inwards as it comes down
    REACH.forEach((r, k) => put([r], 12 - (k > 1 ? 1 : 0) - (k > 3 ? 1 : 0), 15 + k));
    put(AWAY, 0, 15);
  }
  // the wristband, on whichever arm wears it
  if (band && !run) {
    const near = (band === "left") !== right;
    if (!near) for (const x of band === "left" ? [3, 4] : [11, 12]) n[18][x] = "r";
  }
  // running, his head comes down into his shoulders
  if (run) {
    for (let y = 13; y > 0; y--) n[y] = y === 13 ? n[y].map((ch, x) => (g[12][x] === "S" ? "S" : ch)) : [...g[y - 1]];
    n[0] = Array(W).fill(".");
  }
  return n;
}
const strides = (g, band) => [g, stride(g, "left", { band }), stride(g, "right", { band })];
const sprints = (g) => [stride(g, null, { run: true }), stride(g, "left", { run: true }), stride(g, "right", { run: true })];
const frontFrames = strides(front, "left");

// --- back: the front mirrored (the strap and bag swap sides), with no face -----------------------
const back = mirror(front);
for (let y = 0; y <= 11; y++)
  back[y] = back[y].map((ch) => ({ s: "h", k: "h", S: "H", E: "H" })[ch] ?? ch);
back[12] = back[12].map((ch) => (ch === "S" ? "S" : ch));
back[13] = back[13].map((ch) => (ch === "S" ? "g" : ch));
// from behind, the tucked foot shows its sole
const soles = (g) => {
  for (let y = 25; y <= 26; y++) for (let x = 0; x < W; x++) if (g[y][x] === "R") g[y][x] = "w";
  return g;
};
const backFrames = strides(back, "right").map((g, i) => (i ? soles(g) : g));

// --- side (facing right), drawn in layers, then outlined ------------------------------------------
// phase 0 stands (or, running, passes); 1 strides with the near leg forward, 2 with the far one
// (`carrying`, the near arm stays down by his side)
function side(phase, run = false, carrying = false) {
  const body = blank();
  let g = body;
  const set = (x, y, k) => x >= 0 && y >= 0 && x < W && y < H && (g[y][x] = k);
  const rect = (x0, y0, x1, y1, k) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, k); };
  const lean = run ? 1 : 0;

  // legs: each a run of [x, y] for its left edge, two wide, then its shoe
  const limb = (path, dark) => {
    for (const [x, y] of path) { set(x, y, dark ? "B" : "b"); set(x + 1, y, dark ? "B" : y < 24 ? "c" : "b"); }
  };
  const shoe = (cells, dark) => { for (const [x, y, k] of cells) set(x, y, k === "r" && dark ? "R" : k); };
  // forward: heel down, toe just up. back: up on the toe, sole showing behind. kicked: level with the knee
  const forward = (dark) => {
    limb([[7, 22], [8, 23], [9, 24], [9, 25], [10, 26]], dark);
    shoe([[9, 27, "r"], [10, 27, "r"], [11, 27, "r"], [12, 26, "r"], [12, 27, "r"], [9, 28, "w"], [10, 28, "w"], [11, 28, "w"], [13, 27, "w"]], dark);
  };
  const behind = (dark) => {
    limb([[7, 22], [6, 23], [5, 24], [4, 25]], dark);
    shoe([[3, 25, "r"], [3, 26, "r"], [4, 26, "r"], [4, 27, "r"], [5, 27, "r"], [2, 25, "w"], [2, 26, "w"], [3, 27, "w"], [4, 28, "w"], [5, 28, "w"]], dark);
  };
  const lunge = (dark) => {
    limb([[8, 22], [9, 22], [10, 23], [10, 24], [10, 25]], dark);
    shoe([[10, 26, "r"], [11, 26, "r"], [12, 26, "r"], [12, 25, "r"], [10, 27, "w"], [11, 27, "w"], [13, 26, "w"]], dark);
  };
  const kick = (dark) => {
    limb([[7, 22], [6, 23], [5, 23], [4, 23]], dark);
    limb([[5, 24]], dark);
    shoe([[2, 22, "r"], [3, 22, "r"], [2, 23, "r"], [3, 23, "r"], [3, 24, "r"], [1, 21, "w"], [1, 22, "w"], [1, 23, "w"], [2, 24, "w"]], dark);
  };
  const stand = (dark) => {
    limb([22, 23, 24, 25, 26].map((y) => [7, y]), dark);
    rect(6, 27, 9, 27, "r");
    rect(6, 28, 9, 28, "w");
  };
  const near = phase === 1;
  if (phase === 0 && !run) stand(false);
  else if (phase === 0) {
    // passing at a run: one foot under him, the other coming through behind the knee
    limb([[6, 23], [5, 24]], true);
    shoe([[4, 24, "r"], [4, 25, "r"], [5, 25, "r"], [3, 24, "w"], [3, 25, "w"]], true);
    limb([22, 23, 24, 25].map((y) => [7, y]), false);
    shoe([[6, 26, "r"], [7, 26, "r"], [8, 26, "r"], [9, 26, "r"], [6, 27, "w"], [7, 27, "w"], [8, 27, "w"], [9, 27, "w"]], false);
  } else {
    (run ? lunge : forward)(!near);
    (run ? kick : behind)(near);
    // the near leg goes over the far one at the hip
    if (near) (run ? lunge : forward)(false);
    else (run ? kick : behind)(false);
  }

  // arms: near and far swing against each other, and each against its own leg. a path of [x, y, letter]
  const arm = (dark, way) => {
    const sleeve = dark ? "G" : "g", hand = dark ? "S" : "s";
    const at = (cells, k) => { for (const [x, y] of cells) { set(x + lean, y, k); set(x + 1 + lean, y, k); } };
    if (run) {
      // bent at the elbow: the fist up in front, or the elbow out behind
      if (way > 0) { at([[7, 15], [7, 16], [8, 17]], sleeve); at([[10, 17], [11, 16]], hand); set(12, 15, hand); set(13, 15, hand);  }
      else if (way < 0) { at([[6, 15], [5, 16], [4, 17]], sleeve); at([[5, 18], [6, 18]], hand); }
      else { at([[7, 15], [7, 16], [7, 17]], sleeve); at([[8, 18], [9, 17]], hand); }
      return;
    }
    if (way > 0) { at([[7, 15], [8, 16], [9, 17]], sleeve); at([[10, 18], [10, 19], [11, 20]], hand); }
    else if (way < 0) { at([[6, 15], [5, 16], [5, 17]], sleeve); at([[4, 18], [3, 19], [3, 20]], hand); }
    else { at([[7, 15], [7, 16], [7, 17]], sleeve); at([[7, 18], [7, 19], [7, 20], [7, 21]], hand); }
    if (!dark) at([[way > 0 ? 10 : way < 0 ? 3 : 7, 19]], "r");
  };
  const swing = phase === 0 ? 0 : near ? -1 : 1;
  if (phase && !carrying) arm(true, -swing);

  // torso and jeans top; running, it tips forward from the hips
  rect(5, 20, 10, 21, "b");
  rect(5, 20, 5, 21, "B");
  for (let y = 14; y <= 19; y++) {
    const x = 5 + (y < 18 ? lean : 0);
    rect(x, y, x + 5, y, "g");
    set(x, y, "G");
    if (y > 14 && y < 19) set(x + 5, y, "l");
    set(x + 4 - Math.round((y - 14) * 0.8), y, "L");
  }
  rect(6 + lean, 14, 9 + lean, 14, "l");
  arm(false, carrying ? 0 : swing);
  const reach = g;
  g = blank();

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

  // the head goes on last, further forward and lower at a run
  const head = g;
  g = reach;
  head.forEach((r, y) => r.forEach((ch, x) => ch !== "." && set(x + (run ? 1 : 0), y + (run ? 1 : 0), ch)));

  // outline: every empty pixel touching the sprite
  const out = g.map((r) => [...r]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== ".") continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b]?.[x + a] && g[y + b][x + a] !== ".");
    if (n) out[y][x] = "o";
  }
  return out;
}
const sideFrames = [side(0), side(1), side(2)];
const running = { front: sprints(front), back: sprints(back), side: [side(0, true), side(1, true), side(2, true)] };

const all = { front: frontFrames, back: backFrames, side: sideFrames };
// walking with something in his hand
const carrying = [side(0), side(1, false, true), side(2, false, true)];
module.exports = { all, running, carrying, toBuf, mirror };

if (require.main === module) {
  const items = [];
  for (const [how, set] of [["", all], ["RUN ", running]])
    for (const [name, fr] of Object.entries(set))
      fr.forEach((g, i) => items.push({ buf: toBuf(g), label: `${how}${name.toUpperCase()} ${i}`, scale: 6 }));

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
  const frames = P.sheet(items, { cols: 9, gap: 10 });
  P.save(P.sheet([{ buf: frames, label: "FRAMES" }, { buf: strip, label: "1X", scale: 1 }, { buf: strip, label: "3X", scale: 3 }], { cols: 1, gap: 10 }), out("player.png"));

  // the walk and the run as the game plays them, all three ways side by side, at its own speed (60
  // frames a second, shown every other one): a stride for 8 frames then 8 standing, or 5 and 3 running
  for (const [file, set, holds] of [["player-walk.gif", all, [8, 8]], ["player-run.gif", running, [5, 3]]]) {
    const gframes = [], delay = [];
    for (const [i, hold] of [[1, holds[0]], [0, holds[1]], [2, holds[0]], [0, holds[1]]]) {
      const b = new P.Buf(66, 38);
      b.rect(0, 0, b.w, b.h, R.marsh[1]);
      Object.values(set).forEach((fr, k) => {
        const s = toBuf(fr[i]);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (s.get(x, y) >>> 24) b.pset(4 + k * 21 + x, 2 + y + (i ? 1 : 0), s.get(x, y));
      });
      gframes.push(b);
      delay.push((hold * 1000) / 60);
    }
    require("node:fs").writeFileSync(out(file), P.gif(gframes, { delay, scale: 6 }));
  }
  console.log("ok");
}
