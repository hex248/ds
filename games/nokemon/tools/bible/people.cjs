// the people: each is the player's 16x32 body (front, back and side, idle plus two steps each) dressed
// as someone else. a costume recolours the body's letters, swaps the head (rows 0 to 13 never move
// while walking) and draws its own things on top: hats, bags, nets. only the arms and legs move in a
// step, so things on the chest stay put.
const { P, RAMPS: R, out } = require("./palette.cjs");
const { all: body } = require("./player.cjs");

const W = 16;
const H = 32;
const VIEWS = ["front", "back", "side"];

// the player's letters, as the costumes recolour them
const PLAYER = {
  o: R.outline[0], E: R.outline[0],
  H: R.hair[0], h: R.hair[1], j: R.hair[2],
  S: R.skin[1], s: R.skin[2], k: R.skin[3],
  G: R.shirt[0], g: R.shirt[1], l: R.shirt[2],
  B: R.denim[0], b: R.denim[1], c: R.denim[2],
  R: R.shoe[0], r: R.shoe[1], w: R.shoe[2],
  L: R.leather[0], d: R.leather[1],
};

/**
 * dress the body: `colours` overrides letters (and adds new ones), `heads` replaces rows 0 to 13 of a
 * view, `rows` remaps letters from a row down (shorts, rolled sleeves), and `draw(view, put, frame)`
 * adds things on top. returns the nine grids, front, back and side, three frames each.
 */
function dress(costume) {
  const colours = { ...PLAYER, ...costume.colours };
  const frames = {};
  for (const view of VIEWS) {
    frames[view] = body[view].map((source, frame) => {
      const g = source.map((r) => [...r]);
      const head = costume.heads?.[view];
      for (const r of head ?? []) if (r.length !== W) throw new Error(`${costume.name} ${view}: "${r}" isn't ${W} wide`);
      if (head) head.forEach((r, y) => (g[y] = [...r]));
      for (const [from, map] of costume.rows?.[view] ?? [])
        for (let y = from; y < H; y++) g[y] = g[y].map((ch) => map[ch] ?? ch);
      const put = (x, y, ch, { under = false } = {}) => {
        if (x < 0 || x >= W || y < 0 || y >= H) return;
        if (under && g[y][x] !== ".") return;
        g[y][x] = ch;
      };
      costume.draw?.(view, put, frame, g);
      // a child: rows taken out of the body, and the whole figure dropped to stand on the same feet
      if (costume.shrink) {
        const kept = g.filter((_, y) => !costume.shrink.includes(y));
        return [...costume.shrink.map(() => Array(W).fill(".")), ...kept];
      }
      return g;
    });
  }
  const toBuf = (g) => {
    const b = new P.Buf(W, H);
    g.forEach((r, y) =>
      r.forEach((ch, x) => {
        if (ch === ".") return;
        if (colours[ch] === undefined) throw new Error(`${costume.name}: no colour for "${ch}"`);
        b.pset(x, y, colours[ch]);
      }),
    );
    return b;
  };
  const bufs = Object.fromEntries(VIEWS.map((v) => [v, frames[v].map(toBuf)]));
  return { name: costume.name, ...bufs };
}

const rows = (text) => text.trim().split(/\s+/);

/**
 * a skirt or the tail of a long coat: from row `top` to `bottom`, flaring a pixel every few rows,
 * outlined; `split` draws the coat's opening down the middle
 */
function hem(put, view, top, bottom, ch, { split = false, shade = ch } = {}) {
  const [l, r] = view === "side" ? [4, 11] : [4, 11];
  for (let y = top; y <= bottom; y++) {
    const flare = Math.floor((y - top) / 3);
    for (let x = l - flare; x <= r + flare; x++) {
      const edge = x === l - flare || x === r + flare || y === bottom;
      const middle = split && view === "front" && y > top && (x === 7 || x === 8);
      put(x, y, edge ? "o" : middle ? (x === 7 ? "o" : shade) : x < l + 2 ? shade : ch);
    }
  }
}

