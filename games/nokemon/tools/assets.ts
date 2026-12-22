// turns the art bible (tools/bible), the maps (maps/, painted by tools/paint) and the scripts
// (scripts/) into butano's inputs in gen/: indexed bmps with their json in gen/graphics, the painted
// maps as binary in gen/data, generated headers in gen/include and sources in gen/source, the maps'
// previews for tiled in gen/previews, and the cartridge label. run from the game's directory:
// bun tools/assets.ts

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { BACKDROPS, backdrop, cursor, INDOOR_BACKDROPS, jar, uiTiles } from "./battle.ts";
import { encodeBmp, type Rgb } from "./bmp.ts";
import { buildData, MONSTER_IDS, TRAINER_SPRITES } from "./data.ts";
import { colours, night } from "./daylight.ts";
import { buildWorld } from "./maps.ts";
import { ART, artOf } from "./monsters.ts";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: the bible's modules are untyped
type Buf = any;
const { P, RAMPS: R } = require("./bible/palette.cjs");
const scene = require("./bible/scene.cjs");
const { all: player, running, toBuf } = require("./bible/player.cjs");
const ui = require("./bible/ui.cjs");
const { f0: frog } = require("./bible/frog.cjs");
const trainerBack = require("./bible/backsprite.cjs");

const root = join(import.meta.dir, "..");
const gen = join(root, "gen");
const graphics = join(gen, "graphics");
const include = join(gen, "include");
const source = join(gen, "source");
// generated from scratch every time, so nothing removed from the tools lingers in the rom
for (const dir of [graphics, include, source]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

const rgb = (c: number): Rgb => P.unpack(c);
const dist2 = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// never drawn: index 0 is transparent
const CLEAR: Rgb = [255, 0, 255];

/**
 * A palette for a set of images: their opaque colours, index 0 left clear. While there are more than
 * `max`, the pair whose merge changes the fewest pixels the least is merged, rarer into commoner, and
 * reported, so the art review can see what the hardware cost. `first` is always given index 1.
 */
function palette(name: string, images: Buf[], max: number, first?: number) {
  const counts = new Map<number, number>();
  for (const b of images) for (const p of b.px) if (p >>> 24) counts.set(p, (counts.get(p) ?? 0) + 1);
  const into = new Map<number, number>();
  while (counts.size > max) {
    const cs = [...counts.keys()];
    let best: [number, number] = [cs[0], cs[1]];
    let cost = Number.POSITIVE_INFINITY;
    for (const a of cs)
      for (const b of cs) {
        if (a === b || (counts.get(a) as number) > (counts.get(b) as number)) continue;
        const c = (counts.get(a) as number) * dist2(rgb(a), rgb(b));
        if (c < cost) [cost, best] = [c, [a, b]];
      }
    const [from, to] = best;
    console.log(`  ${name}: merged ${rgb(from)} into ${rgb(to)} (${counts.get(from)} px)`);
    counts.set(to, (counts.get(to) as number) + (counts.get(from) as number));
    counts.delete(from);
    for (const [k, v] of into) if (v === from) into.set(k, to);
    into.set(from, to);
  }
  const rank = (c: number) => (c === first ? Number.POSITIVE_INFINITY : (counts.get(c) as number));
  const colours = [...counts.keys()].sort((a, b) => (rank(b) > rank(a) ? 1 : rank(b) < rank(a) ? -1 : 0));
  const index = new Map(colours.map((c, i) => [c, i + 1]));
  return {
    rgb: [CLEAR, ...colours.map(rgb)],
    of: (p: number) => (p >>> 24 ? (index.get(into.get(p) ?? p) as number) : 0),
  };
}

function write(name: string, image: Buf, pal: ReturnType<typeof palette>, bpp: 4 | 8, json: object) {
  const indices = Uint8Array.from(image.px as Uint32Array, pal.of);
  writeFileSync(join(graphics, `${name}.bmp`), encodeBmp(image.w, image.h, indices, pal.rgb, bpp));
  writeFileSync(join(graphics, `${name}.json`), `${JSON.stringify(json, null, 2)}\n`);
  return pal;
}

/** a palette's night colours, padded to the 16 of a 4bpp bank, as a c++ array */
const nightOf = (name: string, pal: ReturnType<typeof palette>, lights: Rgb[] = []) => {
  const full = [...pal.rgb, ...Array.from({ length: 16 - pal.rgb.length }, () => [0, 0, 0] as Rgb)];
  return `constexpr bn::color ${name}_night[] = { ${colours(full.map((c) => night(c, lights)))} };`;
};

function blit(dst: Buf, src: Buf, x: number, y: number) {
  for (let j = 0; j < src.h; j++)
    for (let i = 0; i < src.w; i++) {
      const v = src.px[j * src.w + i];
      if (v >>> 24) dst.pset(x + i, y + j, v);
    }
}

/** frames stacked top to bottom, as butano reads a sprite sheet */
function column(frames: Buf[]) {
  const out = new P.Buf(frames[0].w, frames[0].h * frames.length);
  frames.forEach((f, i) => blit(out, f, 0, i * f.h));
  return out;
}

// --- the characters: 9 frames of 16x32, down, up and right (stand, step, step); left is right flipped.
// those without walking frames stand still; those without a side view show their front --------------

const SPRITES: [string, Buf[]][] = [];
{
  const { edith } = require("./bible/edith.cjs");
  const still = (b: Buf) => [b, b, b];
  // the player alone runs: nine more frames, after the nine walking
  const ways = (set: typeof player) => [...set.front, ...set.back, ...set.side].map(toBuf);
  SPRITES.push(["player", [...ways(player), ...ways(running)]]);
  SPRITES.push(["edith", [...edith.front, ...edith.back, ...edith.side]]);
  // the people dressed on the player's body (bible/people.cjs)
  const { PEOPLE: dressed } = require("./bible/people.cjs");
  for (const p of dressed) SPRITES.push([p.name, [...p.front, ...p.back, ...p.side]]);
  // a monster jar standing on the ground, for edith's three: the battle's jar at the cell's foot
  const [shut] = jar();
  const standing = new P.Buf(16, 32);
  blit(standing, shut, 0, 15);
  SPRITES.push(["jar", still(standing).concat(still(standing), still(standing))]);
  const { cloak } = require("./bible/cloak.cjs");
  SPRITES.push(["cloak", [...cloak.front, ...cloak.back, ...cloak.side]]);
  // old gil at the beach: the same cloak with its hood down, his own head out of it
  const gil = dressed.find((p: { name: string }) => p.name === "old_gil");
  const unhooded = (cloaked: Buf, bare: Buf) => {
    const b = new P.Buf(16, 32);
    for (let y = 13; y < 32; y++)
      for (let x = 0; x < 16; x++) if (cloaked.get(x, y) >>> 24) b.pset(x, y, cloaked.get(x, y));
    // the hood, lying in folds round his neck
    for (let x = 3; x <= 12; x++) b.pset(x, 14, R.cloak[x < 8 ? 3 : 2]);
    for (let y = 0; y < 14; y++) for (let x = 0; x < 16; x++) if (bare.get(x, y) >>> 24) b.pset(x, y, bare.get(x, y));
    return b;
  };
  SPRITES.push([
    "gil_unhooded",
    [
      ...still(unhooded(cloak.front[0], gil.front[0])),
      ...still(unhooded(cloak.back[0], gil.back[0])),
      ...still(unhooded(cloak.side[0], gil.side[0])),
    ],
  ]);
  // what people leave behind in the empty world
  const { PROPS } = require("./bible/props.cjs");
  for (const [name, b] of Object.entries<Buf>(PROPS)) SPRITES.push([name, [...still(b), ...still(b), ...still(b)]]);
}
// every trainer's sprite must be drawn
{
  const drawn = new Set(SPRITES.map(([name]) => name));
  const missing = TRAINER_SPRITES.filter((name) => !drawn.has(name));
  if (missing.length) throw new Error(`trainer sprites not drawn: ${missing.join(", ")}`);
}

// --- the player's portrait for the name entry: 64x80, as three 64x32 strips (sprites stop at 64) -------

{
  const { portrait } = require("./bible/portrait.cjs");
  const strips = [0, 1, 2].map((i) => {
    const strip = new P.Buf(64, 32);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 64; x++) {
        const v = i * 32 + y < portrait.h ? portrait.get(x, i * 32 + y) : 0;
        if (v >>> 24) strip.pset(x, y, v);
      }
    return strip;
  });
  write("player_portrait", column(strips), palette("player_portrait", strips, 15), 4, {
    type: "sprite",
    height: 32,
    bpp_mode: "bpp_4",
  });
}

