// the monsters' battle art: fronts (96x96, two idle frames) from the art bible, and backs (64x64, the
// player's side, seen from behind: each shows its defining feature). by the names data/monsters.ts
// uses for art.

import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: codixel is untyped
type Buf = any;
const { P, RAMPS: R, snap } = require("./bible/palette.cjs");
const { f0: frog0, f1: frog1 } = require("./bible/frog.cjs");
const { newt, mole } = require("./bible/starters.cjs");
const mole2 = require("./bible/moldermole.cjs");
const mole3 = require("./bible/barrowking.cjs");
const newt2 = require("./bible/cindernewt.cjs");

const FRONT = 96;
const BACK = 64;
const O = R.outline[0];

export interface Art {
  /** two idle frames, 96x96 */
  front: [Buf, Buf];
  /** 64x64 */
  back: Buf;
}

/** a breath: everything above the middle of the body sinks a pixel */
function breathe(b: Buf) {
  const bounds = P.bounds(b);
  const middle = bounds.y + Math.floor(bounds.h * 0.6);
  const out = new P.Buf(b.w, b.h);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const p = y < middle && y > 0 ? b.get(x, y - 1) : b.get(x, y);
      if (p >>> 24) out.pset(x, y, p);
    }
  return out;
}

const ramp = (o: object, n = 5) => P.hueRamp(n, o).map(snap);

function frogBack() {
  const b = new P.Buf(BACK, BACK);
  const body = ramp({ hue: 200, shift: 30, sat: 0.3, satDrop: 0.25, light: [0.14, 0.62] });
  const mist = [R.fog[0], R.fog[1]];
  P.solid(
    b,
    [
      P.ell(32, 50, 25, 15),
      P.ell(32, 38, 20, 12),
      P.ell(20, 28, 7, 7),
      P.ell(44, 28, 7, 7),
      P.ell(10, 57, 9, 7),
      P.ell(54, 57, 9, 7),
    ],
    body,
    { k: 1.4 },
  );
  // its haunches come apart into mist, as in front
  for (let y = 48; y < BACK; y++)
    for (let x = 0; x < BACK; x++) {
      if (!(b.get(x, y) >>> 24)) continue;
      const t = (Math.abs(x - 32) - 20) / 10 + (P.noise(x * 0.35, y * 0.35, 4) - 0.5) * 0.6;
      if (t > 1) b.px[y * BACK + x] = 0;
      else if (t > 0.35) b.pset(x, y, P.bt(x, y) < (t - 0.35) * 1.6 ? mist[0] : body[2]);
    }
  for (const [sx, dir] of [
    [8, -1],
    [56, 1],
  ])
    for (let t = 0; t <= 1; t += 0.03) {
      const x = sx + dir * 3 * t + Math.sin(t * 5) * 2 * dir;
      const y = 54 - 16 * t;
      const r = 2.2 * (1 - t) + 0.6;
      for (let yy = Math.floor(y - r); yy <= y + r; yy++)
        for (let xx = Math.floor(x - r); xx <= x + r; xx++)
          if (Math.hypot(xx - x, yy - y) <= r && !(b.get(xx, yy) >>> 24) && P.bt(xx, yy) >= t - 0.5)
            b.pset(xx, yy, mist[t < 0.4 ? 1 : 0]);
    }
  return P.selout(b, body[1], O);
}