// --- alma, the birdwatcher: an olive bucket hat and anorak, binoculars on her chest -------------
const alma = dress({
  name: "birdwatcher",
  colours: {
    S: R.skin[0], s: R.skin[1], k: R.skin[2],
    A: R.reed[0], a: R.reed[1], q: R.reed[2],
    H: R.wood[1], h: R.wood[2], j: R.wood[3],
    G: R.reed[0], g: R.reed[1], l: R.reed[2],
    L: R.reed[1], d: R.reed[1],
    B: R.earth[1], b: R.earth[2], c: R.earth[3],
    R: R.wood[0], r: R.wood[1], w: R.earth[1],
    N: R.outline[0], n: R.stone[3],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaqqaaao... ...oAaaaaaaAo...
      .oAAAAAAAAAAAAo. ...oHssssssHo... ...oHEksskEHo... ...ohsSssssSho..
      ..oHoSssssSoHo.. ..oHHoSSSSoHHo.. ..oHoggSSggoHo..`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaqqaaao... ...oAaaaaaaAo...
      .oAAAAAAAAAAAAo. ..ohhhhhhhhhho.. ..ohhhhjjhhhho.. ..oHhhhjjhhhHo..
      ..oHHhhjjhhHHo.. ...oHHhjjhHHo... ...ooggjjggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....oaqqqqo....
      ....oaaqqqqao... ....oAaaaaaAo... ..ooAAAAAAAAAAo. ...oHhhhhsssso..
      ...oHhhhSsssko.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put) {
    if (view === "front") {
      // the strap round her neck, and the binoculars hanging from it
      for (const [x, y] of [[5, 14], [6, 15], [10, 14], [9, 15]]) put(x, y, "N");
      for (let x = 6; x <= 9; x++) {
        put(x, 16, "N");
        put(x, 17, x === 6 || x === 9 ? "n" : "N");
      }
    }
    // her plait, down her back
    if (view === "back") for (let y = 14; y <= 17; y++) put(y % 2 ? 7 : 8, y, y === 17 ? "H" : "j");
    if (view === "side") {
      for (let y = 11; y <= 17; y++) {
        put(2, y, "o");
        put(3, y, y === 17 ? "H" : y % 2 ? "j" : "h");
      }
      put(3, 18, "o");
      put(11, 16, "N");
      put(12, 16, "N");
      put(11, 17, "N");
      put(12, 17, "n");
    }
  },
});

// --- wren, the moth catcher: a kid in a jumper, shorts and wellies, with a net held up -----------
const wren = dress({
  name: "moth_catcher",
  colours: {
    H: R.earth[2], h: R.earth[3], j: R.earth[4],
    G: R.slate[1], g: R.slate[2], l: R.slate[3],
    L: R.slate[2], d: R.slate[2],
    B: R.earth[1], b: R.earth[2], c: R.earth[3],
    R: R.marsh[0], r: R.marsh[1], w: R.marsh[0],
    P: R.earth[1], m: R.bone[2], M: R.bone[3],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjjho.... ...ohhjjjjhho... ...oHhhjjhhHo...
      ...oHhhhhhhHo... ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjjho.... ...ohhjjjjhho... ...oHhhjjhhHo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHhhhhhhHo... ...ohHhhhhHho...
      ....oHhhhhHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjjo....
      ....ohhjjjjho... ...ohhhhjjjhho.. ..ohHhhhhhhhho.. ..oHHhhhhhhhho..
      ...oHhhhhssssko. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  // shorts: bare knees below the hem
  rows: {
    front: [[24, { B: "S", b: "s", c: "s" }]],
    back: [[24, { B: "S", b: "s", c: "s" }]],
    side: [[25, { B: "S", b: "s", c: "s" }]],
  },
  draw(view, put) {
    // the net, held up in one hand: a pole, a hoop and a bag of mesh
    const net = (x, top) => {
      const hoop = [".ooo.", "omMmo", "oMmMo", "omMmo", ".ooo."];
      hoop.forEach((r, dy) => [...r].forEach((ch, dx) => ch !== "." && put(x - 2 + dx, top + dy, ch)));
      for (let y = top + 5; y <= 20; y++) put(x, y, "P", { under: true });
    };
    if (view === "front") net(1, 4);
    if (view === "back") net(14, 4);
    if (view === "side") net(14, 4);
  },
});

// --- hal, the rambler: a flat cap and a grey beard, a waterproof and a big rucksack ---------------
const hal = dress({
  name: "rambler",
  colours: {
    S: R.skin[1], s: R.skin[2], k: R.skin[3],
    A: R.earth[1], a: R.earth[2], q: R.earth[3],
    H: R.stone[2], h: R.stone[3], j: R.stone[4],
    G: R.water[1], g: R.water[2], l: R.water[3],
    L: R.earth[1], d: R.earth[2],
    B: R.stone[1], b: R.stone[2], c: R.stone[3],
    R: R.earth[1], r: R.earth[2], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaaaaaao... ..oAAAAAAAAAAo..
      ...oHssssssHo... ...oHEksskEHo... ...osSshhsSso... ....oSshhsSo....
      .....ohhhho..... ...ooLggggLoo...`),
    back: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaaaaaao... ...oAAAAAAAAo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...ohHhhhhHho... ....oHhhhhHo....
      ...ooAAAAAAoo... ..oAaaaaaaaaAo..`),
    side: rows(`
      ................ ................ ................ ......ooooo.....
      .....oaqqqqo.... ....oaaaaaaao... ....oAAAAAAAAAo. ...oHhhhhssso...
      ...oHhhhSsssko.. ...ohHhhSssEso.. ....oHhhssshho.. ....oHHSsshho...
      .....oohhhoo.... .....ooSSSo.....`),
  },
  draw(view, put) {
    if (view === "front")
      // the rucksack's shoulder straps
      for (let y = 14; y <= 19; y++) {
        put(5, y, "L");
        put(10, y, "L");
      }
    if (view === "back") {
      // the rucksack: a bedroll on top, pockets, a buckle
      for (let y = 14; y <= 21; y++)
        for (let x = 3; x <= 12; x++) {
          const edge = x === 3 || x === 12 || y === 21;
          put(x, y, edge ? "o" : y === 17 ? "A" : x === 4 ? "q" : y < 17 ? "a" : x === 11 ? "A" : "a");
        }
      put(7, 18, "q");
      put(8, 18, "q");
    }
    if (view === "side")
      // the rucksack on his back
      for (let y = 12; y <= 21; y++)
        for (let x = 1; x <= 5; x++) {
          const edge = x === 1 || y === 12 || y === 21 || (x === 5 && y < 14);
          if (x === 5 && y >= 14) continue;
          put(x, y, edge ? "o" : y === 13 ? "q" : y === 16 ? "A" : x === 2 ? "q" : "a");
        }
  },
});

// --- the lineworkers (pell, rhys and nell): a hard hat, a hi-vis vest over navy overalls ---------
const lineworker = dress({
  name: "lineworker",
  colours: {
    k: R.skin[2],
    A: R.bone[2], a: R.bone[3], q: R.bone[4],
    H: R.hair[0], h: R.hair[1],
    G: R.lantern[0], g: R.lantern[1], l: R.lantern[2],
    L: R.lantern[1], d: R.lantern[1],
    B: R.denim[0], b: R.denim[1], c: R.denim[1],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
    T: R.wood[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      ................ ....oaqqqqao.... ...oaaqqqqaao... ...oaaaaaaaao...
      ..oAAAAAAAAAAo.. ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaqqaaao... ...oaaaaaaaao...
      ..oAAAAAAAAAAo.. ...oHhhhhhhHo... ...oHhhhhhhHo... ...ohHhhhhHho...
      ....oHhhhhHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....oaqqqqo....
      ....oaaaqqqao... ....oaaaaaaao... ...oAAAAAAAAAoo. ...oHhhhhsssso..
      ...oHhhhhsssko.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    // navy sleeves under the vest
    if (view !== "side")
      for (let y = 14; y <= 22; y++)
        for (const x of [0, 1, 2, 3, 12, 13, 14, 15]) {
          if (g[y][x] === "G") g[y][x] = "B";
          else if (g[y][x] === "g" || g[y][x] === "l") g[y][x] = "b";
        }
    // the vest's reflective stripe, and the tool belt
    const stripe = view === "side" ? [5, 10] : [4, 11];
    for (let x = stripe[0]; x <= stripe[1]; x++) {
      if ("Ggl".includes(g[18][x])) put(x, 18, "q");
      if (view !== "side" && "Ggl".includes(g[15][x]) && view === "back") put(x, 15, "q");
      if ("BbcLd".includes(g[20][x])) put(x, 20, "T");
    }
    if (view === "front") put(7, 20, "q");
  },
});

// --- lizzy, wirefield's leader: a pale bob, goggles up, a boiler suit and a coil of cable ---------
const lizzy = dress({
  name: "lizzy",
  colours: {
    H: R.bone[2], h: R.bone[3], j: R.bone[4],
    G: R.slate[1], g: R.slate[2], l: R.slate[3],
    B: R.slate[1], b: R.slate[2], c: R.slate[3],
    L: R.night[1], d: R.lantern[1],
    N: R.night[1], n: R.lantern[3],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      ....oooooooo.... ...ohhhjjhhho... ..ohhhjjjjhhho.. ..oNNnnNNnnNNo..
      ..ohHhhhhhhHho.. ..ohHssssssHho.. ..ohHEksskEHho.. ..ohHSssssSHho..
      ..ohoSssssSoho.. ...oooSSSSooo... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      ....oooooooo.... ...ohhhjjhhho... ..ohhhjjjjhhho.. ..oNNNNNNNNNNo..
      ..ohhhhjjhhhho.. ..oHhhHhhHhhHo.. ..oHhHhhhhHhHo.. ..oHHhHhhHhHHo..
      ..ooHHhHHhHHoo.. ...oooSSSSooo... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......oooooo.... .....ohhhjjhho..
      ....ohhhjjjjhho. ...ohhhhjjjhhho. ...oNNNNNNNnnNo. ..oHHhhhhhsssko.
      ..oHhHhhhSsssko. ..oHhHhHSssEso.. ..oHHhHhssssso.. ..oHHhHoSSSo....
      ...ooooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put) {
    // the coil of cable at her hip, on the strap
    if (view === "front")
      for (const [x, y, ch] of [[9, 19, "N"], [10, 19, "d"], [11, 19, "N"], [9, 20, "d"], [11, 20, "d"], [10, 21, "N"]])
        put(x, y, ch);
  },
});

// --- the player's father: neat dark hair, stubble, a warm knit jumper -----------------------------
const father = dress({
  name: "father",
  colours: {
    G: R.wood[1], g: R.wood[2], l: R.wood[3],
    L: R.wood[2], d: R.wood[2],
    B: R.stone[1], b: R.stone[2], c: R.stone[3],
    R: R.earth[0], r: R.earth[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhhjjho.... ...ohhhhjjhho... ...oHhhhhhhHo...
      ...oHhhhhhhHo... ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSSssSSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhhjjho.... ...ohhhhjjhho... ...oHhhhhhhHo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo...
      ....oHHHHHHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjho....
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohHhhhhhhhho.. ..oHHhhhhhssho..
      ...oHhhhhsssko.. ...ohHhhSssEso.. ....oHhhSSssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put) {
    // the jumper's ribbed hem and cuffs
    if (view !== "side") for (let x = 4; x <= 11; x++) put(x, 19, "G");
  },
});

// --- the villager: an older woman in a headscarf, a cardigan and a long skirt ---------------------
const villager = dress({
  name: "villager",
  colours: {
    A: R.marsh[1], a: R.marsh[2], q: R.marsh[3],
    H: R.stone[3], h: R.stone[3],
    G: R.earth[1], g: R.earth[2], l: R.earth[3],
    L: R.earth[2], d: R.earth[2],
    B: R.night[1], b: R.night[2], c: R.night[2],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaqqqqaao... ...oAaaaaaaAo...
      ...oAhhhhhhAo... ...oAssssssAo... ...oAEksskEAo... ...oASssssSAo...
      ....oSssssSo.... .....oaaaao..... ...ooggaaggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaqqqqaao... ...oAaaaaaaAo...
      ...oAaaaaaaAo... ...oAaaaaaaAo... ...oAaaqqaaAo... ...oAaaaaaaAo...
      ....oAaaaaAo.... .....oaaaao..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....oaqqqqo....
      ....oaaqqqqao... ...oAaaaaaaaao.. ..oAaaaaaaahho.. ..oAaaaaahssso..
      ...oAaaaasssko.. ...oAaaaSssEso.. ....oAaasssssso. ....oAaaaSSso...
      .....oaaaaoo.... .....ooaaao.....`),
  },
  draw(view, put) {
    hem(put, view, 20, 26, "b", { shade: "B" });
  },
});