// --- the trainers' battle portraits: 64x96, as three 64x32 strips. the traced ones (bible/trainers.cjs);
// until each is drawn, its character's front at 2x, standing at the foot of the frame -----------------

{
  const { PORTRAITS } = require("./bible/trainers.cjs");
  for (const name of TRAINER_SPRITES) {
    let portrait: Buf = PORTRAITS[name];
    if (!portrait) {
      const entry = SPRITES.find(([n]) => n === name);
      if (!entry) throw new Error(`a trainer class has no character sprite "${name}"`);
      const front = entry[1][0];
      portrait = new P.Buf(64, 96);
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 32; x++) {
          const v = front.get(Math.floor(x / 2), Math.floor(y / 2));
          if (v >>> 24) portrait.pset(16 + x, 32 + y, v);
        }
    }
    const strips = [0, 1, 2].map((i) => {
      const strip = new P.Buf(64, 32);
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 64; x++) {
          const v = portrait.get(x, i * 32 + y);
          if (v >>> 24) strip.pset(x, y, v);
        }
      return strip;
    });
    write(`portrait_${name}`, column(strips), palette(`portrait_${name}`, strips, 15), 4, {
      type: "sprite",
      height: 32,
      bpp_mode: "bpp_4",
    });
  }
}

const nights: string[] = [];
const BLADES = [
  "................",
  "..4....4.....4..",
  ".34.4.34..4.34.4",
  "3433.3433.3423.3",
  "2323213232132332",
  "2212322123221232",
  "1121211212112121",
  ".1.110.0110.111.",
];
// a cloak worn and one dropped are on screen together with a crowd, so they share a palette
const CLOAKS = ["cloak", "prop_cloak"];
// everyone's outline is their palette's first colour, as their shadow is drawn in it
const OUTLINE = P.col(R.outline[0]);
const cloaks = palette(
  "cloaks",
  SPRITES.filter(([name]) => CLOAKS.includes(name)).flatMap(([, frames]) => frames),
  15,
  OUTLINE,
);
for (const [name, frames] of SPRITES) {
  const pal = write(
    `char_${name}`,
    column(frames),
    CLOAKS.includes(name) ? cloaks : palette(name, frames, 15, OUTLINE),
    4,
    {
      type: "sprite",
      height: 32,
      bpp_mode: "bpp_4",
    },
  );
  nights.push(nightOf(`char_${name}`, pal));
}

