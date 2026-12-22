// the people: each is the player's 16x32 body (front, back and side, idle plus two steps each) dressed
// as someone else. a costume recolours the body's letters, swaps the head (rows 0 to 13 never move
// while walking) and draws its own things on top: hats, bags, nets. only the arms and legs move in a
// step, so things on the chest stay put.
const { P, RAMPS: R, out } = require("./palette.cjs");
const { all: body, carrying } = require("./player.cjs");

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
 * adds things on top. `holds` lists the hands with something in them ("left", "right", as seen from in
 * front), which stay still while the rest of the body walks. returns the nine grids, front, back and side, three frames each.
 */
function dress(costume) {
  const colours = { ...PLAYER, ...costume.colours };
  const frames = {};
  for (const view of VIEWS) {
    const holds = costume.holds ?? [];
    frames[view] = (view === "side" && holds.length ? carrying : body[view]).map((source, frame) => {
      const g = source.map((r) => [...r]);
      if (view !== "side")
        for (const hand of holds) {
          const x0 = (hand === "left") === (view === "front") ? 0 : 12;
          for (let y = 15; y <= 21; y++) for (let x = x0; x < x0 + 4; x++) g[y][x] = body[view][0][y][x];
        }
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
  holds: ["left"],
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

// --- milestone 6 ----------------------------------------------------------------------------------

/** a small picture stamped at (x, y): its rows are letters, "." left alone */
function stamp(put, x, y, pattern, opt) {
  pattern.forEach((r, dy) => [...r].forEach((ch, dx) => ch !== "." && put(x + dx, y + dy, ch, opt)));
}

/** the player's wristband (his shoe colour) recoloured: bare wrists, cuffs or gloves */
function wrists(g, ch) {
  for (let y = 14; y <= 21; y++) for (let x = 0; x < W; x++) if (g[y][x] === "r") g[y][x] = ch;
}

/** the player's chest strap recoloured row by row: `top` above row `split`, `bottom` from it */
function strap(g, top, bottom = top, split = 20) {
  for (let y = 13; y <= 21; y++) for (let x = 0; x < W; x++) if (g[y][x] === "L" || g[y][x] === "d") g[y][x] = y < split ? top : bottom;
}

/** a straight line of one letter, from (x0, y0) to (x1, y1) */
function line(put, x0, y0, x1, y1, ch, opt) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) put(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), ch, opt);
}

// --- the peat cutter (route 2): a tweed flat cap, a cream shirt with the sleeves rolled, black
// chest waders on braces, and the long turf spade over his shoulder -------------------------------
const peatCutter = dress({
  name: "peat_cutter",
  holds: ["right"],
  colours: {
    A: R.reed[1], a: R.reed[2], q: R.reed[3],
    H: R.hair[0], h: R.hair[1],
    G: R.bone[2], g: R.bone[3], l: R.bone[3],
    B: R.stone[1], b: R.stone[2], c: R.stone[3],
    R: R.stone[1], r: R.stone[2], w: R.stone[1],
    P: R.wood[2], N: R.stone[1], n: R.stone[3],
  },
  heads: {
    front: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oaqaaqaaao... ..oAAAAAAAAAAo..
      ...oHssssssHo... ...oHEksskEHo... ...oHSssssSHo... ....oSssssSo....
      .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oaqaaqaaao... ...oAAAAAAAAo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo... ....oHHHHHHo....
      .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ................ ......ooooo.....
      .....oaqaqo..... ....oaqaaqaao... ....oAAAAAAAAAo. ...oHhhhhssso...
      ...oHhhhSsssko.. ...ohHhSSssEso.. ....oHhSssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "s");
    strap(g, "g", "b");
    // the turf spade: a long narrow blade with a wing, its shaft over his shoulder
    const blade = [".oo.", "onNo", "onNo", "onNNo", "onNo", ".oo."];
    if (view === "front") {
      line(put, 13, 6, 13, 13, "P", { under: true });
      stamp(put, 12, 0, blade, { under: true });
    }
    if (view === "back") {
      line(put, 2, 6, 2, 14, "P");
      stamp(put, 1, 0, blade.map((r) => [...r.padEnd(5, ".")].reverse().join("")));
    }
    if (view !== "side") {
      // the waders' bib and its braces over the shirt
      const [l, r] = [5, 10];
      for (const x of [l, r]) for (let y = 14; y <= 15; y++) put(x, y, "B");
      for (let y = 16; y <= 19; y++) for (let x = l; x <= r; x++) put(x, y, y === 16 || x === r ? "B" : x === l ? "c" : "b");
    } else {
      for (let y = 16; y <= 21; y++) for (let x = 5; x <= 10; x++) if ("Ggl".includes(g[y][x])) put(x, y, x === 5 ? "B" : "b");
      put(8, 14, "B");
      put(8, 15, "B");
      line(put, 9, 18, 6, 12, "P");
      line(put, 5, 11, 3, 7, "P", { under: true });
      stamp(put, 0, 1, ["..oo.", ".onNo", "onNo.", "onNo.", "oNo..", ".o..."], { under: true });
    }
  },
});

