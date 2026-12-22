// the painter's kit: the master palette, a two-layer canvas in world pixels, pens that split what they
// draw between the layers, shading that stays inside the palette, geometry and distance fields.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// biome-ignore lint/suspicious/noExplicitAny: codixel is untyped
export const { P, RAMPS: R }: { P: any; RAMPS: Record<string, number[]> } = require("../bible/palette.cjs");

/** a codixel colour: 0xffbbggrr, or 0 for clear */
export type Colour = number;
export type Point = [number, number];

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** a ramp's colour for v (0 to 1), banded with a dithered strip between steps */
export const pick = (ramp: Colour[], v: number, x: number, y: number, strip = 0.25): Colour =>
  ramp[P.band(clamp(v), ramp.length, x, y, strip)];
/** a stable random number in [0, 1) for a point and a seed */
export const hash = (x: number, y: number, seed: number): number => P.hash(Math.floor(x), Math.floor(y), seed);
export const noise = (x: number, y: number, seed: number): number => P.noise(x, y, seed);
export const fbm = (x: number, y: number, octaves: number, seed: number): number => P.fbm(x, y, octaves, seed);

// the colours a map may use: everything but the cloaks', the sea monster's and the player's own
const MAP_RAMPS = [
  "night",
  "marsh",
  "reed",
  "water",
  "earth",
  "wood",
  "stone",
  "slate",
  "fog",
  "lantern",
  "bone",
  "surf",
];
const EXTRA = [...R.shirt, ...R.denim, ...R.shoe, ...R.outline, R.abyss[0]];
export const MAP_COLOURS: Colour[] = [...new Set([...MAP_RAMPS.flatMap((r) => R[r]), ...EXTRA])];

const rgb = (c: Colour) => P.unpack(c) as [number, number, number];
const nearest = (target: [number, number, number], among: Colour[]) => {
  let best = among[0];
  let cost = Number.POSITIVE_INFINITY;
  for (const c of among) {
    const [r, g, b] = rgb(c);
    const d = (r - target[0]) ** 2 * 0.3 + (g - target[1]) ** 2 * 0.59 + (b - target[2]) ** 2 * 0.11;
    if (d < cost) [cost, best] = [d, c];
  }
  return best;
};

const darkCache = new Map<string, Colour>();
/** a colour in shadow: towards the night's navy by k, as the nearest palette colour that's darker */
export function darker(c: Colour, k: number): Colour {
  const key = `${c},${k}`;
  let out = darkCache.get(key);
  if (out === undefined) {
    const lum = (x: Colour) => rgb(x).reduce((a, b) => a + b, 0);
    const darkerOnes = MAP_COLOURS.filter((m) => lum(m) < lum(c));
    out = darkerOnes.length ? nearest(P.mix(rgb(c), rgb(R.night[0]), k), darkerOnes) : c;
    darkCache.set(key, out);
  }
  return out;
}

const lightCache = new Map<string, Colour>();
/** a colour in light: towards the fog's pale by k, as the nearest palette colour that's lighter */
export function lighter(c: Colour, k: number): Colour {
  const key = `${c},${k}`;
  let out = lightCache.get(key);
  if (out === undefined) {
    const lum = (x: Colour) => rgb(x).reduce((a, b) => a + b, 0);
    const lighterOnes = MAP_COLOURS.filter((m) => lum(m) > lum(c));
    out = lighterOnes.length ? nearest(P.mix(rgb(c), rgb(R.fog[2]), k), lighterOnes) : c;
    lightCache.set(key, out);
  }
  return out;
}

/** a colour a step up its own ramp, so light keeps a surface's hue (or the nearest lighter colour) */
export function brighten(c: Colour): Colour {
  for (const name of MAP_RAMPS) {
    const ramp = R[name];
    const i = ramp.indexOf(c);
    if (i >= 0 && i + 1 < ramp.length) return ramp[i + 1];
  }
  return lighter(c, 0.12);
}

/** where an object stands: its footprint's top edge splits what's drawn behind the actors from what's over them */
export interface Pen {
  pset(x: number, y: number, c: Colour): void;
  /** darkens what's on the ground there */
  shade(x: number, y: number, k: number): void;
  get(x: number, y: number): Colour;
  line(x0: number, y0: number, x1: number, y1: number, c: Colour): void;
}

/** a painted region of the world: the ground, and what's drawn over the actors */
export class Canvas {
  readonly ground: Uint32Array;
  readonly over: Uint32Array;

  constructor(
    readonly x0: number,
    readonly y0: number,
    readonly w: number,
    readonly h: number,
  ) {
    this.ground = new Uint32Array(w * h);
    this.over = new Uint32Array(w * h);
  }

  index(x: number, y: number) {
    const i = Math.round(x) - this.x0;
    const j = Math.round(y) - this.y0;
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }

  get(x: number, y: number) {
    const i = this.index(x, y);
    return i < 0 ? 0 : this.ground[i];
  }

  set(x: number, y: number, c: Colour) {
    const i = this.index(x, y);
    if (i >= 0) this.ground[i] = c;
  }

  shade(x: number, y: number, k: number) {
    const i = this.index(x, y);
    if (i >= 0 && this.ground[i]) this.ground[i] = darker(this.ground[i], k);
  }

