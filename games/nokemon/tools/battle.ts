// the battle's and the menus' art: the ui layer's tiles (the bible's panel as a 9-slice, and the hp and
// experience bars), the marsh battle backdrop, the jar and the menu cursor. painted here, written by
// tools/assets.ts.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: codixel is untyped
type Buf = any;
const { P, RAMPS: R } = require("./bible/palette.cjs");
const ui = require("./bible/ui.cjs");

/** the bars' colours by how full: [top row, the rest] */
export const BAR_COLOURS = {
  good: [R.marsh[5], R.marsh[4]],
  mid: [R.lantern[3], R.lantern[2]],
  low: [R.earth[4], R.earth[3]],
  exp: [R.fog[2], R.fog[1]],
};
export type Bar = keyof typeof BAR_COLOURS;
export const BARS = Object.keys(BAR_COLOURS) as Bar[];

/**
 * the ui layer's 8x8 tiles, in order: blank, the panel's 9 slices (top left to bottom right), then for
 * each bar 9 tiles filled 0 to 8 px. bars sit on the panel's fill: hp 4 px high, experience 2.
 */
export function uiTiles() {
  const names: string[] = ["blank"];
  const tiles: Buf[] = [new P.Buf(8, 8)];
  // a 24x24 panel holds every slice: its corners, edges and middle
  const whole = new P.Buf(24, 24);
  ui.panel(whole, 0, 0, 24, 24);
  for (const [row, ry] of [
    ["top", 0],
    ["middle", 8],
    ["bottom", 16],
  ] as const)
    for (const [column, rx] of [
      ["left", 0],
      ["centre", 8],
      ["right", 16],
    ] as const) {
      names.push(`panel_${row}_${column}`);
      tiles.push(P.crop(whole, rx, ry, 8, 8));
    }
  for (const bar of BARS) {
    const [top, rest] = BAR_COLOURS[bar];
    const rows = bar === "exp" ? [3, 4] : [2, 3, 4, 5];
    for (let fill = 0; fill <= 8; fill++) {
      const t = new P.Buf(8, 8);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const at = rows.indexOf(y);
          t.pset(x, y, at < 0 ? ui.PANEL : x >= fill ? ui.INK : at === 0 && bar !== "exp" ? top : rest);
        }
      names.push(`${bar}_${fill}`);
      tiles.push(t);
    }
  }
  const sheet = new P.Buf(8, 8 * tiles.length);
  tiles.forEach((t: Buf, i: number) => {
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) if (t.get(x, y) >>> 24) sheet.pset(x, i * 8 + y, t.get(x, y));
  });
  return { sheet, names };
}

/** where things stand on the battle screen: the pads' centres, in screen pixels */
export const PADS = { foe: { x: 176, y: 62 }, player: { x: 64, y: 116 } };

/**
 * the marsh by day, as a 256x256 background with the screen at its top left: a pale misty sky, a
 * treeline, a band of fog, open water and the two pads of trodden ground the monsters stand on.
 */