function newtBack() {
  const b = new P.Buf(BACK, BACK);
  const body = ramp({ hue: 14, shift: 25, sat: 0.32, satDrop: 0.25, light: [0.1, 0.48] });
  const lamp = [R.lantern[1], R.lantern[2], R.lantern[3], R.lantern[4]];
  P.solid(
    b,
    [
      P.ell(32, 54, 19, 11),
      P.ell(32, 39, 10, 8),
      P.cap(17, 50, 5, 56, 4, 3),
      P.cap(47, 50, 59, 56, 4, 3),
      P.cap(19, 58, 9, 64, 4, 3),
      P.cap(45, 58, 55, 64, 4, 3),
    ],
    body,
    { k: 1.3 },
  );
  // the back of its neck in shadow, so the head sits on the body
  for (let x = 24; x <= 40; x++)
    for (const y of [45, 46]) if (b.get(x, y) >>> 24 && (y === 45 || (x + y) % 2)) b.pset(x, y, body[0]);
  // spots of ember along its spine
  for (const [x, y] of [
    [30, 44],
    [34, 47],
    [31, 51],
    [33, 55],
  ])
    b.pset(x, y, R.lantern[1]);
  // the tail: up from its base, arching over its head to hang the lantern in front
  const tail = [
    [36, 60, 3.6],
    [46, 50, 3.2],
    [50, 34, 2.8],
    [46, 18, 2.4],
    [37, 9, 2],
    [30, 10, 1.6],
  ];
  for (let t = 0; t <= 1; t += 0.01) {
    const i = Math.min(tail.length - 2, Math.floor(t * (tail.length - 1)));
    const u = t * (tail.length - 1) - i;
    const x = tail[i][0] + (tail[i + 1][0] - tail[i][0]) * u;
    const y = tail[i][1] + (tail[i + 1][1] - tail[i][1]) * u;
    const r = tail[i][2] + (tail[i + 1][2] - tail[i][2]) * u;
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const d = Math.hypot(xx - x, yy - y);
        if (d <= r) b.pset(xx, yy, body[d < r * 0.5 && xx < x ? 3 : d > r - 1 ? 1 : 2]);
      }
  }
  // the lantern: a cage of ribs around a flame, hanging just past its head
  for (let y = 12; y < 24; y++)
    for (let x = 24; x < 33; x++) {
      const d = Math.hypot((x - 28.5) / 4.5, (y - 18) / 6);
      if (d > 1) continue;
      const rib = x === 24 || x === 32 || x === 28 || y === 12 || y === 23;
      b.pset(x, y, rib ? body[0] : lamp[Math.min(3, Math.max(0, Math.round(3 - d * 3)))]);
    }
  b.pset(28, 11, body[1]);
  return P.selout(b, body[1], O);
}

function moleBack() {
  const b = new P.Buf(BACK, BACK);
  const fur = ramp({ hue: 255, shift: 20, sat: 0.12, satDrop: 0.2, light: [0.1, 0.46] }, 4);
  const moss = [R.marsh[1], R.marsh[2], R.marsh[3]];
  P.solid(
    b,
    [P.ell(32, 48, 25, 19), P.ell(32, 34, 17, 11), P.cap(10, 50, 3, 58, 5, 4), P.cap(54, 50, 61, 58, 5, 4)],
    fur,
    { k: 1.3 },
  );
  // the moss cushion: seen from behind, it covers its whole back
  for (let y = 20; y < 56; y++)
    for (let x = 6; x < 58; x++) {
      if (!(b.get(x, y) >>> 24)) continue;
      const top = 24 + (P.noise(x * 0.4, 1, 5) - 0.5) * 4;
      const bottom = 50 - Math.abs(x - 32) * 0.5 + (P.noise(x * 0.5, 3, 6) - 0.5) * 3;
      if (y < top || y > bottom || Math.abs(x - 32) > 21) continue;
      const v = 0.55 - (x - 32) / 46 - (y - top) / 34 + (P.noise(x * 0.35, y * 0.35, 7) - 0.5) * 0.5;
      b.pset(x, y, moss[P.band(Math.max(0, Math.min(1, v)), 3, x, y, 0.3)]);
    }
  for (const [x, y] of [
    [22, 26],
    [23, 25],
    [40, 24],
    [41, 23],
    [46, 30],
  ])
    b.pset(x, y, R.marsh[3]);
  // the toadstool, its one bright thing
  for (let y = 0; y < 3; y++) b.pset(30, 22 + y, R.bone[3]);
  for (let x = 28; x <= 32; x++) b.pset(x, 21, R.lantern[2]);
  for (let x = 29; x <= 31; x++) b.pset(x, 20, R.lantern[3]);
  // bone claws, far too long, curving out and down from its sides
  for (const [x0, dir] of [
    [5, -1],
    [59, 1],
  ])
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 7; k++) {
        const x = x0 + dir * (i * 2 + Math.floor(k / 3));
        b.pset(x, 56 + k, k === 6 ? R.bone[1] : R.bone[3 - (k > 3 ? 1 : 0)]);
      }
  return P.selout(b, fur[1], O);
}