  /** a pen for an object: above `split` (world y) goes over the actors; below, on the ground and in front of anything over it */
  pen(split: number): Pen {
    const pset = (x: number, y: number, c: Colour) => {
      const i = this.index(x, y);
      if (i < 0) return;
      if (Math.round(y) < split) this.over[i] = c;
      else {
        this.ground[i] = c;
        this.over[i] = 0;
      }
    };
    return {
      pset,
      shade: (x, y, k) => this.shade(x, y, k),
      get: (x, y) => {
        const i = this.index(x, y);
        return i < 0 ? 0 : this.over[i] || this.ground[i];
      },
      line: (x0, y0, x1, y1, c) => {
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let s = 0; s <= steps; s++) pset(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps, c);
      },
    };
  }

  /** the ground with the over layer on top, as rgba */
  rgba(x0 = this.x0, y0 = this.y0, w = this.w, h = this.h) {
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = this.index(x0 + x, y0 + y);
        const c = i < 0 ? 0 : this.over[i] || this.ground[i];
        const [r, g, b] = rgb(c);
        out.set([r, g, b, c >>> 24], (y * w + x) * 4);
      }
    return out;
  }
}

/**
 * a lit blob, shaded by its normal against a top-left light (the bible's lump). `rough` frays its edge;
 * the rim darkens.
 */
export function lump(
  pen: Pen,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ramp: Colour[],
  seed: number,
  rough = 0.18,
) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const r = Math.sqrt(dx * dx + dy * dy) - (noise(x * 0.45, y * 0.45, seed) - 0.5) * rough * 2;
      if (r > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, dx * dx + dy * dy)));
      let v = 0.5 + (-dx * 0.55 - dy * 0.75 + nz * 0.4) * 0.5;
      v += (noise(x * 0.6, y * 0.6, seed + 3) - 0.5) * 0.3;
      if (r > 0.86) v -= 0.25;
      pen.pset(x, y, pick(ramp, v, x, y));
    }
}

/** a soft shadow on the ground: an ellipse, dithered at its rim */
export function shadow(pen: Pen, cx: number, cy: number, rx: number, ry: number, k = 0.45) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (d < 0.55 || (d < 1 && (x + y) % 2 === 0)) pen.shade(x, y, k);
    }
}

// --- geometry --------------------------------------------------------------------------------------

export function insidePolygon(x: number, y: number, pts: Point[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function distanceToPolyline(x: number, y: number, pts: Point[]) {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

/** a mask over a region of the world, a byte a pixel */
export class Mask {
  readonly px: Uint8Array;

  constructor(
    readonly x0: number,
    readonly y0: number,
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Uint8Array(w * h);
  }

  at(x: number, y: number) {
    const i = Math.floor(x) - this.x0;
    const j = Math.floor(y) - this.y0;
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.px[j * this.w + i];
  }

  /** sets (or with value 0, clears) every pixel in a world rectangle that passes the test */
  fill(x0: number, y0: number, x1: number, y1: number, test: (x: number, y: number) => boolean, value = 1) {
    const a = Math.max(0, Math.floor(x0) - this.x0);
    const b = Math.min(this.w, Math.ceil(x1) - this.x0);
    const c = Math.max(0, Math.floor(y0) - this.y0);
    const d = Math.min(this.h, Math.ceil(y1) - this.y0);
    for (let j = c; j < d; j++)
      for (let i = a; i < b; i++) if (test(i + this.x0, j + this.y0)) this.px[j * this.w + i] = value;
  }

  /** how much of a world rectangle is set, 0 to 1 */
  coverage(x: number, y: number, w: number, h: number) {
    let n = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) n += this.at(x + i, y + j);
    return n / (w * h);
  }

  /**
   * each set pixel's distance to the nearest unset one (unset pixels are 0), capped. a two pass chamfer,
   * good enough for shading.
   */
  distance(cap = 32) {
    const { w, h, px } = this;
    const d = new Float32Array(w * h);
    for (let i = 0; i < d.length; i++) d[i] = px[i] ? cap : 0;
    const D = Math.SQRT2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!d[i]) continue;
        let v = d[i];
        if (x > 0) v = Math.min(v, d[i - 1] + 1);
        if (y > 0) v = Math.min(v, d[i - w] + 1);
        if (x > 0 && y > 0) v = Math.min(v, d[i - w - 1] + D);
        if (x < w - 1 && y > 0) v = Math.min(v, d[i - w + 1] + D);
        d[i] = v;
      }
    for (let y = h - 1; y >= 0; y--)
      for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x;
        if (!d[i]) continue;
        let v = d[i];
        if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
        if (y < h - 1) v = Math.min(v, d[i + w] + 1);
        if (x < w - 1 && y < h - 1) v = Math.min(v, d[i + w + 1] + D);
        if (x > 0 && y < h - 1) v = Math.min(v, d[i + w - 1] + D);
        d[i] = v;
      }
    return {
      at: (x: number, y: number) => {
        const i = Math.floor(x) - this.x0;
        const j = Math.floor(y) - this.y0;
        return i < 0 || j < 0 || i >= w || j >= h ? 0 : d[j * w + i];
      },
    };
  }

  /** for each set pixel, how many set pixels run straight up from it to the first unset one */
  runUp(cap = 16) {
    const { w, h, px } = this;
    const r = new Uint8Array(w * h);
    for (let x = 0; x < w; x++) {
      let run = 0;
      for (let y = 0; y < h; y++) {
        const i = y * w + x;
        run = px[i] ? Math.min(cap, run + 1) : 0;
        r[i] = run;
      }
    }
    return (x: number, y: number) => {
      const i = Math.floor(x) - this.x0;
      const j = Math.floor(y) - this.y0;
      return i < 0 || j < 0 || i >= w || j >= h ? 0 : r[j * w + i];
    };
  }
}