// --- the hedger (route 2): dark hair in a bun, a rust jumper, grey work trousers, tan leather
// gauntlets and a billhook -----------------------------------------------------------------------
const hedger = dress({
  name: "hedger",
  holds: ["left"],
  colours: {
    H: R.hair[0], h: R.hair[1], j: R.hair[1],
    G: R.marsh[1], g: R.marsh[2], l: R.marsh[3],
    B: R.stone[1], b: R.stone[2], c: R.stone[2],
    R: R.stone[1], r: R.stone[2], w: R.outline[0],
    Y: R.earth[3], y: R.earth[4], P: R.earth[2],
    N: R.stone[2], n: R.stone[4],
  },
  heads: {
    front: rows(`
      ................ ......oooo...... .....ohjjho..... .....oHhhHo.....
      ....ohhjjhho.... ...ohhhhjjhho... ...oHhhhhhhHo... ...oHhhsshhHo...
      ...oHssssssHo... ...oHEksskEHo... ...osSssssSso... ....oSssssSo....
      .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ......oooo...... .....ohjjho..... .....oHhhHo.....
      ....ohhjjhho.... ...ohhhhjjhho... ...oHhhjhhhHo... ...oHhhjhhhHo...
      ...oHhhhjhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo... ....oHHHHHHo....
      .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ....ooo......... ...ohjhoooo..... ...oHhohhjjho...
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohHhhhhhhhho.. ..oHHhhhhhssho..
      ...oHhhhhsssko.. ...ohHhhSssEso.. ....oHhhSSssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "y");
    strap(g, "g", "b");
    // the gauntlets, wrist to fingertip
    for (let y = 17; y <= 21; y++)
      for (let x = 0; x < W; x++) if ("Ss".includes(g[y][x])) g[y][x] = g[y][x] === "S" ? "Y" : "y";
    // the billhook, held up: a wooden handle in the fist, a broad steel blade with a light edge,
    // its tip hooked over
    const hook = [".oooo.", "oNNNNo", "oNnooNo", "oNno.o.", "oNno...", "oNno...", "oNno...", ".oPo...", "..P....", "..P....", "..P...."];
    const flip = (rows) => rows.map((r) => [...r.padEnd(7, ".")].reverse().join(""));
    if (view === "front") stamp(put, 0, 6 - (frame === 2 ? 1 : 0), hook);
    if (view === "back") stamp(put, 9, 6 - (frame === 1 ? 1 : 0), flip(hook));
    if (view === "side") {
      // hanging from the hand, the hook forward at the bottom
      const ax = 7 + [0, -1, 1][frame];
      stamp(put, ax - 1, 21, ["..P..", ".oPo.", "onNo.", "onNo.", "onNo.", "onNoo", "onNNNo", ".oooo."]);
    }
  },
});

// --- the acolyte (willow's gym): a black bob, a pale chapel robe to the ankles with a cord belt and
// its hood down, and a long brass candle snuffer held up like a staff -------------------------------
const acolyte = dress({
  name: "acolyte",
  holds: ["right"],
  colours: {
    S: R.skin[2], s: R.skin[3], k: R.bone[4],
    H: R.slate[1], h: R.stone[1], j: R.stone[2],
    G: R.bone[2], g: R.bone[3], l: R.bone[4],
    B: R.bone[2], b: R.bone[3], c: R.bone[4],
    L: R.bone[3], d: R.bone[3],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
    K: R.earth[2], P: R.bone[1], p: R.bone[1],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      ....oooooooo.... ...ohhhjjhhho... ..ohhhjjjjhhho.. ..ohhhhhhhhhho..
      ..ohHhhhhhhHho.. ..ohHssssssHho.. ..ohHEksskEHho.. ..ohHSssssSHho..
      ..ohoSssssSoho.. ...oooSSSSooo... ...ooGgSSgGoo...`),
    back: rows(`
      ................ ................ ................
      ....oooooooo.... ...ohhhjjhhho... ..ohhhjjjjhhho.. ..ohhhhjjhhhho..
      ..ohhhhjjhhhho.. ..oHhhHhhHhhHo.. ..oHhHhhhhHhHo.. ..oHHhHhhHhHHo..
      ..ooHHhHHhHHoo.. ...oooSSSSooo... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......oooooo.... .....ohhhjjhho..
      ....ohhhjjjjhho. ...ohhhhjjjhhho. ..ohhhhhhhhhhho. ..oHHhhhhhsssko.
      ..oHhHhhhSsssko. ..oHhHhHSssEso.. ..oHHhHhssssso.. ..oHHhHoSSSo....
      ...ooooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "g");
    // the robe's sleeves run to the wrist
    for (let y = 17; y <= 19; y++) for (let x = 0; x < W; x++) if ((x < 4 || x > 11) && "Ss".includes(g[y][x]) && y < 19) g[y][x] = g[y][x] === "S" ? "G" : "g";
    hem(put, view, 20, 27, "g", { shade: "G" });
    // the cord belt, its end hanging
    for (let x = 4; x <= 11; x++) if ("GglBbc".includes(g[20][x])) put(x, 20, "K");
    if (view === "front") put(9, 21, "K"), put(9, 22, "K");
    // the hood, down on her back
    if (view === "back") stamp(put, 5, 13, ["oGGGGo", "oGggGo", ".oGGo."]);
    if (view === "side") stamp(put, 3, 13, ["oGo", "oGgo", ".oGo"]);
    // the snuffer: a long brass rod, a little bell-shaped cup at the top
    const cup = [".o.", "oPo", "oPpo"];
    if (view === "front") {
      stamp(put, 13, 4, cup);
      line(put, 14, 7, 14, 24, "p", { under: true });
      line(put, 14, 17, 14, 18, "p");
    }
    if (view === "back") {
      stamp(put, 0, 4, cup);
      line(put, 1, 7, 1, 24, "p", { under: true });
    }
    if (view === "side") {
      const ax = 7 + [0, -1, 1][frame];
      stamp(put, 12, 3, cup);
      line(put, 13, 6, 13, 13, "p");
      line(put, 12, 14, ax + 2, 20, "p");
    }
  },
});

// --- the gravedigger (gravenhurst, route 3): a slouch hat, a gaunt face with grey stubble, a long
// charcoal coat, mud to the shins; a spade planted beside him and a lantern held low ----------------
const gravedigger = dress({
  name: "gravedigger",
  holds: ["left", "right"],
  colours: {
    S: R.skin[1], s: R.skin[2], k: R.skin[2],
    A: R.earth[1], a: R.earth[2], q: R.earth[3],
    H: R.stone[2], h: R.stone[3], n: R.stone[3],
    G: R.stone[1], g: R.stone[2], l: R.stone[3],
    L: R.stone[2], d: R.stone[2],
    B: R.stone[1], b: R.stone[1], c: R.stone[2],
    R: R.earth[1], r: R.earth[2], w: R.outline[0],
    M: R.earth[2], P: R.earth[1], N: R.stone[3], m: R.stone[4],
    Y: R.lantern[2], y: R.lantern[4],
  },
  heads: {
    front: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaaqqaao.... ...oaaaaaaaao... .oAAAAAAAAAAAAo.
      ..ooSSSSSSSSoo.. ...oSEksskESo... ...osSssssSso... ....oSnssnSo....
      .....onnnno..... ...ooggnnggoo...`),
    back: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaaqqaao.... ...oaaaaaaaao... .oAAAAAAAAAAAAo.
      ...oHHHHHHHHo... ...oHhhhhhhHo... ...oHhhhhhhHo... ....oHhhhhHo....
      .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ................ ................
      ......ooooo..... .....oaaqqao.... ....oaaaaaaao... .ooAAAAAAAAAAAoo
      ...oHhhSSSSSSo.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHnnnnno...
      .....oonnnoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    // his coat, to the knee
    hem(put, view, 20, 24, "g", { split: true, shade: "G" });
    // mud splashed up the trousers and boots
    for (let y = 25; y <= 27; y++) for (let x = 0; x < W; x++) if ("Bbc".includes(g[y][x]) && (x + y) % 2 === 0) g[y][x] = "M";
    const spade = ["ooo", "oPo", ".P.", ".P.", ".P.", ".P.", ".P.", ".P.", ".P.", ".P.", ".P.", "oNo", "oNmo", "oNmo", "oNmo", ".oo."];
    const lantern = ["..o..", ".oAo.", "oAYAo", "oYyYo", "oYyYo", "oAAAo", ".ooo."];
    if (view === "front") {
      stamp(put, 0, 13, spade);
      stamp(put, 11, 20 - (frame === 2 ? 1 : 0), lantern);
    }
    if (view === "back") {
      stamp(put, 12, 13, spade.map((r) => [...r.padEnd(4, ".")].reverse().join("")));
      stamp(put, 0, 20 - (frame === 1 ? 1 : 0), lantern);
    }
    if (view === "side") {
      const ax = 7 + [0, -1, 1][frame];
      stamp(put, ax - 1, 21, lantern);
      stamp(put, 11, 12, spade);
    }
  },
});

