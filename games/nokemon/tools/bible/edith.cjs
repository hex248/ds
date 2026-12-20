// edith: the retired researcher. an old woman, sharp and kind: silver hair in a bun, round glasses,
// a rust scarf, a long olive wax coat, a brown skirt and marsh boots. 16x32, front and back.
const { P, RAMPS: R, snap } = require("./palette.cjs");

const fixed = (h) => {
  const n = parseInt(h.slice(1), 16);
  return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
};
const K = {
  o: R.outline[0],
  W: R.bone[1], w: R.bone[3], v: R.bone[4], x: R.bone[2],
  S: fixed("#8a5a4a"), s: fixed("#c4917a"), k: fixed("#e0b8a0"),
  G: R.outline[0],
  R: R.lantern[0], r: R.lantern[1],
  C: R.reed[0], c: R.reed[1], q: R.reed[2],
  K: R.earth[1], j: R.earth[2],
  B: R.marsh[0], b: R.marsh[1],
};

const half = [
  "........", "........",
  "......oo", ".....ovw", ".....oxW", "...ooxwx", "..owxvwW", "..oxwxwW",
  "..oxWsss", "..oWGkGs", "..oWSsss", "...oSsss", "....oSss",
  "...oorrR", "..oCcrrr",
  "oCcoCcqc", "oCcoCccc", "oCcoCccq", "oCcoCccc", "oSsoCccc", ".oooCccc",
  "...oKjjj", "...oKjjj", "...oKjjj", "...oKKjj",
  "....oBbo", "....oBbo", "...oBbbo", "....oooo",
  "........", "........", "........",
];
const front = half.map((r) => [...(r + [...r].reverse().join(""))]);
// the coat's front edge and buttons, the scarf's knot hanging to one side
for (let y = 15; y <= 20; y++) front[y][8] = "C";
for (const y of [16, 18]) front[y][9] = "q";
front[14][9] = "R"; front[15][9] = "r"; front[16][10] = "R";

const back = front.map((r) => [...r].reverse());
for (let y = 0; y <= 11; y++) back[y] = back[y].map((ch) => ({ s: "w", k: "w", S: "W", G: "W" })[ch] ?? ch);
back[11] = back[11].map((ch) => (ch === "w" || ch === "W" ? "S" : ch));
for (let y = 15; y <= 20; y++) back[y][7] = "c";
// a seam down the back of the coat
for (let y = 15; y <= 20; y++) back[y][8] = "C";

const toBuf = (g) => {
  const b = new P.Buf(16, 32);
  g.forEach((r, y) => r.forEach((ch, x) => ch !== "." && b.pset(x, y, K[ch])));
  return b;
};
module.exports = { edith: { front: toBuf(front), back: toBuf(back) } };