// the blades over the feet of anyone in tall grass
{
  const blades = new P.Buf(16, 8);
  BLADES.forEach((r, y) => {
    [...r].forEach((c, x) => {
      if (c !== ".") blades.pset(x, y, R.marsh[Number(c)]);
    });
  });
  const pal = write("blades", blades, palette("blades", [blades], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });
  nights.push(nightOf("blades", pal));
}

// --- the shadow under everyone's feet: solid in the middle, broken up at its rim ---------------------

{
  const shadow = new P.Buf(16, 8);
  const lines = ["....x.x.x.x.....", "..x.xxxxxxxx.x..", ".x.xxxxxxxxxx.x.", "..x.xxxxxxxx.x..", "....x.x.x.x....."];
  lines.forEach((r, y) => {
    [...r].forEach((c, x) => {
      if (c === "x") shadow.pset(x, y + 3, OUTLINE);
    });
  });
  write("shadow", shadow, palette("shadow", [shadow], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });
}

// --- the fog: a periodic 128px drift, dithered to three densities, blended over the ground -----------

{
  const size = 128;
  const fog = new P.Buf(256, 256);
  // value noise on a lattice that wraps every 128px, so the patch tiles; wide, low banks of it
  const wrapped = (x: number, y: number, cellX: number, cellY: number, seed: number) => {
    const nx = size / cellX;
    const ny = size / cellY;
    const fx = x / cellX;
    const fy = y / cellY;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const sx = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
    const sy = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
    const h = (i: number, j: number) => P.hash(i % nx, j % ny, seed);
    const a = h(ix, iy);
    const b = h(ix + 1, iy);
    const c = h(ix, iy + 1);
    const e = h(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy;
  };
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const px = x % size;
      const py = y % size;
      const d =
        wrapped(px, py, 64, 32, 21) * 0.55 + wrapped(px, py, 32, 16, 22) * 0.3 + wrapped(px, py, 16, 8, 23) * 0.15;
      // coverage by density, with a bayer dither so the edges stay soft
      const cover = d > 0.7 ? 0.75 : d > 0.6 ? 0.5 : d > 0.52 ? 0.25 : d > 0.45 ? 0.125 : 0;
      if (P.bt(x, y) < cover) fog.pset(x, y, R.fog[d > 0.6 ? 2 : 1]);
    }
  const pal = write("fog", fog, palette("fog", [fog], 15), 4, { type: "regular_bg", bpp_mode: "bpp_4_manual" });
  nights.push(nightOf("fog", pal));
}

