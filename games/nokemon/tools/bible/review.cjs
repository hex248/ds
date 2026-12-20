// a monster's sheet, for review and then the monsters page: its front (both idle frames) and back beside its
// line's approved art, then at 1x on a battle backdrop as the game shows it. usage: bun review.cjs <id>
const { P, out } = require("./palette.cjs");
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  const id = process.argv[2];
  const { ART } = await import("../monsters.ts");
  const { backdrop } = await import("../battle.ts");
  const { MONSTERS } = await import("../../data/monsters.ts");
  // its line up to it: whatever evolves into it, back to the first stage
  const line = [id];
  for (let at = id; ; ) {
    const from = Object.keys(MONSTERS).find((k) => MONSTERS[k].evolves?.into === at);
    if (!from) break;
    line.unshift(from);
    at = from;
  }
  const items = [];
  for (const name of line) {
    const art = ART[name]();
    items.push({ buf: art.front[0], label: name.toUpperCase(), scale: 3 });
    items.push({ buf: art.front[1], label: "BREATH", scale: 3 });
    items.push({ buf: art.back, label: "BACK", scale: 3 });
  }
  // in battle: the backdrop, the foe on its pad and the back on the player's
  const art = ART[id]();
  const bg = backdrop("marsh");
  const scene = P.crop(bg, 0, 0, 240, 160);
  const put = (img, x0, y0) => {
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.get(x, y) >>> 24) scene.pset(x0 + x, y0 + y, img.get(x, y));
  };
  // as battle.cpp places them: the front's lowest pixel on the foe's feet line, the back's top left
  const bounds = P.bounds(art.front[0]);
  put(art.front[0], 128, 64 - (bounds.y + bounds.h));
  put(art.back, 32, 58);
  items.push({ buf: scene, label: "IN BATTLE 1X", scale: 1 });
  items.push({ buf: scene, label: "2X", scale: 2 });
  P.save(P.sheet(items, { cols: 3, gap: 10 }), out(`monster-${id}.png`));
  console.log(id, "front colours:", P.colorCount(art.front[0]).length, "back:", P.colorCount(art.back).length);
}
main();