// --- the climber (route 3's cliffs): a white helmet with a ponytail out the back, a blue fleece, a
// coil of rope slung across her and a chalk bag at her hip ---------------------------------------
const climber = dress({
  name: "climber",
  colours: {
    S: R.skin[0], s: R.skin[1], k: R.skin[2],
    A: R.bone[2], a: R.bone[3], q: R.bone[4],
    H: R.hair[0], h: R.hair[1], j: R.hair[2],
    G: R.denim[0], g: R.denim[1], l: R.denim[2],
    B: R.stone[1], b: R.stone[2], c: R.stone[2],
    R: R.stone[1], r: R.stone[2], w: R.outline[0],
    L: R.bone[3], d: R.bone[4], K: R.bone[4],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaqqqqaao... ...oaaaaaaaao...
      ...oAAAAAAAAo... ...oHssssssHo... ...oHEksskEHo... ...oBsssssSBo...
      ....oBSsssBo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaqqqqaao... ...oaaaaaaaao...
      ...oAAAAAAAAo... ...oHhhhhhhHo... ...oHhhjjhhHo... ...oHHhjjhHHo...
      ....oHhjjhHo.... .....ohjjho..... ...ooggjjggoo...`),
    side: rows(`
      ................ ................ ................ ......ooooo.....
      .....oaqqqqo.... ....oaaqqqqao... ...oaaaaaaaaao.. ...oAAAAAAAAAAo.
      ...oHhhhSsssko.. ..ohHhhhSSssEo.. ..ojoHhhBssssso. ..ojooHHBsSSo...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    // the rope: two thick turns over her left shoulder to her right hip
    for (let y = 13; y <= 21; y++) for (let x = 0; x < W; x++) if (g[y][x] === "L" || g[y][x] === "d") g[y][x] = "L";
    if (view === "front") {
      line(put, 4, 14, 10, 20, "d");
      line(put, 5, 14, 11, 20, "L");
      line(put, 3, 15, 9, 21, "L");
    }
    if (view === "back") {
      // the coil across her back, her ponytail down over it, the chalk bag at the small of her back
      line(put, 11, 14, 5, 20, "d");
      line(put, 10, 14, 4, 20, "L");
      line(put, 12, 15, 6, 21, "L");
      for (let y = 12; y <= 15; y++) put(7, y, y === 15 ? "o" : "j"), put(8, y, y === 15 ? "o" : "h");
      stamp(put, 7, 21, ["oKKo"]);
    }
    if (view === "side") {
      // the coil, over her shoulder and round under her arm
      line(put, 9, 14, 5, 19, "L");
      line(put, 10, 15, 6, 20, "d");
      stamp(put, 3, 19, [".oo", "oKK", "oKK", ".oo"], { under: true });
    }
  },
});