// --- the evolution's fog: a thick band across the middle of the screen, wisps that wrap every 256px
// sideways, thinning above and below, so a monster in it is a dark shape on pale fog ------------------

{
  const fog = new P.Buf(256, 256);
  // butano centres the 256px background on the screen: this row is the monster's middle, screen row 74
  const centre = 122;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      // noise that wraps across the width: sampled round a circle
      const a = (x / 256) * Math.PI * 2;
      const n = P.fbm(Math.cos(a) * 2.5 + 10, Math.sin(a) * 2.5 + y * 0.035, 3, 31);
      const band = Math.max(0, 1 - Math.abs(y - centre) / 56);
      const d = band * 0.85 + (n - 0.5) * 0.6;
      const cover = d > 0.62 ? 1 : d > 0.5 ? 0.75 : d > 0.4 ? 0.5 : d > 0.3 ? 0.25 : d > 0.22 ? 0.125 : 0;
      if (P.bt(x, y) < cover) fog.pset(x, y, R.fog[d > 0.62 ? 2 : d > 0.45 ? 1 : 0]);
    }
  write("evolution_fog", fog, palette("evolution_fog", [fog], 15), 4, {
    type: "regular_bg",
    bpp_mode: "bpp_4_manual",
  });
}

// --- the ui layer's tiles: panels and bars, laid out at run time (source/ui_layer.cpp) ----------------

// the field's text box, on the 8px grid of the field's ui layer (which sits 4px right and 2px down)
export const TEXT_BOX = { x: 4, y: 114, w: 232, h: 40 };
const UI_TILES = uiTiles();
{
  const pal = palette("ui", [UI_TILES.sheet], 15);
  write("ui_tiles", UI_TILES.sheet, pal, 4, { type: "regular_bg_tiles", bpp_mode: "bpp_4" });
  write("ui_palette", new P.Buf(8, 8), pal, 4, { type: "bg_palette", bpp_mode: "bpp_4" });
}

// --- battle: the backdrop, the jar, the trainer's back, and the menu cursor ----------------------------

{
  for (const kind of BACKDROPS) {
    const art = backdrop(kind);
    const pal = write(`battle_${kind}`, art, palette(`battle_${kind}`, [art], 15), 4, {
      type: "regular_bg",
      bpp_mode: "bpp_4_manual",
    });
    if (!INDOOR_BACKDROPS.includes(kind)) nights.push(nightOf(`battle_${kind}`, pal));
  }
  const jars = jar();
  write("jar", column(jars), palette("jar", jars, 15), 4, { type: "sprite", height: 16, bpp_mode: "bpp_4" });
  // what moves are staged with (bible/fx.cjs, source/move_fx.cpp)
  const { SHEETS: fx }: { SHEETS: Record<string, Buf[]> } = require("./bible/fx.cjs");
  for (const [name, cells] of Object.entries(fx))
    write(`fx_${name}`, column(cells), palette(`fx_${name}`, cells, 15), 4, {
      type: "sprite",
      height: cells[0].h,
      bpp_mode: "bpp_4",
    });
  // a monster's silhouette, all white, for the jar's flash
  const white: Rgb = [255, 255, 255];
  const flash = { rgb: [CLEAR, ...Array.from({ length: 15 }, () => white)], of: () => 0 };
  write("flash", new P.Buf(8, 8), flash, 4, { type: "sprite_palette", bpp_mode: "bpp_4" });
  const c = cursor();
  write("cursor", c, palette("cursor", [c], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });
  const back = [trainerBack.idle, trainerBack.windup, trainerBack.release, trainerBack.follow];
  write("trainer_back", column(back), palette("trainer_back", back, 15), 4, {
    type: "sprite",
    height: 64,
    bpp_mode: "bpp_4",
  });
}

// --- deepcaller, the size of the screen: what's behind it, its head in each pose and the sea in
// front of it; and its back in the water at the beach, as four 64x64 sprites ----------