// --- the clerk: a side parting, a moustache and a shop apron over a blue shirt --------------------
const clerk = dress({
  name: "clerk",
  colours: {
    H: R.earth[1], h: R.earth[2], j: R.earth[3],
    G: R.water[1], g: R.water[2], l: R.water[2],
    L: R.water[2], d: R.water[2],
    A: R.bone[2], q: R.bone[3],
    B: R.night[1], b: R.night[2], c: R.night[2],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oHhhjjjho... ...oHhhhjjjhho.. ...oHhhhhhhhHo..
      ...oHHhhhhhhHo.. ...oHssssssHo... ...oHEksskEHo... ...osSsHHsSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhhjjho.... ...ohhhjjjhho... ...oHhhhhhhHo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo...
      ....oHHHHHHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjjo....
      ....ohhhjjjjo... ...ohhhhhjjjho.. ..ohHhhhhhhhho.. ..oHHhhhhhssho..
      ...oHhhhhsssko.. ...ohHhhSssEso.. ....oHhhsssHHo.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put) {
    if (view === "front") {
      // the apron: a bib on two straps, then down to the knees
      put(6, 13, "A");
      put(9, 13, "A");
      put(6, 14, "A");
      put(9, 14, "A");
      for (let y = 15; y <= 24; y++)
        for (let x = y < 20 ? 6 : 5; x <= (y < 20 ? 9 : 10); x++) put(x, y, y === 24 || x === 5 || x === 6 ? "A" : "q");
    }
    // its strings, tied at the back
    if (view === "back") for (const [x, y] of [[6, 20], [7, 20], [8, 20], [9, 20], [7, 21], [8, 22]]) put(x, y, "q");
    if (view === "side") for (let y = 15; y <= 24; y++) put(11, y, y === 24 ? "A" : "q");
  },
});