// --- the fossil hunter (route 3): a pale bush hat, round glasses and a white moustache, a tan
// gilet with pockets, a satchel of finds on its strap and a geologist's hammer ------------------------
const fossilHunter = dress({
  name: "fossil_hunter",
  holds: ["left"],
  colours: {
    A: R.bone[2], a: R.bone[3], q: R.bone[4], n: R.bone[4], W: R.bone[4],
    H: R.bone[3], h: R.bone[4],
    G: R.stone[2], g: R.stone[3], l: R.stone[3],
    V: R.earth[2], v: R.earth[3],
    L: R.leather[0], d: R.leather[1],
    B: R.stone[1], b: R.stone[2], c: R.stone[2],
    R: R.leather[0], r: R.leather[1], w: R.outline[0],
    N: R.stone[2], P: R.earth[2],
  },
  heads: {
    front: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaaaaaao... .oAAAAAAAAAAAAo.
      ...oHssssssHo... ...oEnEssEnEo... ...osSssssSso... ....oSWWWWSo....
      .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaaaaaao... .oAAAAAAAAAAAAo.
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo... ....oSSSSSSo....
      .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ................ ................
      ......ooooo..... .....oaqqqqo.... ....oaaaaaaao... .oAAAAAAAAAAAAo.
      ...oHhhhhssssso. ...ohHhhSsEnEo.. ....oHhhssssso.. ....oHHHhWWWo...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "s");
    // the gilet over the shirt: the body, not the sleeves, with two pocket flaps
    const [l, r] = view === "side" ? [5, 10] : [4, 11];
    for (let y = 14; y <= 21; y++)
      for (let x = l; x <= r; x++) if ("Ggl".includes(g[y][x])) g[y][x] = x === l || (view !== "side" && x === r) ? "V" : "v";
    if (view === "front") for (const x of [5, 6, 9]) put(x, 18, "V");
    if (view !== "back") {
      // the satchel at his hip, on the strap
      const at = view === "front" ? [10, 19] : [9, 19];
      stamp(put, at[0], at[1], ["oooo.", "oLLLo", "odddo", "odddo", ".ooo."]);
    }
    if (view === "back") stamp(put, 1, 19, [".oooo", "oLLLo", "odddo", "odddo", ".ooo."], { under: true });
    // the hammer, its head down, hanging from his hand
    if (view === "front") stamp(put, 0, 21 - (frame === 2 ? 1 : 0), ["..P..", "..P..", "..P..", "oNNNo", ".o..."]);
    if (view === "side") {
      const ax = 7 + [0, -1, 1][frame];
      stamp(put, ax - 1, 22, ["..P", "..P", "NNNo", ".o.."]);
    }
  },
});

