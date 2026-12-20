// turns the art bible (tools/bible) into butano's inputs in gen/: indexed bmps with their json in
// gen/graphics, the font's widths in gen/include, and the cartridge label. run from the game's
// directory: bun tools/assets.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { encodeBmp, type Rgb } from "./bmp.ts";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: the bible's modules are untyped
type Buf = any;
const { P, RAMPS: R } = require("./bible/palette.cjs");
const scene = require("./bible/scene.cjs");
const { all: player, toBuf } = require("./bible/player.cjs");
const ui = require("./bible/ui.cjs");
const { f0: frog } = require("./bible/frog.cjs");

const gen = join(import.meta.dir, "..", "gen");
const graphics = join(gen, "graphics");
const include = join(gen, "include");
mkdirSync(graphics, { recursive: true });
mkdirSync(include, { recursive: true });

const rgb = (c: number): Rgb => P.unpack(c);
const dist2 = (a: Rgb, b: Rgb) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// never drawn: index 0 is transparent
const CLEAR: Rgb = [255, 0, 255];

/**
 * A palette for a set of images: their opaque colours, index 0 left clear. While there are more than
 * `max`, the pair whose merge changes the fewest pixels the least is merged, rarer into commoner, and
 * reported, so the art review can see what the hardware cost.
 */
function palette(name: string, images: Buf[], max: number) {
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
  const colours = [...counts.keys()].sort((a, b) => (counts.get(b) as number) - (counts.get(a) as number));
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
}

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

// --- hollowmere: the test screen, without its actors, at the top left of a 256x256 background -----

{
  const stage = scene.render(false, { actors: false });
  const bg = new P.Buf(256, 256);
  blit(bg, stage, 0, 0);
  write("hollowmere", bg, palette("hollowmere", [stage], 255), 8, { type: "regular_bg", bpp_mode: "bpp_8" });
}

// --- the player: down, up and right, three frames each (stand, step, step); left is right flipped --

{
  const frames = [...player.front, ...player.back, ...player.side].map(toBuf);
  write("player", column(frames), palette("player", frames, 15), 4, { type: "sprite", height: 32, bpp_mode: "bpp_4" });
}

// --- the cloaked figure, from behind, where it stands in the test screen --------------------------

{
  const cloak = scene.cloaked(false);
  write("cloak", cloak, palette("cloak", [cloak], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });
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
  write("font", sheet, palette("font", [sheet], 15), 4, { type: "sprite", height: 16, bpp_mode: "bpp_4" });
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

// --- the location popup's panel: a sign sized for its name, drawn in the ui's frame ---------------

const POPUP = { name: "Hollowmere", w: 64, h: 20 };
{
  const panel = new P.Buf(64, 32);
  ui.panel(panel, 0, 0, POPUP.w, POPUP.h);
  if (ui.textWidth(POPUP.name) > POPUP.w - 8) throw new Error(`"${POPUP.name}" doesn't fit the popup`);
  write("popup", panel, palette("popup", [panel], 15), 4, { type: "sprite", bpp_mode: "bpp_4" });
}

// --- the cartridge label (128x112, saved at 4x) -----------------------------------------------------

{
  const label = new P.Buf(128, 112);
  blit(label, P.crop(scene.render(true, { actors: false }), 40, 8, 128, 112), 0, 0);
  // the printed strips, top and bottom
  const strip = (y0: number, y1: number, text: string) => {
    for (let y = y0; y < y1; y++)
      for (let x = 0; x < 128; x++) label.pset(x, y, y === (y0 === 0 ? y1 - 1 : y0) ? ui.EDGE : ui.INK);
    ui.text(label, 4, y0 + 2, text, ui.DIM);
  };
  // the name at 2x, with its shadow
  const nameW = ui.textWidth("Nokémon");
  const name = new P.Buf(nameW + 1, 10);
  ui.text(name, 0, 0, "Nokémon", ui.BRIGHT, ui.INK);
  blit(label, name.scaled(2), Math.floor((128 - name.w * 2) / 2), 18);
  // the fog-frog, cropped to its ink, low in the middle
  const bb = P.bounds(frog);
  blit(label, P.crop(frog, bb.x, bb.y, bb.w, bb.h), Math.floor((128 - bb.w) / 2), 100 - bb.h);
  strip(0, 13, "GBA PAK");
  strip(101, 112, "GBA-NKMN");
  P.save(label.scaled(4), join(gen, "label.png"));
}

// --- where things stand, and the sizes the code needs ------------------------------------------------

const TILE = 16;
writeFileSync(
  join(include, "nk_assets.h"),
  [
    "// generated by tools/assets.ts; do not edit",
    "#ifndef NK_ASSETS_H",
    "#define NK_ASSETS_H",
    "",
    "namespace nk::assets",
    "{",
    "",
    "// the test screen, in 16px tiles",
    `constexpr int map_columns = ${scene.day.w / TILE};`,
    `constexpr int map_rows = ${scene.day.h / TILE};`,
    "// the tile the player starts on, by the lantern",
    `constexpr int player_column = ${Math.round(scene.PLAYER.x / TILE)};`,
    `constexpr int player_row = ${Math.round((scene.PLAYER.y + 32) / TILE) - 1};`,
    "// the backdrop, behind everything: the darkest night, in the gba's 5 bits per channel",
    `constexpr int backdrop_red = ${rgb(P.col(R.night[0]))[0] >> 3};`,
    `constexpr int backdrop_green = ${rgb(P.col(R.night[0]))[1] >> 3};`,
    `constexpr int backdrop_blue = ${rgb(P.col(R.night[0]))[2] >> 3};`,
    "// the cloaked figure's top left, in screen pixels",
    `constexpr int cloak_x = ${scene.CLOAK.x};`,
    `constexpr int cloak_y = ${scene.CLOAK.y};`,
    "// the location popup's panel, inside its 64x32 sprite",
    `constexpr int popup_width = ${POPUP.w};`,
    `constexpr int popup_height = ${POPUP.h};`,
    `constexpr const char* popup_name = "${POPUP.name}";`,
    "",
    "}",
    "",
    "#endif",
    "",
  ].join("\n"),
);

console.log("assets: hollowmere, player, cloak, font, popup, label");
