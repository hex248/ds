// dark minimal ui: near-black panels, thin bone frames, one accent (lantern). a variable-width font
// with lowercase: caps and digits from the carts' 5x7 font, trimmed to their ink; lowercase drawn here.
const { P, RAMPS: R, out } = require("./palette.cjs");
const { font: base } = require("../../../shared/tools/font.ts");

// 9 rows: 0-6 cap height, baseline at 6, 7-8 descenders
const lower = {
  a: ["....", "....", ".##.", "...#", ".###", "#..#", ".###", "....", "...."],
  b: ["#...", "#...", "###.", "#..#", "#..#", "#..#", "###.", "....", "...."],
  c: ["...", "...", ".##", "#..", "#..", "#..", ".##", "...", "..."],
  d: ["...#", "...#", ".###", "#..#", "#..#", "#..#", ".###", "....", "...."],
  e: ["....", "....", ".##.", "#..#", "####", "#...", ".###", "....", "...."],
  é: ["..#.", ".#..", ".##.", "#..#", "####", "#...", ".###", "....", "...."],
  f: [".##", "#..", "###", "#..", "#..", "#..", "#..", "...", "..."],
  g: ["....", "....", ".###", "#..#", "#..#", "#..#", ".###", "...#", ".##."],
  h: ["#...", "#...", "###.", "#..#", "#..#", "#..#", "#..#", "....", "...."],
  i: ["#", ".", "#", "#", "#", "#", "#", ".", "."],
  j: ["..#", "...", "..#", "..#", "..#", "..#", "..#", "..#", "##."],
  k: ["#...", "#...", "#..#", "#.#.", "##..", "#.#.", "#..#", "....", "...."],
  l: ["#.", "#.", "#.", "#.", "#.", "#.", ".#", "..", ".."],
  m: [".....", ".....", "##.#.", "#.#.#", "#.#.#", "#.#.#", "#.#.#", ".....", "....."],
  n: ["....", "....", "###.", "#..#", "#..#", "#..#", "#..#", "....", "...."],
  o: ["....", "....", ".##.", "#..#", "#..#", "#..#", ".##.", "....", "...."],
  p: ["....", "....", "###.", "#..#", "#..#", "#..#", "###.", "#...", "#..."],
  q: ["....", "....", ".###", "#..#", "#..#", "#..#", ".###", "...#", "...#"],
  r: ["...", "...", "#.#", "##.", "#..", "#..", "#..", "...", "..."],
  s: ["....", "....", ".###", "#...", ".##.", "...#", "###.", "....", "...."],
  t: ["...", ".#.", "###", ".#.", ".#.", ".#.", "..#", "...", "..."],
  u: ["....", "....", "#..#", "#..#", "#..#", "#..#", ".###", "....", "...."],
  v: [".....", ".....", "#...#", "#...#", "#...#", ".#.#.", "..#..", ".....", "....."],
  w: [".....", ".....", "#...#", "#...#", "#.#.#", "#.#.#", ".#.#.", ".....", "....."],
  x: ["....", "....", "#..#", "#..#", ".##.", "#..#", "#..#", "....", "...."],
  y: ["....", "....", "#..#", "#..#", "#..#", "#..#", ".###", "...#", ".##."],
  z: ["....", "....", "####", "...#", ".##.", "#...", "####", "....", "...."],
};

// trim the 5x7 glyphs to their ink, so the font is variable width
const trim = (g) => {
  let a = 5, z = -1;
  for (const r of g) for (let i = 0; i < r.length; i++) if (r[i] === "#") (a = Math.min(a, i)), (z = Math.max(z, i));
  return z < 0 ? g.map(() => "..") : g.map((r) => r.slice(a, z + 1));
};
const glyph = (ch) => {
  if (lower[ch]) return lower[ch];
  if (ch === " ") return Array(9).fill("..");
  const g = base[ch] ?? base["?"];
  return [...trim(g), ...Array(2).fill(".".repeat(trim(g)[0].length))];
};
const textWidth = (s) => [...s].reduce((w, ch) => w + glyph(ch)[0].length + 1, 0) - 1;
function text(b, x, y, s, col, shadow) {
  for (const ch of s) {
    const g = glyph(ch);
    g.forEach((row, yy) => [...row].forEach((c, xx) => {
      if (c !== "#") return;
      if (shadow) b.pset(x + xx + 1, y + yy + 1, shadow);
      b.pset(x + xx, y + yy, col);
    }));
    x += g[0].length + 1;
  }
  return x;
}

const INK = R.night[0], PANEL = R.night[1], EDGE = R.bone[1], BRIGHT = R.bone[3], DIM = R.bone[2];
const ACCENT = R.lantern[2];
// a panel: near-black fill, a thin bone frame inset by a pixel, brighter corner studs
function panel(b, x, y, w, h) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
    const edge = xx === x || yy === y || xx === x + w - 1 || yy === y + h - 1;
    const frame = xx === x + 1 || yy === y + 1 || xx === x + w - 2 || yy === y + h - 2;
    b.pset(xx, yy, edge ? INK : frame ? EDGE : PANEL);
  }
  for (const [cx, cy] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]]) b.pset(cx, cy, BRIGHT);
}
const cursor = (b, x, y) => { for (let i = 0; i < 4; i++) for (let j = -i; j <= i; j++) b.pset(x + 3 - i, y + 3 + j, ACCENT); };

