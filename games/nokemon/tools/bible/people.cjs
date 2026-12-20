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

const PEOPLE = [alma, wren, hal, lineworker, lizzy];
module.exports = { PEOPLE, dress };

if (require.main === module) {
  const groups = { route1: PEOPLE.slice(0, 3), gym: PEOPLE.slice(3) };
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