const deep = require("./bible/deepcaller.cjs");
const deepSurfacing: string[] = [];
{
  // 16 colours a tile, as a full-screen painting in 256 is more than the video memory holds
  const { back, front } = deep.surroundings();
  write("deep_back", back, palette("deep_back", [back], 15), 4, { type: "regular_bg", bpp_mode: "bpp_4_manual" });
  const pal = write("deep_front", front, palette("deep_front", [front], 15), 4, {
    type: "regular_bg",
    bpp_mode: "bpp_4_manual",
  });
  const heads: [string, Buf][] = [
    ["deep_asleep", deep.head()],
    ["deep_roar", deep.head({ talk: 1, lit: 2 })],
    ["deep_dark", deep.head({ lit: 0 })],
    ["deep_awake", deep.head({ open: 1 })],
    ["deep_awake_roar", deep.head({ open: 1, talk: 1, lit: 2 })],
    ["deep_awake_dark", deep.head({ open: 1, lit: 0 })],
  ];
  for (const [name, b] of heads)
    write(name, b, palette(name, [b], 255), 8, { type: "regular_bg", bpp_mode: "bpp_4_auto" });
  for (const [risen, calm] of deep.SURFACING) {
    const [from, to] = colours([rgb(calm), rgb(risen)]).split(/,\s*(?=bn::color)/);
    deepSurfacing.push(`{ ${pal.of(risen)}, ${from}, ${to} }`);
  }
  for (const [name, red] of [
    ["wave", false],
    ["red_wave", true],
  ] as const) {
    const sizes = [0, 1, 2].map((size) => deep.wave(size, red));
    write(name, column(sizes), palette(name, sizes, 15), 4, { type: "sprite", height: 64, bpp_mode: "bpp_4" });
  }
  const behind = deep.fromBehind();
  const cells = [0, 1, 2, 3].map((i) => P.crop(behind, (i % 2) * 64, (i >> 1) * 64, 64, 64));
  write("sleeper", column(cells), palette("sleeper", cells, 15), 4, { type: "sprite", height: 64, bpp_mode: "bpp_4" });
}

// --- the title: greywash in the dark, what the lighthouse's beam shows, and what's under the water ------

const title = require("./bible/title.cjs");
{
  const darkness = title.dark();
  write("title_dark", darkness, palette("title_dark", [darkness], 255), 8, {
    type: "regular_bg",
    bpp_mode: "bpp_4_auto",
  });
  const lit = title.lit();
  write("title_lit", lit, palette("title_lit", [lit], 15), 4, { type: "regular_bg", bpp_mode: "bpp_4_manual" });
  const under = title.under();
  const halves = [0, 64].map((x) => P.crop(under, x, 0, 64, 32));
  write("title_under", column(halves), palette("title_under", halves, 15), 4, {
    type: "sprite",
    height: 32,
    bpp_mode: "bpp_4",
  });
}

// --- the ending: the dawn sky, the sun and the shore in front of it, and the player dancing (each pose
// as three 64x32 strips, like a portrait) -------------------------------------------------------------

{
  const sunrise = require("./bible/sunrise.cjs");
  const { DANCE } = require("./bible/trainers.cjs");
  for (const [name, b] of [
    ["dawn_sky", sunrise.sky()],
    ["dawn_shore", sunrise.shore()],
  ])
    write(name, b, palette(name, [b], 15), 4, { type: "regular_bg", bpp_mode: "bpp_4_manual" });
  const sun = sunrise.sun();
  write("dawn_sun", sun, palette("dawn_sun", [sun], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });
  const strips = ["left", "up", "right", "down"].flatMap((pose) =>
    [0, 1, 2].map((i) => P.crop(DANCE[pose], 0, i * 32, 64, 32)),
  );
  write("player_dance", column(strips), palette("player_dance", strips, 15), 4, {
    type: "sprite",
    height: 32,
    bpp_mode: "bpp_4",
  });
}

// --- the monsters: fronts as 9 32x32 cells a frame (sprites go up to 64x64), two frames; backs 64x64 ----

for (const id of new Set(MONSTER_IDS.map(artOf))) {
  const art = ART[id]();
  const cells = art.front.flatMap((f: Buf) => {
    const out: Buf[] = [];
    for (let cy = 0; cy < 3; cy++) for (let cx = 0; cx < 3; cx++) out.push(P.crop(f, cx * 32, cy * 32, 32, 32));
    return out;
  });
  const pal = palette(id, [...art.front, art.back], 15);
  write(`mon_${id}_front`, column(cells), pal, 4, { type: "sprite", height: 32, bpp_mode: "bpp_4" });
  write(`mon_${id}_back`, art.back, pal, 4, { type: "sprite", bpp_mode: "bpp_4" });
}

// --- small sprites: the "more" arrow, a lantern's glow at night and the emotes -------------------------

