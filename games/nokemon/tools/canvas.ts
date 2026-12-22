// a map's painted layers, as the game streams them: 8x8 tiles in 4bpp, each tile using one of up to 14
// banks of 15 colours (the other two banks are the fog's and the ui's). the banks are planned once for
// a whole palette family (every outdoor map shares one), so connected maps match colour for colour.
// source/canvas_bg.cpp streams the tiles into video memory as the camera moves.
// a layer's tiles are numbered in 16 bits; a layer with more unique tiles than that is an error.

import type { Rgb } from "./daylight.ts";

/** a layer: width x height pixels, each a 15-bit gba colour, or -1 where it's clear */
export interface Layer {
  w: number;
  h: number;
  px: Int32Array;
}

export const BANKS = 14;
const BANK_COLOURS = 15;

/** 8 bits a channel into a 15-bit gba colour */
export const to15 = ([r, g, b]: Rgb) =>
  Math.round((r * 31) / 255) | (Math.round((g * 31) / 255) << 5) | (Math.round((b * 31) / 255) << 10);
export const from15 = (c: number): Rgb => [c & 31, (c >> 5) & 31, (c >> 10) & 31].map((v) => (v * 255) / 31) as Rgb;
const dist = (a: number, b: number) =>
  ((a & 31) - (b & 31)) ** 2 + (((a >> 5) & 31) - ((b >> 5) & 31)) ** 2 + (((a >> 10) & 31) - ((b >> 10) & 31)) ** 2;

export function emptyLayer(w: number, h: number): Layer {
  return { w, h, px: new Int32Array(w * h).fill(-1) };
}

/** a tile's colours cut down to a bank's worth, merging the closest pairs */
function trimmed(colours: number[]) {
  const set = [...colours];
  while (set.length > BANK_COLOURS) {
    let best = [0, 1];
    let cost = Number.POSITIVE_INFINITY;
    for (let i = 0; i < set.length; i++)
      for (let j = i + 1; j < set.length; j++)
        if (dist(set[i], set[j]) < cost) [cost, best] = [dist(set[i], set[j]), [i, j]];
    set.splice(best[1], 1);
  }
  return set;
}

/** each 8x8 tile's colours and how many pixels each has */
function tileHistograms(layer: Layer) {
  const out: Map<number, number>[] = [];
  for (let ty = 0; ty < layer.h / 8; ty++)
    for (let tx = 0; tx < layer.w / 8; tx++) {
      const h = new Map<number, number>();
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const c = layer.px[(ty * 8 + y) * layer.w + tx * 8 + x];
          if (c >= 0) h.set(c, (h.get(c) ?? 0) + 1);
        }
      if (h.size) out.push(h);
    }
  return out;
}

/** how far a tile's pixels move when drawn with a bank's nearest colours */
const bankError = (h: Map<number, number>, bank: number[]) => {
  let e = 0;
  for (const [c, n] of h) {
    let best = Number.POSITIVE_INFINITY;
    for (const b of bank) best = Math.min(best, dist(c, b));
    e += best * n;
  }
  return e;
};

/** the bank a tile is drawn with: the one that moves its pixels least */
export function bestBank(h: Map<number, number>, banks: number[][]) {
  let best = 0;
  let cost = Number.POSITIVE_INFINITY;
  for (const [i, bank] of banks.entries()) {
    const e = bankError(h, bank);
    if (e < cost) [cost, best] = [e, i];
    if (e === 0) break;
  }
  return best;
}

/**
 * plans the banks for a family's layers. tiles with the same colours are pooled; banks start as an even
 * spread of the pools, then each round every pool goes to the bank that draws it best, and each bank
 * picks the 15 colours that draw its pools best (a pool's error is how far its pixels move to the
 * nearest colour, so a bank's error is just each colour's weight times its distance to the nearest).
 */