// --- the guard: a peaked cap with a brass badge, a long navy greatcoat with brass buttons ----------
const guard = dress({
  name: "guard",
  colours: {
    A: R.night[1], a: R.night[2], q: R.lantern[2],
    H: R.hair[0], h: R.hair[1],
    G: R.night[1], g: R.night[2], l: R.night[3],
    L: R.night[2], d: R.night[2],
    B: R.night[1], b: R.night[2], c: R.night[2],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      ....oooooooo.... ...oaaaaaaaao... ...oaaaqqaaao... ...oAAAAAAAAo...
      ..oAAAAAAAAAAo.. ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      ....oooooooo.... ...oaaaaaaaao... ...oaaaaaaaao... ...oAAAAAAAAo...
      ...oAAAAAAAAo... ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo...
      ....oHHHHHHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ .....oooooo..... ....oaaaaaao....
      ....oaaaaaqo.... ....oAAAAAAAoo.. ...oAAAAAAAAAAo. ...oHhhhhhssso..
      ...oHhhhhsssko.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put) {
    hem(put, view, 20, 25, "g", { split: true, shade: "G" });
    if (view === "front") for (const y of [15, 17, 19]) put(7, y, "q");
  },
});

// --- the lineman (and hollowmere's south gate): a ribbed beanie, a work jacket and jeans ----------
const townsfolkA = dress({
  name: "townsfolk_a",
  colours: {
    S: R.skin[0], s: R.skin[1], k: R.skin[2],
    A: R.water[1], a: R.water[2], q: R.water[3],
    H: R.hair[0], h: R.hair[0],
    G: R.earth[1], g: R.earth[2], l: R.earth[3],
    L: R.earth[2], d: R.earth[2],
    c: R.denim[1],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oaaqaqaaao... ...oAAAAAAAAo...
      ...oAAAAAAAAo... ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oaaqaqaaao... ...oAAAAAAAAo...
      ...oAAAAAAAAo... ...oHhhhhhhHo... ...oHhhhhhhHo... ...ohHhhhhHho...
      ....oHhhhhHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....oaqaqao....
      ....oaqaqaqao... ...oAAAAAAAAo... ...oAAAAAAAAAo.. ...oHhhhhhssso..
      ...oHhhhhsssko.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put) {
    // the jacket's zip
    if (view === "front") for (let y = 14; y <= 19; y++) put(7, y, "G");
  },
});