{
  const arrow = new P.Buf(8, 8);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j <= 2 - i; j++) arrow.pset(1 + j + i, 2 + i, ui.ACCENT), arrow.pset(5 - j - i, 2 + i, ui.ACCENT);
  write("arrow", arrow, palette("arrow", [arrow], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });

  // a warm pool, dithered thinner towards its edge; blended, so it lights what's under it
  const glow = new P.Buf(64, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x - 31.5, (y - 31.5) * 1.15) / 31;
      if (d < 1 && P.bt(x, y) < (1 - d) * 1.6) glow.pset(x, y, d < 0.45 ? R.lantern[3] : R.lantern[2]);
    }
  write("glow", glow, palette("glow", [glow], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });

  // the lighthouse lens's beam: a long narrow wedge one way and a short faint one the other, turned about its
  // middle and blended like the glow
  const beam = new P.Buf(64, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const dx = x - 31.5;
      const dy = y - 31.5;
      const far = Math.hypot(dx, dy) / 32;
      const off = Math.abs(Math.atan2(dy, Math.abs(dx)));
      const reach = dx > 0 ? 1 : 0.6;
      if (far > reach || off > 0.24 || far < 0.12) continue;
      const v = (1 - far / reach) * 1.9 + (1 - off / 0.24) * 0.6;
      if (P.bt(x, y) < v) beam.pset(x, y, off < 0.09 ? R.bone[4] : R.lantern[3]);
    }
  write("beam", beam, palette("beam", [beam], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });

  // a candlelit map's pools of light: a disc never drawn, only used as the sprite window that keeps the
  // dark off (scaled up round a lit candle, down round the player)
  const light = new P.Buf(64, 64);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) if (Math.hypot(x - 31.5, (y - 31.5) * 1.15) < 31.5) light.pset(x, y, R.bone[4]);
  write("light", light, palette("light", [light], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });

  // a candle's flame, three flickers: a teardrop, white at its heart, lantern gold round it
  const flames = [0, 1, 2].map((frame) => {
    const b = new P.Buf(8, 16);
    const lean = [0, 0.6, -0.5][frame];
    const height = [9, 10, 8][frame];
    for (let y = 0; y < height; y++) {
      const t = y / (height - 1);
      const r = Math.sin(t * Math.PI * 0.9) * 2.2;
      const cx = 3.5 + lean * (1 - t);
      for (let x = 0; x < 8; x++) {
        const d = Math.abs(x - cx);
        if (d > r) continue;
        const heart = d < r * 0.45 && t > 0.45;
        b.pset(x, 15 - height + y, heart ? R.bone[4] : t > 0.35 ? R.lantern[3] : R.lantern[2]);
      }
    }
    return b;
  });
  write("flame", column(flames), palette("flame", flames, 15), 4, { type: "sprite", height: 16, bpp_mode: "bpp_4" });

  // an emote over someone's head: "!" (a trainer has seen you) and "?", in a bone bubble with a tail
  const marks = ["!", "?"].map((mark) => {
    const b = new P.Buf(16, 16);
    for (let y = 0; y < 12; y++)
      for (let x = 2; x < 14; x++) {
        const corner = (x === 2 || x === 13) && (y === 0 || y === 11);
        if (corner) continue;
        const edge = x === 2 || x === 13 || y === 0 || y === 11;
        b.pset(x, y, edge ? R.outline[0] : R.bone[4]);
      }
    for (let i = 0; i < 3; i++) {
      b.pset(6 + i, 12 + i, R.outline[0]);
      if (i < 2) b.pset(7 + i, 12 + i, R.bone[4]);
    }
    const ink = R.outline[0];
    if (mark === "!") {
      for (let y = 2; y < 8; y++) b.pset(7, y, ink), b.pset(8, y, ink);
      b.pset(7, 9, ink), b.pset(8, 9, ink);
    } else {
      for (const [x, y] of [
        [6, 3],
        [7, 2],
        [8, 2],
        [9, 3],
        [9, 4],
        [8, 5],
        [7, 6],
        [7, 7],
        [7, 9],
      ])
        b.pset(x, y, ink);
    }
    return b;
  });
  // an eye's glint, for the evolution: a bright point with a soft cross
  const glint = new P.Buf(8, 8);
  for (const [x, y, c] of [
    [3, 3, R.bone[4]],
    [4, 3, R.bone[4]],
    [3, 4, R.bone[4]],
    [4, 4, R.bone[4]],
    [3, 2, R.bone[2]],
    [4, 5, R.bone[2]],
    [2, 4, R.bone[2]],
    [5, 3, R.bone[2]],
  ])
    glint.pset(x, y, c);
  write("glint", glint, palette("glint", [glint], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });
  write("emote", column(marks), palette("emote", marks, 15), 4, { type: "sprite", height: 16, bpp_mode: "bpp_4" });
}