export function planBanks(layers: Layer[], name: string) {
  const pools = new Map<string, Map<number, number>>();
  for (const layer of layers)
    for (const h of tileHistograms(layer)) {
      const key = [...h.keys()].sort((a, b) => a - b).join();
      const pool = pools.get(key);
      if (!pool) pools.set(key, new Map(h));
      else for (const [c, n] of h) pool.set(c, (pool.get(c) ?? 0) + n);
    }
  const all = [...pools.values()];
  const weight = (p: Map<number, number>) => [...p.values()].reduce((a, b) => a + b, 0);
  // seeds: the heaviest pools that aren't drawn well by the seeds before them
  let banks: number[][] = [];
  for (const p of [...all].sort((a, b) => weight(b) - weight(a))) {
    if (banks.length >= BANKS) break;
    const colours = trimmed([...p.keys()]);
    if (!banks.some((b) => bankError(p, b) === 0)) banks.push(colours);
  }
  const pick = (weights: Map<number, number>) => {
    const chosen: number[] = [];
    const near = new Map([...weights.keys()].map((c) => [c, Number.POSITIVE_INFINITY]));
    while (chosen.length < BANK_COLOURS && chosen.length < weights.size) {
      let best = -1;
      let gain = -1;
      for (const cand of weights.keys()) {
        if (chosen.includes(cand)) continue;
        let g = 0;
        for (const [c, w] of weights) g += Math.max(0, Math.min(near.get(c) as number, 1e9) - dist(c, cand)) * w;
        if (g > gain) [gain, best] = [g, cand];
      }
      chosen.push(best);
      for (const c of weights.keys()) near.set(c, Math.min(near.get(c) as number, dist(c, best)));
    }
    return chosen;
  };
  let total = Number.POSITIVE_INFINITY;
  for (let round = 0; round < 12; round++) {
    const weights = banks.map(() => new Map<number, number>());
    let error = 0;
    for (const p of all) {
      const b = bestBank(p, banks);
      error += bankError(p, banks[b]);
      for (const [c, n] of p) weights[b].set(c, (weights[b].get(c) ?? 0) + n);
    }
    if (error >= total) break;
    total = error;
    banks = weights.map((w, i) => (w.size ? pick(w) : banks[i]));
  }
  if (total > 0) {
    const pixels = all.reduce((a, p) => a + weight(p), 0);
    console.log(`  ${name}: ${banks.length} banks, mean error ${(total / pixels).toFixed(3)} (5-bit steps squared)`);
  }
  return banks;
}

/** the family's palette: per bank, index 0 clear then its colours, padded to 16 */
export function bankPalette(banks: number[][]) {
  const out: number[] = [];
  for (let i = 0; i < BANKS; i++) {
    const bank = banks[i] ?? [];
    out.push(0, ...bank, ...Array.from({ length: 15 - bank.length }, () => 0));
  }
  return out;
}

/**
 * a layer as tiles (32 bytes each, repeats merged) and cells (tile index | bank << 16), row by row.
 * tile 0 is always blank.
 */
export function encodeLayer(layer: Layer, banks: number[][]) {
  const columns = layer.w / 8;
  const rows = layer.h / 8;
  const tiles: Uint8Array[] = [new Uint8Array(32)];
  const index = new Map<string, number>([[new Uint8Array(32).join(), 0]]);
  const cells = new Uint32Array(columns * rows);
  let lossy = 0;
  for (let ty = 0; ty < rows; ty++)
    for (let tx = 0; tx < columns; tx++) {
      const px: number[] = [];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) px.push(layer.px[(ty * 8 + y) * layer.w + tx * 8 + x]);
      const h = new Map<number, number>();
      for (const c of px) if (c >= 0) h.set(c, (h.get(c) ?? 0) + 1);
      if (!h.size) continue;
      const bank = bestBank(h, banks);
      if (bankError(h, banks[bank])) lossy++;
      const colours = banks[bank];
      const nearest = (c: number) =>
        1 + colours.reduce((best, v, i) => (dist(c, v) < dist(c, colours[best]) ? i : best), 0);
      const tile = new Uint8Array(32);
      px.forEach((c, i) => {
        const v = c < 0 ? 0 : nearest(c);
        tile[i >> 1] |= i & 1 ? v << 4 : v;
      });
      const key = tile.join();
      let id = index.get(key);
      if (id === undefined) {
        id = tiles.push(tile) - 1;
        index.set(key, id);
      }
      cells[ty * columns + tx] = id | (bank << 16);
    }
  if (tiles.length > 0xffff) throw new Error(`a layer has ${tiles.length} unique tiles, more than 65535`);
  const out = new Uint8Array(tiles.length * 32);
  tiles.forEach((t, i) => {
    out.set(t, i * 32);
  });
  return { tiles: out, count: tiles.length, cells, lossy };
}

/** a layer back from its tiles and cells: what the game will show, -1 where it's clear */
export function decodeLayer(tiles: Uint8Array, cells: Uint32Array, w: number, h: number, palette: number[]): Layer {
  const px = new Int32Array(w * h).fill(-1);
  const columns = w / 8;
  for (let i = 0; i < cells.length; i++) {
    const id = cells[i] & 0xffff;
    if (!id) continue;
    const bank = cells[i] >> 16;
    const ox = (i % columns) * 8;
    const oy = Math.floor(i / columns) * 8;
    for (let p = 0; p < 64; p++) {
      const v = (tiles[id * 32 + (p >> 1)] >> ((p & 1) * 4)) & 15;
      if (v) px[(oy + (p >> 3)) * w + ox + (p & 7)] = palette[bank * 16 + v];
    }
  }
  return { w, h, px };
}