module.exports = { glyph, textWidth, text, panel, cursor, INK, PANEL, EDGE, BRIGHT, DIM, ACCENT };

// the gallery: the ui in place over the night screen and a battle
if (require.main === module) {
  const { night } = require("./scene.cjs");
  const { f0: frog } = require("./frog.cjs");

  // --- overworld: a cloaked figure speaks -----------------------------------------------------------
  const field = new P.Buf(240, 160);
  field.px.set(night.px);
  panel(field, 4, 114, 232, 42);
  panel(field, 10, 106, 30, 12);
  text(field, 15, 108, "???", DIM);
  text(field, 12, 123, "ti sekaw htaeneb eht edit...", BRIGHT, INK);
  text(field, 12, 137, "ti sllac ot uoy oot.", BRIGHT, INK);
  for (let i = 0; i < 3; i++) for (let j = 0; j <= 2 - i; j++) field.pset(226 + j + i, 147 + i, ACCENT), field.pset(226 + 4 - j - i, 147 + i, ACCENT);

  // --- battle: a wild fogling ---------------------------------------------------------------------
  const battle = new P.Buf(240, 160);
  for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) {
    const v = 0.12 + (y / 112) * 0.42 + (P.fbm(x * 0.02, y * 0.05, 2, 3) - 0.5) * 0.18;
    battle.pset(x, y, [R.night[0], R.night[1], R.water[1], R.marsh[0], R.marsh[1]][P.band(Math.max(0, Math.min(1, v)), 5, x, y, 0.3)]);
  }
  // distant treeline silhouettes and a fog band
  for (let x = 0; x < 240; x++) {
    const h = 18 + Math.round(P.fbm(x * 0.06, 0, 3, 8) * 16);
    for (let y = 54 - h; y < 54; y++) battle.pset(x, y, R.night[1]);
    for (let y = 50; y < 58; y++) if (P.bt(x, y) < (58 - y) / 10) battle.pset(x, y, R.night[2]);
  }
  const pad = (cx, cy, rx, ry) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = Math.hypot(x / rx, y / ry);
      if (d <= 1) battle.pset(cx + x, cy + y, d > 0.85 ? R.marsh[0] : y < -ry * 0.2 ? R.marsh[2] : R.marsh[1]);
    }
  };
  pad(176, 74, 42, 7);
  pad(64, 116, 50, 8);
  for (let y = 0; y < frog.h; y++) for (let x = 0; x < frog.w; x++) {
    const p = frog.get(x, y);
    if (p >>> 24) battle.pset(128 + x, -10 + y, p);
  }
  // enemy box
  panel(battle, 6, 8, 104, 30);
  text(battle, 12, 13, "Fogling", BRIGHT, INK);
  text(battle, 84, 13, "Lv5", DIM);
  text(battle, 12, 26, "HP", DIM);
  for (let x = 0; x < 72; x++) for (let y = 0; y < 4; y++) battle.pset(28 + x, 27 + y, x < 58 ? (y === 0 ? R.marsh[5] : R.marsh[4]) : R.night[0]);
  // player box
  panel(battle, 130, 86, 106, 30);
  text(battle, 136, 91, "Ashling", BRIGHT, INK);
  text(battle, 210, 91, "Lv6", DIM);
  text(battle, 136, 104, "HP", DIM);
  for (let x = 0; x < 50; x++) for (let y = 0; y < 4; y++) battle.pset(152 + x, 105 + y, x < 19 ? (y === 0 ? R.lantern[2] : R.lantern[1]) : R.night[0]);
  text(battle, 206, 103, "8/21", DIM);
  // command area
  panel(battle, 0, 118, 240, 42);
  text(battle, 8, 126, "What will Ashling do?", BRIGHT, INK);
  panel(battle, 132, 120, 106, 38);
  const opts = [["Fight", 146, 127], ["Jar", 196, 127], ["Party", 146, 142], ["Run", 196, 142]];
  for (const [s, x, y] of opts) text(battle, x, y, s, s === "Fight" ? BRIGHT : DIM, INK);
  cursor(battle, 139, 128);

  P.save(
    P.sheet([{ buf: field, label: "FIELD TEXT 2X", scale: 2 }, { buf: battle, label: "BATTLE 2X", scale: 2 }, { buf: field, label: "1X", scale: 1 }, { buf: battle, label: "1X", scale: 1 }], { cols: 2, gap: 10 }),
    out("ui.png"),
  );
  console.log("ok", textWidth("ti sekaw htaeneb eht edit..."));
}