// --- the listener (and the gym's guide): long hair, headphones on, a green cardigan --------------
const townsfolkB = dress({
  name: "townsfolk_b",
  colours: {
    G: R.marsh[1], g: R.marsh[2], l: R.marsh[3],
    L: R.marsh[2], d: R.marsh[2],
    N: R.night[1], n: R.stone[2],
    B: R.stone[1], b: R.stone[2], c: R.stone[2],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oNNNNNNo.... ...oNhhjjhhNo... ..oNhhhhhhhhNo..
      ..oNHhhhhhhHNo.. ..onHssssssHno.. ..onHEksskEHno.. ...oHSssssSHo...
      ..oHoSssssSoHo.. ..oHHoSSSSoHHo.. ..oHoggSSggoHo..`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oNNNNNNo.... ...oNhhjjhhNo... ..oNhhhhhhhhNo..
      ..oNhhhhhhhhNo.. ..onHhhhhhhHno.. ..onHhhhhhhHno.. ..oHHhhhhhhHHo..
      ..oHHhhhhhhHHo.. ...oHHhhhhHHo... ...ooHggggHoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....oNNNNo.....
      ....ohhNjjjho... ...ohhhNhjjhho.. ..ohhhhNhhhhho.. ..oHHhhnnhssho..
      ...oHhhnnsssko.. ...ohHhnnSsEso.. ...oHHhhhsssso.. ...oHHHhhSSso...
      ...oHHHooSSSo... ....oHooSSSo....`),
  },
});