// --- the deckhand (old gil's gym): a red docker's beanie, yellow oilskins head to foot, black
// wellies --------------------------------------------------------------------------------------
const deckhand = dress({
  name: "deckhand",
  colours: {
    S: R.skin[0], s: R.skin[1], k: R.skin[2],
    A: R.shoe[0], a: R.lantern[0], q: R.shoe[1],
    H: R.hair[0], h: R.hair[0],
    G: R.lantern[1], g: R.lantern[2], l: R.lantern[3],
    L: R.lantern[2], d: R.lantern[2],
    B: R.lantern[0], b: R.lantern[1], c: R.lantern[2],
    R: R.stone[1], r: R.stone[2], w: R.outline[0],
  },
  heads: {
    front: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oAAAAAAAAo... ...oHHhhhhHHo...
      ...oHssssssHo... ...oHEksskEHo... ...osSssssSso... ....oSssssSo....
      .....oSSSSo..... ...ooGGSSGGoo...`),
    back: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oAAAAAAAAo... ...oHHhhhhHHo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo... ....oHHHHHHo....
      .....oSSSSo..... ...ooGGGGGGoo...`),
    side: rows(`
      ................ ................ ................ ................
      ......ooooo..... .....oaqaqao.... ....oAAAAAAAo... ...oHHhhhhsso...
      ...oHhhhSsssko.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooGGGoo.... .....oGGGGo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    // the oilskin jacket hangs over the trousers, toggled down the front
    hem(put, view, 20, 22, "g", { split: true, shade: "G" });
    if (view === "front") for (const y of [15, 17, 19]) put(7, y, "o");
    // the hood, rolled down at the back
    if (view === "back") stamp(put, 4, 13, ["oGGGGGGo", ".oGggGo."]);
  },
});

// --- the fisher (brinemouth, route 4): a grey bun, a teal jumper, green chest waders on braces, a
// rod held up with its line hanging, and a tackle box -------------------------------------------
const fisher = dress({
  name: "fisher",
  holds: ["left", "right"],
  colours: {
    H: R.stone[3], h: R.stone[4], j: R.stone[4],
    G: R.water[1], g: R.water[2], l: R.water[3],
    L: R.water[2], d: R.water[2],
    B: R.marsh[0], b: R.marsh[1], c: R.marsh[2],
    R: R.marsh[0], r: R.marsh[1], w: R.marsh[0],
    P: R.marsh[0],
    T: R.wood[1], t: R.wood[2], n: R.stone[4],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjjhho... ...oHhhhjhhHo...
      ...oHhhhhhhHo... ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggSSggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjjhho... ...oHhhhjhhHo...
      ...oHhhhjhhHo... ...oHhhhjhhHo... ...oHhhjjhhHo... ...oHhhhhhhHo...
      ....oHhjjhHo.... .....ohhjo...... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjho....
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohHhhhhhhhho.. ..oHHhhhhhssho..
      .oooHhhhhsssko.. .ohjHHhhSssEso.. .oHHooHhSSssso.. ..oo.oHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    if (view !== "side") {
      for (const x of [5, 10]) for (let y = 14; y <= 15; y++) put(x, y, "B");
      for (let y = 16; y <= 19; y++) for (let x = 5; x <= 10; x++) put(x, y, y === 16 || x === 10 ? "B" : x === 5 ? "c" : "b");
    } else {
      for (let y = 16; y <= 21; y++) for (let x = 5; x <= 10; x++) if ("Ggl".includes(g[y][x])) put(x, y, x === 5 ? "B" : "b");
      put(8, 14, "B");
      put(8, 15, "B");
    }
    // the rod, held up and out, its line hanging from the tip; the tackle box in the other hand
    const box = [".oo..", "oTTTo", "otTto", "ottto", ".ooo."];
    if (view === "front") {
      line(put, 1, 19, 0, 0, "P");
      line(put, 1, 0, 1, 4, "n", { under: true });
      stamp(put, 11, 20 - (frame === 2 ? 1 : 0), box);
    }
    if (view === "back") {
      line(put, 14, 19, 15, 0, "P");
      line(put, 14, 0, 14, 4, "n", { under: true });
      stamp(put, 0, 20 - (frame === 1 ? 1 : 0), box);
    }
    if (view === "side") {
      const ax = 7 + [0, -1, 1][frame];
      line(put, ax + 1, 19, 15, 1, "P");
      line(put, 15, 2, 15, 6, "n");
      stamp(put, ax - 2, 21, box);
    }
  },
});

// --- the beachcomber (route 4): long scraggly hair and a beard, a long tan coat with its pockets
// full (a shell sticking out), jeans, and a galvanised bucket -------------------------------------
const beachcomber = dress({
  name: "beachcomber",
  holds: ["right"],
  colours: {
    H: R.bone[1], h: R.bone[2], j: R.bone[3],
    G: R.earth[1], g: R.earth[2], l: R.earth[3],
    L: R.earth[1], d: R.earth[1],
    c: R.denim[1],
    R: R.earth[1], r: R.earth[2], w: R.outline[0],
    N: R.stone[2], n: R.stone[4], W: R.bone[4],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhjjjhhho... ..ohhhjhhhhhho..
      ..oHhhhhhhhhHo.. ..oHHssssssHHo.. ..ohHEksskEHho.. ..oHhSssssShHo..
      ..oHoHSssSHoHo.. ..oHHoHHHHoHHo.. ..oHoggHHggoHo..`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhjjjhhho... ..ohhhjhhhhhho..
      ..oHhhhjhhhhHo.. ..oHhhhjhhhhHo.. ..oHhhjhhhhhHo.. ..oHHhhhhhhHHo..
      ..oHHhhhhhhHHo.. ..oHHHhHHhHHHo.. ..oHoggggggoHo..`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjho....
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohhhhhhhhhho.. ..oHHhhhhhssho..
      ..oHHhhhhsssko.. ..oHHhhhSssEso.. ..oHHhhhSsssso.. ..oHHhHhHHHso...
      ..oHoHooHHHoo... ...oo...oHHo....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    hem(put, view, 20, 25, "g", { split: true, shade: "G" });
    // the pockets, bulging, a shell poking out of one
    if (view === "front") {
      stamp(put, 3, 21, ["oGGo", "oGGo", ".oo."]);
      stamp(put, 9, 21, [".W..", "oGGo", "oGGo", ".oo."]);
    }
    if (view === "side") stamp(put, 6, 20, [".W.", "oGGo", "oGGo", ".oo."]);
    // the bucket, swinging from his hand
    const swing = (x, y) => stamp(put, x, y, [".ooo.", "o...o", "ooooo", "onnNo", "onnNo", ".ooo."]);
    if (view === "front") swing(11, 18 - (frame === 2 ? 1 : 0) + 2);
    if (view === "back") swing(0, 20 - (frame === 1 ? 1 : 0));
    if (view === "side") swing(5 + [0, -1, 1][frame], 20);
  },
});

/** a costume one or more rows taller: the top rows (left empty by its head) dropped and a row of the
 * body repeated at `at`, so a tall, thin figure still stands on the same feet */
function taller(g, at, n = 1) {
  for (let i = 0; i < n; i++) {
    g.splice(0, 1);
    g.splice(at - 1, 0, [...g[at - 1]]);
  }
}

// --- willow, gravenhurst's leader: tall and thin and pale, dark hair tied back, a long black
// cassock-like coat buttoned to its high collar, a ring of iron keys at his belt and a lit taper ----
const willow = dress({
  name: "willow",
  holds: ["left", "right"],
  colours: {
    S: R.skin[2], s: R.skin[3], k: R.bone[4],
    H: R.hair[0], h: R.hair[0], j: R.hair[1],
    G: R.slate[1], g: R.stone[1], l: R.stone[2],
    L: R.stone[1], d: R.stone[1],
    B: R.slate[1], b: R.slate[1], c: R.stone[1],
    R: R.slate[1], r: R.stone[1], w: R.outline[0],
    K: R.stone[3], n: R.stone[4], T: R.bone[4], Y: R.lantern[3], y: R.lantern[4],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oHhhjhho.... ...oHhhhhjhho... ...oHhhhhhhHo...
      ...oHhssssHHo... ...oHssssssHo... ...oHEksskEHo... ...oSsssssSso...
      ....oSssssSo.... ....oGSSSSGo.... ...ooGGGGGGoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhhjhho.... ...ohhhhjhhho... ...oHhhhjhhHo...
      ...oHhhhjhhHo... ...oHHhhjhHHo... ...oHHHjjHHHo... ....oHHjjHHo....
      .....oHjjHo..... ....oGGjjGGo.... ...ooGGjjGGoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjho....
      ....ohhhjjjhho.. ...ohhhhhjjhho.. ...oHhhhhhhhho.. ..ooHHhhhsssso..
      .ojoHhhhssssko.. .ohoHHhhSssEso.. .oho.oHhSSssso.. ..o..oHHGSSo....
      .....oGGGGo..... .....oGGGo......`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    // the cassock: straight and narrow to the ankle, buttoned down the front
    for (let y = 20; y <= 27; y++) {
      const [l, r] = y < 24 ? [4, 11] : [3, 12];
      for (let x = l; x <= r; x++) put(x, y, x === l || x === r || y === 27 ? "o" : x === l + 1 ? "G" : "g");
    }
    if (view === "front") for (let y = 14; y <= 26; y += 2) put(7, y, "l");
    // his ponytail, over the collar
    if (view === "back") for (let y = 14; y <= 15; y++) put(7, y, "j"), put(8, y, "H");
    // the keys on their ring at his belt
    const keys = [".oo.", "oKno", "oKKo", ".Ko.", ".o.."];
    if (view === "front") stamp(put, 9, 20, keys);
    if (view === "side") stamp(put, 4, 20, keys);
    if (view === "back") stamp(put, 3, 20, keys, { under: true });
    // the taper, held up, lit
    const taper = [".y.", "oYo", ".T.", ".T.", ".T."];
    if (view === "front") stamp(put, 0, 13 - (frame === 2 ? 1 : 0), taper);
    if (view === "back") stamp(put, 13, 13 - (frame === 1 ? 1 : 0), taper);
    if (view === "side") stamp(put, 8 + [0, -1, 1][frame], 13, taper);
    taller(g, 21, 2);
  },
});

