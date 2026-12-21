// every monster that has its own art, in dex order: the front at 2x, the back at 1x beside it, so the
// whole cast can be judged together (sizes, palettes, families)
const { P, out } = require("./palette.cjs");

async function main() {
  const { ART } = await import("../monsters.ts");
  const { MONSTERS } = await import("../../data/monsters.ts");
  const items = [];
  Object.keys(MONSTERS).forEach((id, i) => {
    if (!ART[id]) return;
    const art = ART[id]();
    items.push({ buf: art.front[0], label: `${i + 1} ${MONSTERS[id].name.toUpperCase()}`, scale: 2 });
    items.push({ buf: art.back, label: "", scale: 1 });
  });
  P.save(P.sheet(items, { cols: 8, gap: 8 }), out("lineup.png"));
}
main();