// --- the child (and the shopper): pigtails, a striped top and dungarees, a head shorter ----------
const townsfolkC = dress({
  name: "townsfolk_c",
  colours: {
    G: R.earth[2], g: R.bone[3], l: R.bone[3],
    L: R.denim[0], d: R.denim[0],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  shrink: [16, 17, 23],
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjhhho... ...oHhhhhhhHo...
      .ohoHhhhhhhHoho. .ohoHssssssHoho. ..ooHEksskEHoo.. ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjhhho... ...oHhhhhhhHo...
      .ohoHhhjjhhHoho. .ohoHhhhhhhHoho. ..ooHhhhhhhHoo.. ...oHHhhhhHHo...
      ....oHHHHHHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjho....
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohHhhhhhhhho.. .ohoHhhhhssho...
      .ohoHhhhhsssko.. ..oohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    // stripes across the top, then the dungarees' bib and straps over it
    for (let y = 13; y <= 21; y++) for (let x = 0; x < W; x++) if ("Ggl".includes(g[y][x])) g[y][x] = y % 2 ? "g" : "G";
    if (view === "front") {
      for (let y = 13; y <= 15; y++) {
        put(5, y, "B");
        put(10, y, "B");
      }
      for (let y = 16; y <= 19; y++) for (let x = 5; x <= 10; x++) put(x, y, x === 5 ? "B" : "b");
    }
    if (view === "back") for (const [x, y] of [[5, 13], [6, 14], [7, 15], [8, 15], [9, 14], [10, 13], [7, 16], [8, 16]]) put(x, y, "B");
  },
});