// --- the font: 8x16 cells, ascii 33 to 126 then the extra characters, each with its drop shadow (the
// widths start at the space, 32, but the sheet doesn't: butano draws no glyph for it) -------------

const EXTRA = ["é"];
{
  const chars = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), ...EXTRA];
  const cells = chars.slice(1).map((ch) => {
    const cell = new P.Buf(8, 16);
    ui.text(cell, 0, 3, ch, ui.BRIGHT, ui.INK);
    return cell;
  });
  const widths = chars.map((ch) => ui.glyph(ch)[0].length + 1);
  for (const [i, w] of widths.entries()) if (w > 8) throw new Error(`"${chars[i]}" is ${w}px wide, more than its cell`);
  const sheet = column(cells);
  const pal = write("font", sheet, palette("font", [sheet], 15), 4, { type: "sprite", height: 16, bpp_mode: "bpp_4" });
  // the same font in the ui's dim colour, for labels and options not chosen
  const bright = pal.rgb.findIndex((c) => dist2(c, rgb(ui.BRIGHT)) === 0);
  const dim = { ...pal, rgb: pal.rgb.map((c, i) => (i === bright ? rgb(ui.DIM) : c)) };
  write("font_dim", new P.Buf(8, 8), dim, 4, { type: "sprite_palette", bpp_mode: "bpp_4" });
  const quote = (ch: string) => `"${ch}"`;
  writeFileSync(
    join(include, "nk_font.h"),
    [
      "// generated by tools/assets.ts; do not edit",
      "#ifndef NK_FONT_H",
      "#define NK_FONT_H",
      "",
      '#include "bn_sprite_font.h"',
      '#include "bn_sprite_items_font.h"',
      '#include "bn_utf8_characters_map.h"',
      "",
      "namespace nk",
      "{",
      "",
      `constexpr bn::utf8_character font_utf8_characters[] = { ${EXTRA.map(quote).join(", ")} };`,
      "",
      "// each glyph's width with its spacing, ascii 32 to 126 then the extra characters",
      `constexpr int8_t font_character_widths[] = { ${widths.join(", ")} };`,
      "",
      "constexpr bn::span<const bn::utf8_character> font_utf8_characters_span(font_utf8_characters);",
      "constexpr auto font_utf8_characters_map = bn::utf8_characters_map<font_utf8_characters_span>();",
      "constexpr bn::sprite_font font(",
      "    bn::sprite_items::font, font_utf8_characters_map.reference(), font_character_widths);",
      "",
      "}",
      "",
      "#endif",
      "",
    ].join("\n"),
  );
}

// --- the location popup's panel, drawn in the ui's frame: a sign for short names, then the left end of
// a longer one, which the game mirrors for its right end ---------------------------------------------

const POPUP = { w: 64, h: 20 };
{
  const signs = [POPUP.w, POPUP.w * 2].map((w) => {
    const sign = new P.Buf(64, 32);
    ui.panel(sign, 0, 0, w, POPUP.h);
    return sign;
  });
  write("popup", column(signs), palette("popup", signs, 15), 4, { type: "sprite", height: 32, bpp_mode: "bpp_4" });
}

// --- the cartridge label (256x224, saved at 2x): the title, with the beam across the name --------------

{
  const label = new P.Buf(256, 224);
  const darkness = title.dark();
  const lit = title.lit();
  const mix = (a: number, b: number) => {
    const [p, q] = [P.unpack(a), P.unpack(b)];
    return P.col([0, 1, 2].map((i) => Math.round(p[i] * 0.4 + q[i] * 0.6)));
  };
  // the name is to the right on the screen, which is a little narrower: moved over to the middle
  const top = 36;
  const left = 12;
  const lamp = title.LAMP;
  for (let y = 0; y < 224; y++)
    for (let x = 0; x < 256; x++) {
      // past the painting's edges, it folds back on itself
      const sx = x + left > 255 ? 510 - x - left : x + left;
      const sy = Math.min(159, Math.abs(y - top));
      const out = x + left - lamp.x;
      const beam = out > 0 && Math.abs(y - top - lamp.y) < 2 + out * 0.52;
      label.pset(x, y, beam ? mix(darkness.get(sx, sy), lit.get(sx, sy)) : darkness.get(sx, sy));
    }
  // the printed strips, top and bottom
  const strip = (y0: number, y1: number, text: string) => {
    for (let y = y0; y < y1; y++)
      for (let x = 0; x < 256; x++) label.pset(x, y, y === (y0 === 0 ? y1 - 1 : y0) ? ui.EDGE : ui.INK);
    const words = new P.Buf(ui.textWidth(text) + 1, 10);
    ui.text(words, 0, 0, text, ui.DIM);
    blit(label, words.scaled(2), 8, y0 + 4);
  };
  strip(0, 26, "GBA PAK");
  strip(202, 224, "GBA-NKMN");
  P.save(label.scaled(2), join(gen, "label.png"));
}