export function backdrop() {
  const b = new P.Buf(256, 256);
  const horizon = 44;
  for (let y = 0; y < 160; y++)
    for (let x = 0; x < 240; x++) {
      if (y < horizon) {
        // the sky: fog, palest low down
        const v = y / horizon + (P.fbm(x * 0.03, y * 0.08, 2, 31) - 0.5) * 0.25;
        b.pset(x, y, [R.water[3], R.fog[0], R.fog[1]][P.band(Math.max(0, Math.min(1, v)), 3, x, y, 0.35)]);
      } else {
        // the marsh: darker towards the viewer, with pools of still water
        const pool = P.fbm(x * 0.025, y * 0.09, 3, 32);
        if (pool > 0.62 && y < 112 && y > horizon + 4) {
          b.pset(x, y, pool > 0.67 ? R.water[2] : R.water[1]);
          continue;
        }
        const v = 1 - (y - horizon) / 110 + (P.fbm(x * 0.05, y * 0.12, 2, 33) - 0.5) * 0.3;
        b.pset(x, y, [R.marsh[1], R.marsh[2], R.marsh[3]][P.band(Math.max(0, Math.min(1, v)), 3, x, y, 0.3)]);
      }
    }
  // the treeline, far off and greyed by the fog, then a bank of fog over its foot
  for (let x = 0; x < 240; x++) {
    const h = 14 + Math.round(P.fbm(x * 0.06, 0, 3, 34) * 18);
    for (let y = horizon - h; y < horizon; y++) b.pset(x, y, y < horizon - h + 3 ? R.slate[3] : R.slate[2]);
    for (let y = horizon - 8; y < horizon + 6; y++)
      if (P.bt(x, y) < 1 - Math.abs(y - (horizon - 2)) / 8) b.pset(x, y, R.fog[y < horizon - 2 ? 1 : 0]);
  }
  // clumps of reeds along the far edge of the marsh
  for (let cx = 6; cx < 240; cx += 14 + Math.floor(P.hash(cx, 5, 35) * 26)) {
    const blades = 3 + Math.floor(P.hash(cx, 6, 35) * 3);
    for (let i = 0; i < blades; i++) {
      const x = cx + i * 2 - blades;
      const h = 4 + Math.floor(P.hash(cx, i, 36) * 6);
      for (let y = horizon + 2 - h; y <= horizon + 2; y++)
        b.pset(x + (y < horizon - h / 2 ? i % 2 : 0), y, y < horizon + 3 - h ? R.reed[2] : R.reed[1]);
    }
  }
  const pad = (cx: number, cy: number, rx: number, ry: number) => {
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++) {
        const d = Math.hypot(x / rx, y / ry);
        if (d > 1) continue;
        const rim = d > 0.86;
        const speck = P.hash(cx + x, cy + y, 37) < 0.06;
        b.pset(cx + x, cy + y, rim ? R.marsh[1] : y < -ry * 0.3 ? R.earth[3] : speck ? R.earth[1] : R.earth[2]);
      }
  };
  pad(PADS.foe.x, PADS.foe.y, 44, 8);
  pad(PADS.player.x, PADS.player.y, 52, 9);
  return b;
}

/** the jar, 16x16: upright, tipped left, tipped right (its wobbles), and open (a monster going in) */
export function jar() {
  const glass = [R.water[2], R.water[4], R.fog[2]];
  const upright = (open: boolean) => {
    const b = new P.Buf(16, 16);
    for (let y = 4; y < 15; y++) {
      // round-shouldered: a narrow neck, then the full body
      const half = y < 6 ? 3 : y < 7 ? 4 : 5;
      for (let dx = -half; dx < half; dx++) {
        const edge = dx === -half || dx === half - 1 || y === 14 || (y === 6 && Math.abs(dx + 0.5) > 2.5);
        const shine = dx === -half + 1 && y > 6 && y < 13;
        b.pset(8 + dx, y, edge ? R.outline[0] : shine ? glass[2] : y > 10 ? glass[1] : glass[0]);
      }
    }
    if (!open)
      for (let x = 5; x < 11; x++) {
        b.pset(x, 2, R.wood[3]);
        b.pset(x, 3, R.wood[2]);
      }
    return b;
  };
  // tipped about its base: each row shifts by how high it is
  const tip = (src: Buf, dir: number) => {
    const b = new P.Buf(16, 16);
    for (let y = 0; y < 16; y++) {
      const shift = dir * Math.floor((14 - y) / 5);
      for (let x = 0; x < 16; x++) if (src.get(x, y) >>> 24) b.pset(x + shift, y, src.get(x, y));
    }
    return b;
  };
  const shut = upright(false);
  return [shut, tip(shut, -1), tip(shut, 1), upright(true)];
}

/** the menu cursor, 8x8: the bible's lantern-coloured pointer */
export function cursor() {
  const b = new P.Buf(8, 8);
  ui.cursor(b, 1, 0);
  return b;
}
