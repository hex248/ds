// shared drawing helpers and colour ramps for sweet slasher's sprites, built on codixel (games/shared/tools/vendor/codixel)
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: codixel is untyped
export const P: any = require("../../../shared/tools/vendor/codixel/pixel.js");
// biome-ignore lint/suspicious/noExplicitAny: codixel's buffer
export type Buf = any;
export type Ramp = number[];

/** hue-shifted ramps, dark to light; every sprite draws from these, so the palette stays shared */
const ramp = (n: number, hue: number, sat: number, light: [number, number], shift = 24) =>
  P.hueRamp(n, { hue, sat, shift, light }).map(P.col) as Ramp;

export const R = {
  ink: ramp(3, 290, 0.4, [0.08, 0.22], 20),
  marsh: ramp(6, 330, 0.32, [0.5, 0.97], 40),
  pink: ramp(5, 335, 0.75, [0.35, 0.72], 30),
  cherry: ramp(6, 356, 0.7, [0.3, 0.74], 22),
  lime: ramp(6, 112, 0.6, [0.24, 0.7], 26),
  lemon: ramp(6, 50, 0.85, [0.34, 0.78], 22),
  grape: ramp(6, 275, 0.55, [0.26, 0.74], 24),
  orange: ramp(6, 22, 0.88, [0.3, 0.68], 22),
  yellow: ramp(6, 46, 0.88, [0.36, 0.76], 22),
  cream: ramp(5, 42, 0.45, [0.6, 0.95], 20),
  blue: ramp(6, 205, 0.7, [0.26, 0.76], 26),
  mint: ramp(6, 160, 0.55, [0.3, 0.8], 26),
  choc: ramp(6, 18, 0.45, [0.12, 0.5], 24),
  gold: ramp(6, 42, 0.85, [0.28, 0.8], 26),
  glass: ramp(5, 195, 0.35, [0.55, 0.95], 20),
  gum: ramp(6, 325, 0.62, [0.4, 0.86], 26),
  cola: ramp(6, 24, 0.6, [0.14, 0.56], 24),
  sponge: ramp(5, 44, 0.6, [0.5, 0.86], 20),
  floor: ramp(5, 335, 0.55, [0.8, 0.96], 16),
  // the nightmare
  bone: ramp(6, 38, 0.22, [0.3, 0.88], 28),
  flesh: ramp(6, 356, 0.5, [0.2, 0.64], 22),
  guts: ramp(5, 345, 0.45, [0.32, 0.72], 20),
  bile: ramp(6, 72, 0.55, [0.16, 0.6], 26),
  violet: ramp(6, 272, 0.42, [0.12, 0.58], 24),
  sac: ramp(6, 24, 0.68, [0.2, 0.66], 22),
  void: ramp(5, 285, 0.22, [0.04, 0.26], 18),
  blood: ramp(5, 354, 0.78, [0.1, 0.46], 14),
  char: ramp(4, 20, 0.25, [0.05, 0.2], 16),
  toast: ramp(6, 30, 0.55, [0.18, 0.66], 22),
  steel: ramp(5, 215, 0.1, [0.25, 0.85], 14),
  rot: ramp(5, 330, 0.2, [0.07, 0.2], 18),
};

/** the nightmare's outline: a dull red, as the named OUTLINE_RED in tools/art.ts */
export const OUTLINE_RED = P.col([0x7a, 0x14, 0x26]);
/** glowing eyes: the hot centre, and the orange around it */
export const GLOW = [P.col([0xff, 0xf4, 0xb0]), P.col([0xff, 0x8a, 0x2a])];

export const WHITE = P.col([255, 255, 255]);
export const C = (r: Ramp, i: number) => r[Math.max(0, Math.min(r.length - 1, Math.round(i)))];
export const blank = (w: number, h = w): Buf => new P.Buf(w, h);

/** a filled w x h box at (x, y) */
export const box = (b: Buf, x: number, y: number, w: number, h: number, c: number) => {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.pset(x + i, y + j, c);
};

/** a value 0..1 to a step of the ramp, flat bands with a thin dithered seam */
export const shadeAt = (r: Ramp, v: number, x: number, y: number) => C(r, P.band(P.clamp(v), r.length, x, y));

/**
 * a body of revolution seen from the front, lit from the top left: `half(t)` is its half
 * width at t (0 top, 1 bottom). `flutes` adds vertical ridges, as on a jelly mould.
 */