// --- the world: maps and scripts; the game's data -----------------------------------------------------

buildData(include, source);

buildWorld(
  { root, gen, include, source },
  SPRITES.map(([name]) => name),
);

// --- the sizes and palettes the code needs ------------------------------------------------------------

writeFileSync(
  join(include, "nk_assets.h"),
  [
    "// generated by tools/assets.ts; do not edit",
    "#ifndef NK_ASSETS_H",
    "#define NK_ASSETS_H",
    "",
    '#include "bn_color.h"',
    '#include "bn_sprite_item.h"',
    ...SPRITES.map(([name]) => `#include "bn_sprite_items_char_${name}.h"`),
    ...BACKDROPS.map((kind) => `#include "bn_regular_bg_items_battle_${kind}.h"`),
    "",
    "namespace nk::assets",
    "{",
    "",
    "// the backdrop, behind everything: the darkest night, in the gba's 5 bits per channel",
    `constexpr bn::color backdrop(${rgb(P.col(R.night[0]))
      .map((v) => v >> 3)
      .join(", ")});`,
    "",
    "// a monster's silhouette, in the evolution's fog: the outline colour",
    `constexpr bn::color silhouette(${rgb(P.col(R.outline[0]))
      .map((v) => v >> 3)
      .join(", ")});`,
    "",
    "// the location popup's panel, inside its 64x32 sprite",
    `constexpr int popup_width = ${POPUP.w};`,
    `constexpr int popup_height = ${POPUP.h};`,
    "",
    "// the text box's panel, in screen pixels",
    `constexpr int text_box_x = ${TEXT_BOX.x};`,
    `constexpr int text_box_y = ${TEXT_BOX.y};`,
    `constexpr int text_box_width = ${TEXT_BOX.w};`,
    `constexpr int text_box_height = ${TEXT_BOX.h};`,
    "",
    "// the ui layer's tiles, by name",
    "enum class ui_tile : uint16_t",
    "{",
    ...UI_TILES.names.map((n) => `    ${n},`),
    "};",
    "",
    "// the characters' sprite sheets, by the maps' sprite ids",
    "constexpr const bn::sprite_item* characters[] = {",
    ...SPRITES.map(([name]) => `    &bn::sprite_items::char_${name},`),
    "};",
    "",
    "// night colours, for the palettes that change with the time of day",
    ...nights,
    "",
    "constexpr const bn::color* character_nights[] = {",
    ...SPRITES.map(([name]) => `    char_${name}_night,`),
    "};",
    "",
    "// the sea's colours that only show deepcaller once it's up: where they are in its palette, the plain",
    "// water they start as, and what they become",
    "struct surfacing_colour",
    "{",
    "    int index;",
    "    bn::color calm;",
    "    bn::color risen;",
    "};",
    "",
    `constexpr surfacing_colour deep_surfacing[] = { ${deepSurfacing.join(", ")} };`,
    "",
    "// the title's lamp, and the top left of what's under the water, in screen pixels",
    `constexpr int title_lamp_x = ${title.LAMP.x};`,
    `constexpr int title_lamp_y = ${title.LAMP.y};`,
    `constexpr int title_under_x = ${title.UNDER.x};`,
    `constexpr int title_under_y = ${title.UNDER.y};`,
    "",
    "// the battle backdrops, by the maps' backdrop ids, and their night colours (nullptr indoors)",
    "constexpr const bn::regular_bg_item* backdrops[] = {",
    ...BACKDROPS.map((kind) => `    &bn::regular_bg_items::battle_${kind},`),
    "};",
    "",
    "constexpr const bn::color* backdrop_nights[] = {",
    ...BACKDROPS.map((kind) => `    ${INDOOR_BACKDROPS.includes(kind) ? "nullptr" : `battle_${kind}_night`},`),
    "};",
    "",
    "}",
    "",
    "#endif",
    "",
  ].join("\n"),
);

console.log(
  `assets: ${SPRITES.map(([n]) => n).join(", ")}, fog, ui, battle, monsters, arrow, glow, font, popup, label, shadow, blades, world, data`,
);