/** to a square frame, centred: the outline pass pads a frame by a pixel on each side */
const fit = (b: Buf, size: number) => {
  if (b.w === size && b.h === size) return b;
  const out = new P.Buf(size, size);
  const dx = Math.floor((b.w - size) / 2);
  const dy = Math.floor((b.h - size) / 2);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) out.pset(x, y, b.get(x + dx, y + dy));
  return out;
};

function moldermoleBack() {
  const b = new P.Buf(BACK, BACK);
  // from behind: all cloak, matted moss from its crown to a ragged hem, the arms and claws out at its
  // sides, toadstools all over it
  P.solid(
    b,
    [P.ell(32, 46, 22, 18), P.ell(32, 26, 13, 10), P.cap(12, 40, 6, 52, 5, 4), P.cap(52, 40, 58, 52, 5, 4)],
    mole2.fur,
    { k: 1.3 },
  );
  mole2.cloak(b, { cx: 32, crown: 14, width: 24, hem: 58 });
  mole2.toadstool(b, 26, 18, true);
  mole2.toadstool(b, 40, 24);
  mole2.toadstool(b, 20, 40);
  mole2.toadstool(b, 44, 46);
  for (const [x0, dir] of [
    [6, -1],
    [58, 1],
  ])
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 8; k++) {
        const x = x0 + dir * (i * 2 + Math.floor(k / 3));
        b.pset(x, 52 + k, k === 7 ? R.bone[1] : R.bone[3 - (k > 4 ? 1 : 0)]);
      }
  return P.selout(b, mole2.fur[1], O);
}

export const ART: Record<string, () => Art> = {
  fogling: () => ({ front: [fit(frog0, FRONT), fit(frog1, FRONT)], back: fit(frogBack(), BACK) }),
  ashling: () => ({ front: [fit(newt, FRONT), fit(breathe(newt), FRONT)], back: fit(newtBack(), BACK) }),
  mossling: () => ({ front: [fit(mole, FRONT), fit(breathe(mole), FRONT)], back: fit(moleBack(), BACK) }),
  moldermole: () => ({
    front: [fit(mole2.moldermole, FRONT), fit(breathe(mole2.moldermole), FRONT)],
    back: fit(moldermoleBack(), BACK),
  }),
  cindernewt: () => ({
    front: [fit(newt2.cindernewt, FRONT), fit(breathe(newt2.cindernewt), FRONT)],
    back: fit(newt2.cindernewtBack, BACK),
  }),
  barrowking: () => ({
    front: [fit(mole3.barrowking, FRONT), fit(breathe(mole3.barrowking), FRONT)],
    back: fit(mole3.barrowkingBack, BACK),
  }),
};

// until a monster's art is approved, it borrows a starter's (milestone 5 replaces these one by one)
const STAND_INS: Record<string, string> = {
  wispwyrm: "ashling",
  mistoad: "fogling",
  brackmaw: "fogling",
  magpip: "mossling",
  tallymag: "mossling",
  sorrowpie: "mossling",
  palowl: "fogling",
  ghowl: "fogling",
  shellmit: "fogling",
  bellhermit: "fogling",
  sparkgrub: "mossling",
  gloamoth: "ashling",
  statikit: "ashling",
  antennare: "ashling",
};

/** a monster drawn in the bible, one file each (tools/bible/<id>.cjs) exporting `<id>` (the front) and
 * `<id>Back`; null until its file exists */
export function bibleArt(id: string): (() => Art) | null {
  const file = new URL(`./bible/${id}.cjs`, import.meta.url);
  if (!existsSync(file)) return null;
  return () => {
    const drawn = require(file.pathname);
    return { front: [fit(drawn[id], FRONT), fit(breathe(drawn[id]), FRONT)], back: fit(drawn[`${id}Back`], BACK) };
  };
}

// the rest borrow their stand-in's art until they're drawn
for (const id of Object.keys(STAND_INS)) {
  const drawn = ART[id] ? null : bibleArt(id);
  if (!drawn) continue;
  ART[id] = drawn;
  delete STAND_INS[id];
}

/** the name of the art a monster is drawn with: its own, or its stand-in's */
export function artOf(id: string): string {
  if (ART[id]) return id;
  const stand = STAND_INS[id];
  if (!stand || !ART[stand]) throw new Error(`tools/monsters.ts has no art for "${id}"`);
  return stand;
}