// --- old gil, brinemouth's leader: a navy knitted cap, a big white beard round a pipe he never
// lights, a navy fisherman's jumper with elbow patches, yellow oilskin trousers and boots; squat ----
const oldGil = dress({
  name: "old_gil",
  colours: {
    S: R.skin[0], s: R.skin[1], k: R.skin[2],
    A: R.denim[0], a: R.denim[1], q: R.denim[2],
    H: R.bone[3], h: R.bone[4], j: R.bone[4],
    G: R.denim[0], g: R.denim[1], l: R.denim[2],
    L: R.denim[1], d: R.denim[1],
    B: R.lantern[1], b: R.lantern[2], c: R.lantern[3],
    R: R.lantern[0], r: R.lantern[1], w: R.outline[0],
    Q: R.wood[1], p: R.wood[0],
  },
  shrink: [24],
  heads: {
    front: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oAAAAAAAAo... ...oHSssssSHo...
      ...oHssssssHo... ...oHEksskEHo... ...ohSsssSShopo. ..ohhHhhhhHhho..
      ..ohhhhhhhhhho.. ...ohhhhhhhho... ...ooghhhhgoo...`),
    back: rows(`
      ................ ................ ................ ................
      .....oooooo..... ....oaqaqaao.... ...oAAAAAAAAo... ...oHhhhhhhHo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo... ....oSSSSSSo....
      ....ohoSSoho.... ....ooSSSSoo.... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ................ ................
      ......ooooo..... .....oaqaqao.... ....oAAAAAAAo... ...oHhhhhSsso...
      ...oHhhhSsssko.. ...ohHhhSssEso.. ....oHhhshhhsoo. ....oHhhhhhhopo.
      ....ohhhhhhho... .....ohhhhho....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    // the beard, down over his chest
    if (view === "front") stamp(put, 5, 14, ["HhhhhhH", ".HhhhH.", "..HhH.."]);
    if (view === "side") stamp(put, 8, 14, ["hhho", "hho.", "ho.."]);
    // the elbow patches
    for (let y = 17; y <= 18; y++)
      for (let x = 0; x < W; x++) if ("Gg".includes(g[y][x]) && (x < 4 || x > 11)) g[y][x] = "Q";
    // the jumper's ribbed hem
    if (view !== "side") for (let x = 4; x <= 11; x++) if ("Ggl".includes(g[19][x])) put(x, 19, "G");
  },
});

