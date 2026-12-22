// edith: the retired researcher. an old woman, sharp and kind: silver hair in a bun, round glasses,
// a rust scarf, a long olive wax coat over a brown skirt, marsh boots. dressed on the player's body.
const { RAMPS: R } = require("./palette.cjs");
const { dress, rows, hem } = require("./people.cjs");

const edith = dress({
  name: "edith",
  colours: {
    S: R.skin[1], s: R.skin[2], k: R.skin[3],
    H: R.bone[2], h: R.bone[3], j: R.bone[4],
    G: R.reed[0], g: R.reed[1], l: R.reed[2],
    L: R.reed[1], d: R.reed[1],
    B: R.wood[0], b: R.wood[1], c: R.wood[1],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
    N: R.stone[2],
    F: R.lantern[0], f: R.lantern[1],
  },
  heads: {
    front: rows(`
      ................ .......ooo...... ......ohjho.....
      .....oohhhoo.... ....ohhjjjho.... ...ohhjjjjhho... ...oHhjhhjhHo...
      ...ohHssssHho... ...oHssssssHo... ...oHjEssEjHo... ...osNNssNNso...
      ....oSssssSo.... ....ooFffFoo.... ...oofffFffoo...`),
    back: rows(`
      ................ .......ooo...... ......ohjho.....
      .....oHhhhHo.... ....ohoHHohho... ...ohhjjjjhho... ...ohhhjjhhho...
      ...ohHhhhhHho... ...oHhHhhHhHo... ...oHhHhhHhHo... ...ooHHhhHHoo...
      ....oSHHHHSo.... ....ooFffFoo.... ...oofffffFoo...`),
    side: rows(`
      ................ ....ooo......... ...ohjho........
      ...oHhhHoooo.... ....oHohjjjho... ...ohhhjjjjhho.. ..ohHhhjjhhhho..
      ..oHHhhhhhssho.. ...oHhhhhsssko.. ...ohHhNNsjEso.. ....oHhssNNsso..
      ....oHHSsSSo.... .....oFffFo..... .....offffFo....`),
  },
  draw(view, put, _frame, g) {
    // the coat, to below the knee and open at the front over the skirt
    hem(put, view, 20, 25, "g", { split: true, shade: "G" });
    if (view === "front") {
      // the scarf's end hangs down one side, and the coat buttons beside it
      for (const [x, y, ch] of [[9, 14, "f"], [10, 14, "F"], [9, 15, "f"], [10, 15, "F"], [9, 16, "F"]]) put(x, y, ch);
      for (let y = 15; y <= 19; y++) put(7, y, "G");
      for (const y of [16, 19]) put(6, y, "l");
    }
    // a seam and a half belt
    if (view === "back") {
      for (let y = 15; y <= 24; y++) put(8, y, "G");
      for (let x = 5; x <= 10; x++) put(x, 19, "G");
    }
    if (view === "side") {
      put(5, 14, "F");
      put(4, 15, "f");
      put(4, 16, "F");
      for (let y = 20; y <= 22; y++) for (let x = 6; x <= 8; x++) if ("Ss".includes(g[y][x])) g[y][x] = "g";
    }
  },
});

module.exports = { edith };