export function lathe(
  b: Buf,
  o: { cx: number; top: number; bottom: number; half: (t: number) => number; ramp: Ramp; flutes?: number; fluteDepth?: number; lift?: number; dark?: (t: number) => number },
) {
  for (let y = Math.floor(o.top); y <= Math.ceil(o.bottom); y++) {
    const t = (y + 0.5 - o.top) / (o.bottom - o.top);
    if (t < 0 || t > 1) continue;
    const h = o.half(t);
    if (h <= 0) continue;
    for (let x = 0; x < b.w; x++) {
      const u = (x + 0.5 - o.cx) / h;
      if (Math.abs(u) > 1) continue;
      const nz = Math.sqrt(1 - u * u);
      let v = (o.lift ?? 0.55) + 0.42 * (-0.62 * u + 0.5 * nz) - 0.12 * t;
      if (o.flutes) v += (o.fluteDepth ?? 0.12) * Math.cos(Math.asin(u) * o.flutes * 2);
      if (o.dark) v -= o.dark(t);
      b.pset(x, y, shadeAt(o.ramp, v, x, y));
    }
  }
}

/** a lit body of soft blobs (see P.solid) */
export const blobs = (b: Buf, parts: unknown[], r: Ramp, o: Record<string, unknown> = {}) =>
  P.solid(b, parts, r, { k: 0.7, ambient: 0.28, ...o });

/** eyes: 2x3 ink with a white glint; `angry` adds brows slanting in */
export function eyes(b: Buf, x0: number, x1: number, y: number, o: { angry?: boolean; small?: boolean; sad?: boolean } = {}) {
  const ink = C(R.ink, 0), h = o.small ? 2 : 3;
  for (const ex of [x0, x1]) {
    box(b, ex, y, 2, h, ink);
    b.pset(ex, y, WHITE);
  }
  if (o.angry) {
    b.pset(x0 - 1, y - 2, ink), b.pset(x0, y - 1, ink), b.pset(x0 + 1, y - 1, ink);
    b.pset(x1 + 2, y - 2, ink), b.pset(x1 + 1, y - 1, ink), b.pset(x1, y - 1, ink);
  }
  if (o.sad) {
    b.pset(x0 - 1, y - 1, ink), b.pset(x0, y - 2, ink);
    b.pset(x1 + 2, y - 1, ink), b.pset(x1 + 1, y - 2, ink);
  }
}

export function mouth(b: Buf, x: number, y: number, kind: "smile" | "flat" | "frown" | "open" | "o" | "grin", c = C(R.ink, 0)) {
  if (kind === "smile") b.pset(x - 1, y, c), b.pset(x, y + 1, c), b.pset(x + 1, y + 1, c), b.pset(x + 2, y, c);
  else if (kind === "flat") box(b, x, y, 3, 1, c);
  else if (kind === "frown") b.pset(x - 1, y + 1, c), b.pset(x, y, c), b.pset(x + 1, y, c), b.pset(x + 2, y + 1, c);
  else if (kind === "open") box(b, x, y, 3, 2, c), b.pset(x + 1, y + 1, C(R.cherry, 2));
  else if (kind === "o") box(b, x, y, 2, 2, c);
  else if (kind === "grin") box(b, x - 1, y, 5, 2, c), box(b, x, y, 3, 1, WHITE);
}

/** glowing eyes, each `size` across: a hot centre ringed in orange */
export function glowEyes(b: Buf, xs: number[], y: number, size = 2) {
  for (const x of xs) {
    box(b, x, y, size, size, GLOW[1]);
    b.pset(x + (size > 2 ? 1 : 0), y, GLOW[0]);
    if (size > 2) box(b, x + 1, y + 1, size - 2, size - 2, GLOW[0]);
  }
}

/** a frame's content must keep a pixel clear on every side for its outline */
export function checkMargin(name: string, b: Buf) {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++)
      if (b.px[y * b.w + x] >>> 24 && (x === 0 || y === 0 || x === b.w - 1 || y === b.h - 1)) throw new Error(`${name}: touches its edge at ${x},${y}`);
}

/** outline style b: the sprite's own mid-dark on its lit side, ink on the rest; the frame keeps its size */
export function finish(name: string, b: Buf, r: Ramp): Buf {
  checkMargin(name, b);
  return P.crop(P.selout(b, C(r, 1), C(R.ink, 1)), 1, 1, b.w, b.h);
}

/** the nightmare's outline: its own mid-dark on the lit side, dull red on the rest */
export function finishNightmare(name: string, b: Buf, r: Ramp): Buf {
  checkMargin(name, b);
  return P.crop(P.selout(b, C(r, 1), OUTLINE_RED), 1, 1, b.w, b.h);
}

/** moves a frame's pixels down by `by` (a bob) */
export const shifted = (b: Buf, dx: number, dy: number) => {
  const out = blank(b.w, b.h);
  out.sprite(b, dx, dy);
  return out;
};