// --- the vicar (gravenhurst): short grey hair, a slate clerical shirt and its white collar, a long
// dark grey skirt ---------------------------------------------------------------------------------
const vicar = dress({
  name: "vicar",
  colours: {
    H: R.stone[3], h: R.stone[4], j: R.stone[4],
    G: R.slate[1], g: R.slate[2], l: R.slate[3],
    L: R.slate[2], d: R.slate[2],
    B: R.stone[1], b: R.stone[2], c: R.stone[2],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
    W: R.bone[4],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjhhho... ..oHhhhhhjhhHo..
      ..oHhhHhhhhhHo.. ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooGWWWWGoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjhhho... ..oHhhhjhhhhHo..
      ..oHhhhhhhhhHo.. ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo...
      ....oHHHHHHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjho....
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohHhhhhhhhho.. ..oHHhhhhhssho..
      ..oHHhhhhsssko.. ...ohHhhSssEso.. ....oHhhSSssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooWWWo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    hem(put, view, 20, 26, "b", { shade: "B" });
    // a wooden cross on a cord
    if (view === "front") stamp(put, 7, 15, [".r", "rrr", ".r"]);
  },
});

// --- the school kid (gravenhurst, guarding the school): ginger and freckled, a navy school cap, a
// grey jumper with a red tie, shorts and long grey socks, a head shorter ---------------------------
const schoolKid = dress({
  name: "school_kid",
  colours: {
    H: R.hair[1], h: R.hair[2], j: R.hair[2],
    A: R.denim[0], a: R.denim[1], q: R.denim[2],
    G: R.denim[0], g: R.denim[1], l: R.denim[2],
    L: R.denim[1], d: R.denim[1],
    B: R.stone[2], b: R.stone[3], c: R.stone[3],
    R: R.wood[0], r: R.wood[1], w: R.outline[0],
    T: R.wood[2], X: R.stone[4],
  },
  shrink: [16, 17, 23],
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaaaaaao... ...oAAAAAAAAo...
      ...ohhhAAAAAAAo. ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooggTTggoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....oaqqqqao.... ...oaaaaaaaao... ...oAAAAAAAAo...
      ...oHhhhhhhHo... ...oHhhhhhhHo... ...oHhhhhhhHo... ...ohHhhhhHho...
      ....oHhhhhHo.... .....oSSSSo..... ...ooggggggoo...`),
    side: rows(`
      ................ ................ ................ ......ooooo.....
      .....oaqqqqo.... ....oaaaaaaao... ....oAAAAAAAAAo. ...oHhhhhsssso..
      ...oHhhhSsssko.. ...ohHhhSssEso.. ....oHhhssssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooTTTo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    // the tie
    if (view === "front") for (let y = 14; y <= 16; y++) put(7, y, "T"), put(8, y, "T");
    // shorts, bare knees, then long socks
    const bare = view === "side" ? 25 : 24;
    for (let y = bare; y < 26; y++) for (let x = 0; x < W; x++) if ("Bbc".includes(g[y][x])) g[y][x] = y === bare ? "S" : "X";
  },
});

