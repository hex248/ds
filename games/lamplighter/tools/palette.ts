// lamplighter's palette: japanese woodblock by polyducks (lospec), twelve colours, and nothing
// else. index 0 is clear; the named colours follow in this order, so their C names (COL_*) are fixed.
//
// light is drawn by walking each colour down its own chain (`darker`) one step per light level, so
// a lit stone path sinks through mist and night into ink as the lantern's pool fades, and up its
// `warmer` chain in the hot heart of a flame's pool.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: codixel is untyped
export const P: any = require("../../shared/tools/vendor/codixel/pixel.js");
// biome-ignore lint/suspicious/noExplicitAny: codixel's buffer
export type Buf = any;

export const COLOURS = {
  ink: "#2b2821",
  bark: "#624c3c",
  blush: "#d9ac8b",
  paper: "#e3cfb4",
  night: "#243d5c",
  mist: "#5d7275",
  teal: "#5c8b93",
  stone: "#b1a58d",
  red: "#b03a48",
  glow: "#d4804d",
  flame: "#e0c872",
  bamboo: "#3e6958",
} as const;

export type Colour = keyof typeof COLOURS;
export const NAMES = Object.keys(COLOURS) as Colour[];

/** one step darker, towards the night: every chain ends in ink */
const darker: Record<Colour, Colour> = {
  ink: "ink",
  bark: "ink",
  blush: "bark",
  paper: "stone",
  night: "ink",
  mist: "night",
  teal: "mist",
  stone: "mist",
  red: "bark",
  glow: "red",
  flame: "glow",
  bamboo: "night",
};

/** one step warmer, in the hot heart of a flame's pool */
const warmer: Record<Colour, Colour> = {
  ink: "bark",
  bark: "glow",
  blush: "paper",
  paper: "paper",
  night: "mist",
  mist: "stone",
  teal: "stone",
  stone: "blush",
  red: "glow",
  glow: "flame",
  flame: "flame",
  bamboo: "teal",
};

/** light levels: 0 is the dark, FULL is a colour as it is, FULL + 1 is warmed by a flame */
export const LIGHT_FULL = 4;
export const LIGHT_LEVELS = LIGHT_FULL + 2;

/** a colour's palette index (1..12) */
export const index = (c: Colour) => NAMES.indexOf(c) + 1;

/** each light level's stand-in for every palette index, index 0 staying clear */
export function shadeTable(): number[][] {
  const table: number[][] = [];
  for (let level = 0; level < LIGHT_LEVELS; level++) {
    const row = [0];
    for (const name of NAMES) {
      let c: Colour = name;
      if (level > LIGHT_FULL) c = warmer[c];
      for (let s = level; s < LIGHT_FULL; s++) c = darker[c];
      row.push(index(c));
    }
    table.push(row);
  }
  return table;
}

const rgbOf = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
/** a colour as codixel's packed pixel */
export const col = (c: Colour): number => P.col(rgbOf(COLOURS[c]));
export const rgb = (c: Colour) => rgbOf(COLOURS[c]);

/** a codixel pixel's palette index; anything not in the palette is a mistake */
export function indexOfPixel(p: number): number {
  if (!(p >>> 24)) return 0;
  const [r, g, b] = P.unpack(p);
  const i = NAMES.findIndex((n) => {
    const [cr, cg, cb] = rgb(n);
    return cr === r && cg === g && cb === b;
  });
  if (i < 0) throw new Error(`colour ${r},${g},${b} isn't in the palette`);
  return i + 1;
}

/** a grid of characters drawn into a buffer: `key` maps characters to colours, '.' and ' ' are clear */
export function grid(rows: string[], key: Record<string, Colour>): Buf {
  const w = Math.max(...rows.map((r) => r.length));
  const b = new P.Buf(w, rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " ") continue;
      const c = key[ch];
      if (!c) throw new Error(`no colour for '${ch}'`);
      b.pset(x, y, col(c));
    }
  });
  return b;
}

/** the character key the sprites are drawn with */
export const KEY: Record<string, Colour> = {
  k: "ink",
  b: "bark",
  s: "blush",
  p: "paper",
  n: "night",
  m: "mist",
  t: "teal",
  o: "stone",
  r: "red",
  g: "glow",
  y: "flame",
  B: "bamboo",
};