// --- the walker: an old man, bald, white at the sides, a long coat and a scarf -------------------
const townsfolkD = dress({
  name: "townsfolk_d",
  colours: {
    H: R.bone[3], h: R.bone[4],
    G: R.wood[1], g: R.wood[2], l: R.wood[3],
    L: R.wood[2], d: R.wood[2],
    M: R.marsh[2], m: R.marsh[3],
    B: R.stone[1], b: R.stone[2], c: R.stone[2],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oSkkkkSo.... ...oSskkkksSo... ...oHssssssHo...
      ...oHssssssHo... ...oHhhsshhHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooMMmmMMoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oSkkkkSo.... ...oSskkkksSo... ...oSssssssSo...
      ...oSssssssSo... ...oHSssssSHo... ...oHhhhhhhHo... ....oHhhhhHo....
      .....oSSSSo..... .....oSSSSo..... ...ooMMMMMMoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....oSkkkko....
      ....oSskkkkso... ...oSssskkksso.. ..oSssssssssso.. ..oHHhhsssssso..
      ...oHhhhssssko.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooMMMo.....`),
  },
  draw(view, put) {
    hem(put, view, 20, 24, "g", { split: true, shade: "G" });
    // the scarf's end, hanging down the front
    if (view === "front") for (let y = 14; y <= 17; y++) put(9, y, y % 2 ? "m" : "M");
  },
});

const PEOPLE = [alma, wren, hal, lineworker, lizzy, father, villager, clerk, guard, townsfolkA, townsfolkB, townsfolkC, townsfolkD];
module.exports = { PEOPLE, dress };

if (require.main === module) {
  const groups = { route1: PEOPLE.slice(0, 3), gym: PEOPLE.slice(3, 5), town: PEOPLE.slice(5) };
  for (const [group, people] of Object.entries(groups)) sheet(group, people);
}

function sheet(group, people) {
  const { all: player, toBuf } = require("./player.cjs");
  const frames = (p) => [...p.front, ...p.back, ...p.side];
  const items = [];
  const you = { name: "player", front: player.front.map(toBuf), back: player.back.map(toBuf), side: player.side.map(toBuf) };
  const shown = [you, ...people];
  for (const p of shown) {
    const row = new P.Buf(9 * 18, 34);
    frames(p).forEach((b, i) => {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b.get(x, y) >>> 24) row.pset(i * 18 + x + 1, y + 1, b.get(x, y));
    });
    items.push({ buf: row, label: p.name.toUpperCase().replace("_", " "), scale: 5 });
    if (p !== you) console.log(p.name, "colours:", P.colorCount(p.front[0]).length, P.colorCount(p.side[0]).length);
  }
  // at 1x, standing in the grass, as in the game: front, side, back
  const field = new P.Buf(shown.length * 22 + 6, 40);
  field.rect(0, 0, field.w, field.h, R.marsh[2]);
  shown.forEach((p, i) => {
    const b = [p.front[0], p.side[0], p.back[0]][i % 3];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b.get(x, y) >>> 24) field.pset(4 + i * 22 + x, 4 + y, b.get(x, y));
  });
  items.push({ buf: field, label: "1X", scale: 1 });
  items.push({ buf: field, label: "2X", scale: 2 });
  P.save(P.sheet(items, { cols: 1, gap: 10 }), out(`people-${group}.png`));

  // walking, all four ways: idle, a, idle, b
  const walk = [];
  for (const view of ["front", "side", "back"])
    for (const f of [0, 1, 0, 2]) {
      const g = new P.Buf(shown.length * 20, 36);
      g.rect(0, 0, g.w, g.h, R.marsh[2]);
      shown.forEach((p, i) => {
        const b = p[view][f];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (b.get(x, y) >>> 24) g.pset(2 + i * 20 + x, 2 + y, b.get(x, y));
      });
      walk.push(g);
    }
  require("node:fs").writeFileSync(out(`people-${group}-walk.gif`), P.gif(walk, { delay: 140, scale: 5 }));
}
