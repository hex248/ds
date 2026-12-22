// every monster that has its own art, in dex order: the front at 2x, the back at 1x beside it, so the
// whole cast can be judged together (sizes, palettes, families)
const { P, out } = require("./palette.cjs");

async function main() {
  const { ART, bibleArt } = await import("../monsters.ts");
  const { DEX } = require("./roster.cjs");
  // twenty to a sheet: lineup.png, lineup-2.png, ...
  const drawn = DEX.filter((m) => ART[m.id] || bibleArt(m.id));
  for (let page = 0; page * 20 < drawn.length; page++) {
    const items = [];
    for (const m of drawn.slice(page * 20, page * 20 + 20)) {
      const art = (ART[m.id] ?? bibleArt(m.id))();
      items.push({ buf: art.front[0], label: `${m.n} ${m.name.toUpperCase()}`, scale: 2 });
      items.push({ buf: art.back, label: "", scale: 1 });
    }
    P.save(P.sheet(items, { cols: 8, gap: 8 }), out(page ? `lineup-${page + 1}.png` : "lineup.png"));
  }
}
main();