// --- the fishwife (brinemouth): brown hair up in a bun, a striped top with the sleeves rolled, a
// green rubber apron over a dark skirt, wellies, and a basket of fish on her hip ----------------------
const fishwife = dress({
  name: "fishwife",
  holds: ["right"],
  colours: {
    H: R.hair[1], h: R.hair[2], j: R.hair[2],
    G: R.slate[1], g: R.bone[4], l: R.bone[4],
    L: R.marsh[1], d: R.marsh[1],
    B: R.stone[1], b: R.stone[2], c: R.stone[2],
    R: R.stone[1], r: R.marsh[1], w: R.outline[0],
    M: R.marsh[1], m: R.marsh[2],
    T: R.wood[1], t: R.wood[2], f: R.stone[4],
  },
  heads: {
    front: rows(`
      ................ ......oooo...... .....ohjjho..... .....oHhhHo.....
      ....ohhjjhho.... ...ohhhjjhhho... ...oHhhhhhhHo... ...oHhsshhhHo...
      ...oHssssssHo... ...oHEksskEHo... ...osSssssSso... ....oSssssSo....
      .....oSSSSo..... ...ooGgSSgGoo...`),
    back: rows(`
      ................ ......oooo...... .....ohjjho..... .....oHhhHo.....
      ....ohhjjhho.... ...ohhhjjhhho... ...oHhhjhhhHo... ...oHhhjhhhHo...
      ...oHhhhjhhHo... ...oHhhhhhhHo... ...oHHhhhhHHo... ....oHHHHHHo....
      .....oSSSSo..... ...ooGgggggoo...`),
    side: rows(`
      ................ ....ooo......... ...ohjhoooo..... ...oHhohhjjho...
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohHhhhhhhhho.. ..oHHhhhhhssho..
      ...oHhhhhsssko.. ...ohHhhSssEso.. ....oHhhSSssso.. ....oHHHhSSso...
      .....ooSSSoo.... .....ooSSSo.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "s");
    // stripes, with bare forearms below the rolled sleeves
    for (let y = 14; y <= 21; y++) for (let x = 0; x < W; x++) if ("Ggl".includes(g[y][x])) g[y][x] = y % 2 ? "G" : "g";
    strap(g, "M");
    hem(put, view, 20, 26, "b", { shade: "B" });
    // the apron: a bib on a neck strap, down to her shins
    if (view === "front") {
      put(5, 14, "M");
      put(10, 14, "M");
      for (let y = 15; y <= 25; y++) for (let x = y < 20 ? 5 : 4; x <= (y < 20 ? 10 : 11); x++) put(x, y, x <= (y < 20 ? 5 : 4) ? "M" : y === 25 ? "M" : "m");
    }
    if (view === "back") for (const [x, y] of [[5, 20], [6, 20], [7, 20], [8, 20], [9, 20], [10, 20], [7, 21], [8, 22]]) put(x, y, "M");
    if (view === "side") for (let y = 15; y <= 25; y++) put(11, y, "m"), put(10, y, y > 19 ? "M" : g[y][10]);
    // the basket of fish on her hip
    const basket = ["..f.f.", ".offfo", "oTtTto", "otTtTo", ".oooo."];
    if (view === "front") stamp(put, 10, 18, basket);
    if (view === "back") stamp(put, 0, 18, basket.map((r) => [...r].reverse().join("")));
    if (view === "side") stamp(put, 2, 18, basket.map((r) => [...r].reverse().join("")));
  },
});

// --- the widow (brinemouth, the lighthouse keeper's): white hair in a bun, mourning black to the
// ankle, a grey knitted shawl round her shoulders with a fringe ------------------------------------
const widow = dress({
  name: "widow",
  colours: {
    S: R.skin[1], s: R.skin[2], k: R.skin[2],
    H: R.bone[2], h: R.bone[3], j: R.bone[3],
    G: R.slate[1], g: R.stone[1], l: R.stone[2],
    L: R.stone[1], d: R.stone[1],
    B: R.slate[1], b: R.stone[1], c: R.stone[1],
    R: R.slate[1], r: R.stone[1], w: R.outline[0],
    A: R.stone[3], a: R.stone[4],
  },
  heads: {
    front: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjhhho... ...oHhhjhhhHo...
      ...oHhssshhHo... ...oHssssssHo... ...oHEksskEHo... ...osSssssSso...
      ....oSssssSo.... .....oSSSSo..... ...ooAaSSaAoo...`),
    back: rows(`
      ................ ................ ................
      .....oooooo..... ....ohhjjhho.... ...ohhhjjhhho... ...oHhhjhhhHo...
      ...oHhhjhhhHo... ...oHhhhhhhHo... ...oHHhjjhHHo... ....oHhjjhHo....
      .....ohjjho..... .....oSSSSo..... ...ooAaaaaAoo...`),
    side: rows(`
      ................ ................ ......ooooo..... .....ohhjjho....
      ....ohhhjjjhho.. ...ohhhhjjhhho.. ..ohHhhhhhhhho.. ..oHHhhhhhssho..
      .oooHhhhhsssko.. .ohjHHhhSssEso.. .oHHooHhSSssso.. ..oo.oHHhSSso...
      .....ooSSSoo.... .....ooAaao.....`),
  },
  draw(view, put, frame, g) {
    wrists(g, "G");
    hem(put, view, 20, 27, "g", { shade: "G" });
    // the shawl: over the shoulders and upper arms, to a point at her back, with a fringe
    for (let y = 14; y <= 16; y++) for (let x = 0; x < W; x++) if ("GglLd".includes(g[y][x])) g[y][x] = y === 14 || x % 3 === 0 ? "A" : "a";
    if (view === "front") for (let x = 0; x < W; x++) if ("Ggl".includes(g[17][x]) && x % 2) g[17][x] = "A";
    if (view === "back") stamp(put, 4, 17, ["AaaaaaaA", ".AaaaaA.", "..AaaA..", "...AA..."]);
    if (view === "side") for (let x = 4; x <= 11; x++) if ("Ggl".includes(g[17][x]) && x % 2) g[17][x] = "A";
  },
});

const M6 = [peatCutter, hedger, acolyte, gravedigger, climber, fossilHunter, deckhand, fisher, beachcomber, willow, oldGil, vicar, schoolKid, fishwife, widow];

const PEOPLE = [alma, wren, hal, lineworker, lizzy, father, villager, clerk, guard, townsfolkA, townsfolkB, townsfolkC, townsfolkD, ...M6];
module.exports = { PEOPLE, dress, rows, hem };

if (require.main === module) {
  const groups = {
    route1: PEOPLE.slice(0, 3),
    gym: PEOPLE.slice(3, 5),
    town: PEOPLE.slice(5, 13),
    route2: [peatCutter, hedger],
    gravenhurst: [acolyte, gravedigger, willow, vicar, schoolKid],
    route3: [climber, fossilHunter],
    brinemouth: [deckhand, fisher, beachcomber, oldGil, fishwife, widow],
  };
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
