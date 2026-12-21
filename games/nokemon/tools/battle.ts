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
/** the battle backdrops: where a map's battles take place (its "backdrop" property) */
export const BACKDROPS = [
  "marsh",
  "shore",
  "town",
  "substation",
  "chapel",
  "classroom",
  "ridge",
  "lantern_room",
] as const;
export type Backdrop = (typeof BACKDROPS)[number];
/** backdrops indoors, which the time of day doesn't tint */
export const INDOOR_BACKDROPS: Backdrop[] = ["substation", "chapel", "classroom", "lantern_room"];

const HORIZON = 44;
const band = (ramp: number[], v: number, x: number, y: number, strip = 0.3) =>
  ramp[P.band(Math.max(0, Math.min(1, v)), ramp.length, x, y, strip)];

/** a backdrop, 240x160 on a 256x256 bg: the sky and what's far off, the ground, and the two pads */
export function backdrop(kind: Backdrop = "marsh") {
  const b = new P.Buf(256, 256);
  const fogSky = (x: number, y: number) => {
    const v = y / HORIZON + (P.fbm(x * 0.03, y * 0.08, 2, 31) - 0.5) * 0.25;
    b.pset(x, y, band([R.water[3], R.fog[0], R.fog[1]], v, x, y, 0.35));
  };
  // a bank of fog lying along the horizon
  const fogBank = () => {
    for (let x = 0; x < 240; x++)
      for (let y = HORIZON - 8; y < HORIZON + 6; y++)
        if (P.bt(x, y) < 1 - Math.abs(y - (HORIZON - 2)) / 8) b.pset(x, y, R.fog[y < HORIZON - 2 ? 1 : 0]);
  };
  const pad = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    rim: number,
    top: number,
    body: number,
    speck: number,
  ) => {
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++) {
        const d = Math.hypot(x / rx, y / ry);
        if (d > 1) continue;
        const flecked = P.hash(cx + x, cy + y, 37) < 0.06;
        b.pset(cx + x, cy + y, d > 0.86 ? rim : y < -ry * 0.3 ? top : flecked ? speck : body);
      }
  };
  const pads = (rim: number, top: number, body: number, speck: number) => {
    pad(PADS.foe.x, PADS.foe.y, 44, 8, rim, top, body, speck);
    pad(PADS.player.x, PADS.player.y, 52, 9, rim, top, body, speck);
  };

  if (kind === "marsh") {
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        if (y < HORIZON) fogSky(x, y);
        else {
          // the marsh: darker towards the viewer, with pools of still water
          const pool = P.fbm(x * 0.025, y * 0.09, 3, 32);
          if (pool > 0.62 && y < 112 && y > HORIZON + 4) b.pset(x, y, pool > 0.67 ? R.water[2] : R.water[1]);
          else {
            const v = 1 - (y - HORIZON) / 110 + (P.fbm(x * 0.05, y * 0.12, 2, 33) - 0.5) * 0.3;
            b.pset(x, y, band([R.marsh[1], R.marsh[2], R.marsh[3]], v, x, y));
          }
        }
      }
    // the treeline, far off and greyed by the fog, then a bank of fog over its foot
    for (let x = 0; x < 240; x++) {
      const h = 14 + Math.round(P.fbm(x * 0.06, 0, 3, 34) * 18);
      for (let y = HORIZON - h; y < HORIZON; y++) b.pset(x, y, y < HORIZON - h + 3 ? R.slate[3] : R.slate[2]);
    }
    fogBank();
    // clumps of reeds along the far edge of the marsh
    for (let cx = 6; cx < 240; cx += 14 + Math.floor(P.hash(cx, 5, 35) * 26)) {
      const blades = 3 + Math.floor(P.hash(cx, 6, 35) * 3);
      for (let i = 0; i < blades; i++) {
        const x = cx + i * 2 - blades;
        const h = 4 + Math.floor(P.hash(cx, i, 36) * 6);
        for (let y = HORIZON + 2 - h; y <= HORIZON + 2; y++)
          b.pset(x + (y < HORIZON - h / 2 ? i % 2 : 0), y, y < HORIZON + 3 - h ? R.reed[2] : R.reed[1]);
      }
    }
    pads(R.marsh[1], R.earth[3], R.earth[2], R.earth[1]);
  } else if (kind === "shore") {
    // the sea to the horizon, the lighthouse far off on its point, and grey sand
    const shoreline = (x: number) => 52 + Math.round((P.fbm(x * 0.02, 0, 2, 41) - 0.5) * 6);
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        if (y < HORIZON) fogSky(x, y);
        else if (y < shoreline(x)) {
          const d = shoreline(x) - y;
          const lace = P.noise(x * 0.15, y * 0.9, 42) > 0.55 + d * 0.03;
          const v = 0.3 + (y - HORIZON) / 16 + (P.fbm(x * 0.02, y * 0.2, 2, 43) - 0.5) * 0.3;
          b.pset(x, y, d < 2 ? R.surf[2] : d < 6 && lace ? R.surf[1] : band(R.water.slice(1, 4), v, x, y, 0.2));
        } else {
          const ripple = Math.sin(x * 0.18 + y * 0.7 + P.fbm(x * 0.05, y * 0.05, 2, 44) * 6) > 0.9;
          const v = 0.75 - (y - 52) / 130 + (P.fbm(x * 0.04, y * 0.1, 2, 45) - 0.5) * 0.25 - (ripple ? 0.25 : 0);
          const wet = y < shoreline(x) + 4;
          b.pset(x, y, wet ? R.stone[2] : band([R.stone[2], R.stone[3], R.stone[4]], v, x, y, 0.2));
        }
      }
    // the point and its lighthouse, to the right, greyed by distance
    for (let x = 176; x < 240; x++) {
      const h = Math.round(6 + ((x - 176) / 64) * 6 + P.noise(x * 0.2, 0, 46) * 2);
      for (let y = HORIZON - h; y < HORIZON + 2; y++) b.pset(x, y, y < HORIZON - h + 2 ? R.slate[3] : R.slate[2]);
    }
    for (let y = HORIZON - 40; y < HORIZON - 8; y++) {
      const half = 2 + Math.round((y - (HORIZON - 40)) / 12);
      for (let x = 206 - half; x <= 206 + half; x++)
        b.pset(x, y, Math.floor((y - (HORIZON - 40)) / 7) % 2 ? R.slate[3] : R.fog[0]);
    }
    for (let x = 203; x <= 209; x++) b.pset(x, HORIZON - 42, R.slate[2]);
    fogBank();
    pads(R.stone[1], R.stone[4], R.stone[3], R.bone[3]);
  } else if (kind === "town") {
    // wirefield's rooftops and the radio tower against the fog, then gravel and grass
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        if (y < HORIZON) fogSky(x, y);
        else {
          const v = 1 - (y - HORIZON) / 110 + (P.fbm(x * 0.05, y * 0.12, 2, 51) - 0.5) * 0.3;
          b.pset(x, y, band([R.marsh[1], R.marsh[2], R.marsh[3]], v, x, y));
        }
      }
    // rooftops: hipped, in a row, a chimney here and there
    for (let cx = 10; cx < 240; cx += 34 + Math.floor(P.hash(cx, 1, 53) * 20)) {
      const w = 24 + Math.floor(P.hash(cx, 2, 53) * 12);
      const h = 10 + Math.floor(P.hash(cx, 3, 53) * 6);
      for (let y = HORIZON - h; y < HORIZON; y++) {
        const inset = Math.max(0, Math.round((HORIZON - 6 - y) * 0.8));
        for (let x = cx + inset; x < cx + w - inset; x++) b.pset(x, y, y > HORIZON - 6 ? R.slate[2] : R.slate[3]);
      }
      if (P.hash(cx, 4, 53) < 0.6)
        for (let y = HORIZON - h - 4; y < HORIZON - h + 2; y++)
          for (let x = cx + 6; x < cx + 9; x++) b.pset(x, y, R.slate[2]);
    }
    // the tower: a lattice tapering to the top, darker than the roofs
    const tx = 150;
    for (let y = 2; y < HORIZON; y++) {
      const half = 1 + Math.round(((y - 2) / (HORIZON - 2)) * 9);
      b.pset(tx - half, y, R.slate[1]);
      b.pset(tx + half, y, R.slate[1]);
      if ((y - 2) % 6 === 0) for (let x = tx - half; x <= tx + half; x++) b.pset(x, y, R.slate[1]);
      else if (half > 2) {
        const t = ((y - 2) % 6) / 6;
        b.pset(Math.round(tx - half + t * half * 2), y, R.slate[2]);
        b.pset(Math.round(tx + half - t * half * 2), y, R.slate[2]);
      }
    }
    // a pole and its wires across the sky
    for (let y = 8; y < HORIZON + 4; y++) b.pset(40, y, R.wood[1]);
    for (let x = 33; x <= 47; x++) b.pset(x, 10, R.wood[0]);
    for (const side of [-6, 6])
      for (let x = 0; x < 240; x++) {
        const t = (x - (40 + side)) / 200;
        b.pset(x, Math.round(11 + 10 * t * t), R.night[1]);
      }
    fogBank();
    pads(R.stone[1], R.stone[4], R.stone[3], R.stone[1]);
  } else if (kind === "ridge") {
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        if (y < HORIZON) fogSky(x, y);
        else {
          const scree = P.fbm(x * 0.045, y * 0.08, 2, 78);
          b.pset(x, y, band([R.earth[1], R.marsh[1], R.earth[2]], scree, x, y, 0.1));
        }
      }
    // distant hills, behind the broken gritstone of the nearer ridge
    for (let x = 0; x < 240; x++) {
      const distant = Math.floor(33 - 18 * P.fbm(x * 0.018, 0, 3, 80));
      const near = Math.floor(45 - 22 * P.fbm(x * 0.025, 0, 2, 81));
      for (let y = distant; y < HORIZON; y++) b.pset(x, y, R.slate[3]);
      for (let y = near; y < HORIZON + 3; y++) {
        const seam = Math.floor((x + y * 2) / 11) % 4 === 0;
        b.pset(x, y, y - near < 2 ? R.marsh[2] : seam ? R.slate[1] : R.slate[2]);
      }
    }
    fogBank();
    pads(R.earth[1], R.stone[3], R.earth[3], R.stone[2]);
  } else if (kind === "lantern_room") {
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        const bay = Math.floor(x / 40);
        const arch = Math.round(Math.abs(bay - 2.5) * 2);
        const pane = y >= 5 + arch && y < 33 + arch && x % 40 >= 3;
        if (pane) {
          if (y < 19) fogSky(x, y);
          else {
            const foam = Math.sin(x * 0.08 + y * 0.68) > 0.65;
            b.pset(x, y, foam ? R.water[3] : R.water[1]);
          }
        } else if (y < 38) {
          b.pset(x, y, x % 40 === 3 || y === 37 ? R.stone[2] : R.slate[0]);
        } else if (y < 46) {
          b.pset(x, y, y === 39 ? R.stone[2] : R.stone[1]);
        } else {
          const row = Math.floor((y - 46) / 10);
          const seam = (y - 46) % 10 === 0 || (x + row * 31) % 68 === 0;
          const tone = 0.7 - (y - 46) / 260 + (P.fbm(x * 0.08, y * 0.06, 2, 86) - 0.5) * 0.35;
          b.pset(x, y, seam ? R.slate[0] : band(R.slate.slice(1, 4), tone, x, y, 0.16));
        }
      }
    pads(R.slate[1], R.stone[4], R.stone[3], R.lantern[2]);
  } else if (kind === "chapel" || kind === "classroom") {
    const chapel = kind === "chapel";
    const wall = 44;
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        if (y < wall) {
          const course = Math.floor(y / 8);
          const joint = y % 8 === 7 || (x + (course % 2) * 14) % 28 === 0;
          const bands = P.fbm(x * 0.03, y * 0.04, 2, 73);
          const c = chapel
            ? joint
              ? R.slate[0]
              : band(R.slate.slice(1, 4), bands, x, y)
            : y > 30
              ? x % 10 === 0
                ? R.wood[0]
                : R.wood[1]
              : band(R.stone.slice(2, 5), bands, x, y);
          b.pset(x, y, c);
        } else {
          const row = Math.floor((y - wall) / 9);
          const joint = (y - wall) % 9 === 0 || (x + row * 19) % (chapel ? 38 : 58) === 0;
          const ramp = chapel ? R.stone : R.wood;
          const tone = 0.58 - (y - wall) / 260 + (P.fbm(x * 0.035, y * 0.1, 2, 74) - 0.5) * 0.33;
          b.pset(x, y, joint ? ramp[0] : band(ramp.slice(1, 4), tone, x, y));
        }
      }
    if (chapel) {
      for (const center of [22, 73, 120, 217]) {
        for (let y = 1; y <= 28; y++) {
          const half = Math.min(9, Math.floor(y * 1.35));
          for (let dx = -half; dx <= half; dx++) {
            const lead = Math.abs(dx) === half || y === 28 || dx === 0 || (y + Math.abs(dx)) % 7 === 0;
            b.pset(center + dx, y, lead ? R.slate[0] : y < 15 ? R.night[3] : dx < 0 ? R.wood[3] : R.water[2]);
          }
        }
        b.rect(center - 11, 28, 23, 2, R.stone[2]);
      }
      pads(R.stone[1], R.stone[4], R.stone[3], R.lantern[2]);
    } else {
      b.rect(76, 4, 82, 23, R.wood[0]);
      b.rect(78, 6, 78, 18, R.marsh[0]);
      for (const y of [10, 14, 18]) for (const x of [87, 103, 120, 136]) b.line(x, y, x + 4 + (x % 4), y, R.fog[1]);
      b.rect(76, 25, 82, 2, R.wood[3]);
      for (const x of [22, 202]) {
        b.rect(x, 9, 21, 17, R.wood[0]);
        b.rect(x + 2, 11, 17, 13, R.fog[0]);
        b.line(x + 1, 22, x + 19, 12, R.wood[2]);
        b.line(x + 1, 13, x + 19, 23, R.wood[1]);
      }
      pads(R.wood[1], R.wood[4], R.wood[3], R.bone[2]);
    }
  } else {
    // the substation, inside: a concrete wall with a hazard stripe, cabinets and cables, a dark floor
    // and pools of lamplight where the monsters stand
    const wall = 46;
    for (let y = 0; y < 160; y++)
      for (let x = 0; x < 240; x++) {
        if (y < wall) {
          const course = Math.floor(y / 10);
          const joint = y % 10 === 9 || (x + (course % 2) * 20) % 40 === 0;
          const v = 0.55 - y / 200 + (P.hash(Math.floor((x + (course % 2) * 20) / 40), course, 61) - 0.5) * 0.2;
          b.pset(x, y, joint ? R.stone[0] : band(R.stone.slice(1, 4), v, x, y, 0.2));
        } else if (y < wall + 4) b.pset(x, y, Math.floor((x + y) / 4) % 2 ? R.lantern[2] : R.night[0]);
        else {
          const v = 0.4 - (y - wall) / 220 + (P.fbm(x * 0.04, y * 0.1, 2, 62) - 0.5) * 0.2;
          b.pset(x, y, (y - wall) % 18 === 0 ? R.night[0] : band([R.night[1], R.stone[0], R.stone[1]], v, x, y, 0.2));
        }
      }
    // cabinets against the wall, each with a dial and a lamp
    for (const cx of [14, 62, 196]) {
      for (let y = 12; y < wall; y++)
        for (let x = cx; x < cx + 30; x++) {
          const edge = x === cx || x === cx + 29 || y === 12;
          b.pset(x, y, edge ? R.night[0] : x < cx + 3 ? R.stone[3] : (y - 12) % 14 === 0 ? R.stone[1] : R.stone[2]);
        }
      for (let a = 0; a < 16; a++)
        b.pset(cx + 10 + Math.round(Math.cos(a / 2.5) * 4), 24 + Math.round(Math.sin(a / 2.5) * 4), R.bone[2]);
      b.pset(cx + 22, 20, R.lantern[3]);
    }
    // cables looping down from the ceiling
    for (const [x0, x1] of [
      [0, 110],
      [100, 240],
      [150, 210],
    ])
      for (let x = x0; x < x1; x++) {
        const t = (x - x0) / (x1 - x0);
        b.pset(x, Math.round(4 + 16 * t * (1 - t) * 2), R.night[0]);
      }
    // lamplight on the floor under each pad
    const light = (cx: number, cy: number, rx: number, ry: number) => {
      for (let y = -ry; y <= ry; y++)
        for (let x = -rx; x <= rx; x++) {
          const d = Math.hypot(x / rx, y / ry);
          if (d < 1 && (d < 0.75 || (x + y) % 2 === 0)) b.pset(cx + x, cy + y, d < 0.45 ? R.stone[3] : R.stone[2]);
        }
    };
    light(PADS.foe.x, PADS.foe.y, 60, 15);
    light(PADS.player.x, PADS.player.y, 70, 17);
    pads(R.stone[0], R.stone[4], R.stone[3], R.lantern[2]);
  }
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
