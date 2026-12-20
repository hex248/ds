// night versions of palettes: the game fades each palette between its day and night colours as the
// clock turns (source/daylight.cpp). the art bible's night: darker and towards navy, pale colours
// greyed towards a lighter navy, lights left as they are.

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { P, RAMPS: R } = require("./bible/palette.cjs");

export type Rgb = [number, number, number];

/** a colour as the gba shows it: 5 bits per channel */
export const snap = ([r, g, b]: Rgb): Rgb => [r, g, b].map((v) => Math.round((v * 31) / 255) * (255 / 31)) as Rgb;
export const to5 = ([r, g, b]: Rgb) => [r, g, b].map((v) => Math.round((v * 31) / 255));

export function night(c: Rgb, lights: Rgb[]): Rgb {
  const key = to5(c).join();
  if (lights.some((l) => to5(l).join() === key)) return c;
  const lum = (c[0] + c[1] + c[2]) / 765;
  const towards = lum > 0.62 ? P.unpack(R.night[2]) : P.unpack(R.night[1]);
  return snap(P.mix(c, towards, lum > 0.62 ? 0.5 : 0.62).map(Math.round) as Rgb);
}

/** a c++ bn::color array initialiser */
export const colours = (cs: Rgb[]) => cs.map((c) => `bn::color(${to5(c).join(", ")})`).join(", ");
