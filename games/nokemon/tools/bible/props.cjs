// what people leave behind in the empty world: small things standing on the ground where they stood.
// 16x32 like the characters, so the maps can place them as npcs.
const { P, RAMPS: R } = require("./palette.cjs");

const K = {
  W: R.wood[1], w: R.wood[3], x: R.wood[4],
  S: R.stone[1], s: R.stone[3], t: R.stone[5],
  E: R.earth[0], e: R.earth[2], f: R.earth[4],
  G: R.marsh[1], g: R.marsh[3],
  N: R.water[1], n: R.water[3], m: R.water[5],
  B: R.night[1], b: R.night[3],
  C: R.bone[1], c: R.bone[3],
  K: R.cloak[0], k: R.cloak[2], l: R.cloak[3], j: R.cloak[4],
};

/** draws the rows with their last one on the cell's floor, outlined */
function prop(rows) {
  const b = new P.Buf(16, 32);
  const top = 30 - rows.length;
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch !== ".") b.pset(x, top + y, K[ch]);
    });
  });
  const out = new P.Buf(16, 32);
  out.px.set(b.px);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 16; x++) {
      if (b.get(x, y) >>> 24) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => b.get(x + a, y + c) >>> 24)) out.pset(x, y, R.outline[0]);
    }
  return out;
}

const PROPS = {
  // the gravedigger's spade, left standing in the soil
  prop_spade: prop([
    "......xxxxx.....",
    "......w...W.....",
    "......wwwWW.....",
    "........w.......",
    "........w.......",
    "........w.......",
    "........W.......",
    "........w.......",
    "........w.......",
    "........w.......",
    "......tssSS.....",
    "......tssSS.....",
    "......tssSS.....",
    "......tssSS.....",
    "....ffessSeE....",
    "...feeeeeeeEE...",
    "..feeEeeeEeeEE..",
  ]),
  // a cloak, dropped where its wearer stood, once the voice has stopped
  prop_cloak: prop([
    ".....lll........",
    "...lljkkkl......",
    "..ljkKKKkkll....",
    ".lkkKKKKkljkkl..",
    ".kkkkKkkkkkKkkl.",
    "KkljkkKKkjlkkKkk",
    ".KKkkkKKKkkkKKK.",
  ]),
  // the lineman's boots, side by side
  prop_boots: prop([
    "...bbB...bbB....",
    "...bBB...bBB....",
    "...bBB...bBB....",
    "...bBB...bBB....",
    "...bBBB..bBBB...",
    "..bbBBB.bbBBB...",
    "..eeeee.eeeee...",
  ]),
  // the fishwife's basket on its side, the catch spilled out
  prop_basket: prop([
    "....xwwww.......",
    "...xwWwWww......",
    "..xWwWwWwWE.....",
    "..wwWwWwWEE.mm..",
    "..xWwWwWwEEmnnN.",
    "..wwWwWwWEE.nNmN",
    "...wWwWwWE.mm...",
    "....wwwWWmmnnNmN",
    "..........nnNN.N",
  ]),
  // dad's slippers, neatly together at the top of the boardwalk
  prop_slippers: prop([
    "....cc....cc....",
    "...cCCc..cCCc...",
    "...cCCc..cCCc...",
    "...ccCc..ccCc...",
    "...gGGg..gGGg...",
    "...gGGg..gGGg...",
    "....gg....gg....",
  ]),
};

module.exports = { PROPS };

if (require.main === module) {
  const { join } = require("node:path");
  P.save(
    P.sheet(Object.entries(PROPS).map(([name, buf]) => ({ buf, label: name.slice(5).toUpperCase(), scale: 6 })), { cols: 4, gap: 10 }),
    join(__dirname, "../../build/bible/props.png"),
  );
}
