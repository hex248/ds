// the nightmare's sprites: the candy cast gone wrong, its gore, its floor, and pip's weapons there.
// every monster keeps its own colour, glowing eyes and a dull red outline, so a crowd stays readable.
// sizes: monsters 24 px, the butcher 48, the sweet tooth 72, shots 12.
import { bearBody, type Sprite } from "./candy";
import { type Buf, C, GLOW, OUTLINE_RED, P, R, type Ramp, WHITE, blank, blobs, box, finishNightmare, glowEyes, lathe, shadeAt } from "./lib";

const monster = (name: string, ramp: Ramp, frames: Buf[]): Sprite => ({ name, frames: frames.map((f, i) => finishNightmare(`${name}_${i}`, f, ramp)) });
const inside = (b: Buf, x: number, y: number) => (b.get(x, y) >>> 24) !== 0;

/** blood running down from (x, y) for `length` pixels, a drop at its end */
function drip(b: Buf, x: number, y: number, length: number) {
  for (let i = 0; i < length; i++) b.pset(x, y + i, C(R.blood, i < length - 1 ? 2 : 3));
  b.pset(x, y + length, C(R.blood, 1));
}

/** a row of teeth from x0 to x1 at y, `h` tall, pointing down (or up) */
function teeth(b: Buf, x0: number, x1: number, y: number, h: number, down = true) {
  for (let x = x0; x <= x1; x++) {
    const k = x - x0, len = k % 2 === 0 ? h : h - 1;
    for (let i = 0; i < len; i++) b.pset(x, down ? y + i : y - i, C(R.bone, i === 0 ? 5 : i === len - 1 ? 3 : 4));
  }
}

// --- husk: a gummy bear hollowed out --------------------------------------------------------

function huskFrame(step: number) {
  const b = blank(24);
  bearBody(b, R.bone, step, { ambient: 0.34, gloss: 0 });
  // the belly torn open: dark inside, ribs showing, a ragged rim
  for (let y = 11; y < 20; y++)
    for (let x = 7; x < 17; x++) {
      const d = Math.hypot((x + 0.5 - 11.5) / 3.6, (y + 0.5 - 15) / 3.6) + Math.sin(x * 2.1 + y * 1.3) * 0.12;
      if (d > 1) continue;
      b.pset(x, y, d > 0.82 ? C(R.flesh, 2) : C(R.void, 1));
    }
  for (const y of [13, 15, 17]) for (let x = 9; x < 15; x++) if (Math.abs(x + 0.5 - 11.5) > 0.8) b.pset(x, y, C(R.bone, 3));
  glowEyes(b, [9, 13], 6);
  // the muzzle bleeding down the chin
  box(b, 11, 9, 2, 1, C(R.blood, 1));
  drip(b, 11, 10, 2 + step);
  drip(b, 12, 10, 1);
  return b;
}
export const husk = (): Sprite => monster("husk", R.bone, [huskFrame(0), huskFrame(1)]);

// --- crawler: a gummy bear's top half, dragging its guts --------------------------------------

function crawlerFrame(step: number) {
  const b = blank(24);
  // guts and spine trailing out behind, on the left; pip is to the right
  for (let i = 0; i < 5; i++) b.pset(2 + i, 17 + (i % 2), C(R.bone, 4 - (i % 2)));
  blobs(b, [P.ell(4.5, 19.2, 2.8, 2), P.ell(8, 20, 2.4, 1.7), P.ell(2.8, 16.2, 1.9, 1.6)], R.guts, { ambient: 0.4, gloss: 0.6 });
  // the torso, head and reaching arm
  const reach = step ? 1.5 : 0;
  blobs(b, [P.ell(11, 16, 5, 3.8), P.ell(16, 10.5, 4.6, 4.2), P.ell(13, 7.2, 1.8, 1.8), P.ell(19.5, 7.4, 1.8, 1.8), P.ell(19, 12, 2, 1.5), P.cap(15, 16, 19 + reach, 20, 1.8, 1.6), P.cap(10, 17, 13 - reach, 20.5, 1.7, 1.5)], R.flesh, { ambient: 0.3 });
  // the torn edge: raw meat and a ring of bone
  for (let y = 13; y < 20; y++) b.pset(6, y, C(R.guts, 3)), b.pset(7, y, C(R.flesh, 1));
  b.pset(6, 15, C(R.bone, 5)), b.pset(6, 16, C(R.bone, 4));
  glowEyes(b, [17], 9);
  // a gaping mouth, bleeding onto the floor
  box(b, 19, 12, 2, 1, C(R.void, 0));
  drip(b, 20, 13, 2 + step);
  // its trail
  box(b, 1, 21, 9, 2, C(R.blood, 2));
  for (const x of [2, 5, 8]) b.pset(x, 21, C(R.blood, 3));
  return b;
}
export const crawler = (): Sprite => monster("crawler", R.flesh, [crawlerFrame(0), crawlerFrame(1)]);

// --- lurcher: the jelly mould split into a mouth --------------------------------------------

function lurcherFrame(open: number) {
  const b = blank(24);
  lathe(b, {
    cx: 11.5, top: 3, bottom: 21, ramp: R.bile, flutes: 3, fluteDepth: 0.22, lift: 0.58,
    half: (t) => (t < 0.18 ? 5 * Math.sqrt(t / 0.18) : 5 + 4.6 * ((t - 0.18) / 0.82) ** 0.8),
  });
  // the split: a wide red mouth across its middle, teeth top and bottom
  const top = 10 - open, bottom = 16 + open;
  for (let y = top; y <= bottom; y++)
    for (let x = 0; x < 24; x++) {
      if (!inside(b, x, y)) continue;
      const half = 7.8 * Math.sin(((y - top + 0.5) / (bottom - top + 1)) * Math.PI) ** 0.6;
      if (Math.abs(x + 0.5 - 11.5) > half) continue;
      b.pset(x, y, y > (top + bottom) / 2 + 1 ? C(R.blood, 0) : C(R.blood, 1));
    }
  teeth(b, 6, 17, top + 1, 3);
  teeth(b, 7, 16, bottom - 1, 2, false);
  // drool
  drip(b, 9, bottom + 1, 2 + open);
  for (let i = 0; i < 2; i++) b.pset(14, bottom + 1 + i, C(R.bile, 4));
  glowEyes(b, [8, 14], 5 - open);
  return b;
}
export const lurcher = (): Sprite => monster("lurcher", R.bile, [lurcherFrame(0), lurcherFrame(1)]);

// --- weeper: the bonbon's foil as a shroud, crying blood --------------------------------------

function weeperFrame(step: number) {
  const b = blank(24);
  // the shroud: a hood that falls to a ragged hem, the wrapper's twist on top
  for (let y = 2; y < 22; y++)
    for (let x = 0; x < 24; x++) {
      const t = (y - 4) / 17;
      const half = y < 4 ? 1.2 : t < 0.32 ? 3.2 + t * 12 : 7 + (t - 0.32) * 3.2;
      const hem = y > 18 && ((x + step) % 3 === 0 ? y > 19 : false);
      if (Math.abs(x + 0.5 - 11.5) > half || hem) continue;
      const u = (x + 0.5 - 11.5) / half;
      const fold = Math.abs(Math.sin(u * 4.5)) > 0.85 && y > 9;
      b.pset(x, y, shadeAt(R.violet, 0.58 - u * 0.32 - (fold ? 0.22 : 0) + (y < 4 ? 0.2 : 0), x, y));
    }
  // the face: a dark hollow
  for (let y = 6; y < 13; y++)
    for (let x = 8; x < 16; x++) if (Math.hypot((x + 0.5 - 11.5) / 3.4, (y + 0.5 - 9.5) / 3.6) < 1) b.pset(x, y, C(R.void, 0));
  glowEyes(b, [9, 13], 8);
  // tears of blood, running further each frame
  drip(b, 9, 10, 4 + step * 2);
  drip(b, 14, 10, 6 - step * 2);
  return b;
}
export const weeper = (): Sprite => monster("weeper", R.violet, [weeperFrame(0), weeperFrame(1)]);

// --- brood: the gumball jar grown into an egg sac -------------------------------------------

function broodFrame(step: number) {
  const b = blank(24);
  blobs(b, [P.ell(11.5, 13.5, 8.4, 8), P.ell(11.5, 5.5, 4, 2.6)], R.sac, { ambient: 0.35, gloss: 0.5, shine: 16 });
  // what's inside: dark shapes pressing against the membrane, shifting
  const shapes = step ? [[8, 12], [14, 11], [11, 16], [15, 17]] : [[9, 13], [13, 12], [10, 17], [16, 15]];
  for (const [x, y] of shapes) {
    // curled shapes with legs, pressed against the membrane
    box(b, x - 1, y, 3, 2, C(R.sac, 0));
    b.pset(x - 2, y + 2, C(R.sac, 0)), b.pset(x + 2, y + 2, C(R.sac, 0));
    b.pset(x, y, GLOW[step ? 0 : 1]);
  }
  // veins over it
  for (const [x0, y0, x1, y1] of [[6, 9, 9, 15], [9, 15, 8, 19], [17, 8, 15, 14], [15, 14, 17, 19]]) b.line(x0, y0, x1, y1, C(R.flesh, 2));
  // the jar's old lid, torn and hanging
  box(b, 8, 3, 7, 1, C(R.flesh, 3)), b.pset(9, 4, C(R.flesh, 2)), b.pset(13, 4, C(R.flesh, 2));
  drip(b, 11, 21, 1);
  return b;
}
export const brood = (): Sprite => monster("brood", R.sac, [broodFrame(0), broodFrame(1)]);

// --- mite: a candy corn kernel with legs ------------------------------------------------------

function miteFrame(step: number) {
  const b = blank(24);
  // six legs, alternating
  for (const [i, side] of [[0, -1], [1, -1], [2, -1], [0, 1], [1, 1], [2, 1]] as const) {
    const lx = 11.5 + side * 4, ly = 11 + i * 2.5, up = (i + (side > 0 ? 1 : 0) + step) % 2;
    b.line(Math.round(lx), Math.round(ly), Math.round(lx + side * 4), Math.round(ly + 2 - up * 2), C(R.void, 2));
  }
  // the kernel's body, turned to a hard shell
  for (let y = 8; y < 19; y++) {
    const t = (y - 8) / 10, half = 1.4 + t * 3.6;
    for (let x = 0; x < 24; x++) {
      const dx = (x + 0.5 - 11.5) / half;
      if (Math.abs(dx) > 1) continue;
      const r = t < 0.3 ? R.bone : R.sac;
      b.pset(x, y, shadeAt(r, 0.65 - dx * 0.35 - t * 0.15, x, y));
    }
  }
  // mandibles and eyes
  b.pset(10, 19, C(R.void, 2)), b.pset(13, 19, C(R.void, 2)), b.pset(10, 20, C(R.bone, 4)), b.pset(13, 20, C(R.bone, 4));
  glowEyes(b, [10, 13], 15, 1);
  return b;
}
export const mite = (): Sprite => monster("mite", R.sac, [miteFrame(0), miteFrame(1)]);

// --- stalker: a tall twist of black licorice ----------------------------------------------

function stalkerFrame(step: number) {
  const b = blank(24);
  for (let y = 2; y < 22; y++)
    for (let x = 0; x < 24; x++) {
      const t = (y - 2) / 19;
      const half = t < 0.25 ? 3 + t * 6 : 4.5 - (t - 0.25) * 2.4;
      const u = (x + 0.5 - 11.5) / half;
      if (Math.abs(u) > 1) continue;
      const ridge = Math.sin((u * 1.5 + y * 0.55) * Math.PI);
      b.pset(x, y, shadeAt(R.void, 0.45 - u * 0.25 + ridge * 0.18, x, y));
    }
  // long arms, hanging to claws
  const sway = step ? 1 : 0;
  for (const side of [-1, 1]) {
    const x0 = Math.round(11.5 + side * 4.5) - (side < 0 ? 1 : 0);
    for (let y = 8; y < 20; y++) b.pset(x0 + side * Math.round((y - 8) / 5 + (side > 0 ? sway : 0)), y, C(R.void, 2));
    const cx = x0 + side * (3 + (side > 0 ? sway : 0));
    b.pset(cx, 20, C(R.bone, 4)), b.pset(cx + side, 21, C(R.bone, 3));
  }
  glowEyes(b, [9, 13], 6);
  // a red slit of a grin
  for (let x = 9; x < 15; x++) b.pset(x, 10 + (x === 9 || x === 14 ? -1 : 0), C(R.blood, 3));
  return b;
}
export const stalker = (): Sprite => monster("stalker", R.void, [stalkerFrame(0), stalkerFrame(1)]);

// --- the butcher: a huge burnt marshmallow with a cleaver ------------------------------------

function butcherFrame(raised: number) {
  const b = blank(48);
  const cx = 22, rx = 14, top = 12, bottom = 42, ry = 4.5;
  // a charred cylinder: toasted crust, split open where molten goo leaks
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const u = (x + 0.5 - cx) / rx;
      if (Math.abs(u) > 1) continue;
      const edge = Math.sqrt(1 - u * u);
      if (y + 0.5 < top - ry * edge || y + 0.5 > bottom + 2 * edge - 1) continue;
      const onTop = y + 0.5 < top + ry * edge;
      const burn = P.fbm(x * 0.22, y * 0.22, 3);
      const v = onTop ? 0.62 - u * 0.2 : 0.4 + 0.34 * (-0.55 * u + 0.6 * edge) - 0.15 * P.clamp((y - bottom + 6) / 6);
      // toasted gold-brown, burnt black where the fire caught it
      b.pset(x, y, burn > 0.6 ? C(R.char, burn > 0.68 ? 0 : 1) : shadeAt(R.toast, v, x, y));
    }
  // cracks with the white inside oozing out
  for (const [x0, y0, x1, y1] of [[12, 16, 15, 24], [30, 18, 28, 27], [16, 33, 19, 39]]) {
    b.line(x0, y0, x1, y1, C(R.cream, 3));
    drip(b, x1, y1 + 1, 2);
    b.pset(x1, y1 + 1, C(R.cream, 2));
  }
  // its swirl, gone the colour of old blood
  for (let t = 0.6; t < 3 * Math.PI; t += 0.04) {
    const d = t / (3 * Math.PI);
    b.pset(Math.round(cx + Math.cos(t) * d * (rx - 3) - 0.5), Math.round(top + Math.sin(t) * d * (ry - 1) - 0.5), C(R.blood, 2));
  }
  // a bloody apron
  for (let y = 26; y < 41; y++)
    for (let x = 12; x < 32; x++) {
      if (y < 28 && (x < 15 || x > 28)) continue;
      const stain = P.fbm(x * 0.3 + 5, y * 0.3, 3) > 0.52;
      b.pset(x, y, stain ? C(R.blood, 2 + ((x + y) % 5 === 0 ? 1 : 0)) : shadeAt(R.bone, 0.7 - (x - 12) * 0.02, x, y));
    }
  glowEyes(b, [16, 25], 18, 3);
  // a stitched mouth
  for (let x = 17; x < 28; x++) b.pset(x, 23, C(R.void, 0));
  for (const x of [18, 21, 24, 27]) b.pset(x, 22, C(R.void, 1)), b.pset(x, 24, C(R.void, 1));
  // the arm and the cleaver: up, or down mid-chop
  const ax = 37, ay = raised ? 12 : 22;
  blobs(b, [P.cap(33, 26, ax, ay + 6, 3.2, 2.8)], R.toast, { ambient: 0.3 });
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 9; x++) {
      const px = ax - 2 + x, py = ay - 10 + y;
      if (px >= 47 || py < 1) continue;
      const blade = x > 1 && y < 10;
      if (!blade && !(x > 3 && x < 6)) continue;
      const v = blade ? 0.75 - x * 0.05 - y * 0.02 : 0.3;
      b.pset(px, py, blade ? (x > 5 && y > 5 ? C(R.blood, 3) : shadeAt(R.steel, v, px, py)) : C(R.char, 1));
    }
  return b;
}
export const butcher = (): Sprite => monster("butcher", R.toast, [butcherFrame(1), butcherFrame(0)]);

// --- the sweet tooth: the gumdrop king rotted into a mound of eye and teeth ------------------

function sweetToothFrame(f: number) {
  const b = blank(72);
  const wild = f === 2, breathe = f === 1 ? 1 : 0;
  // the mound: the king's gumdrop, sagging, its sugar gone to rot
  lathe(b, {
    cx: 35.5, top: 10 + breathe, bottom: 67, ramp: R.violet, lift: 0.52,
    half: (t) => 30 * Math.sqrt(Math.sin(Math.min(1, t * 1.2) * Math.PI * 0.5)) * (1 + breathe * 0.02) - (t > 0.95 ? (t - 0.95) * 60 : 0),
  });
  // the sugar crust rotted through to meat in patches, and split open in wounds
  for (let y = 0; y < 72; y++)
    for (let x = 0; x < 72; x++) {
      if (!inside(b, x, y)) continue;
      const rot = P.fbm(x * 0.12 + 3, y * 0.12, 3);
      if (rot > 0.6) b.pset(x, y, shadeAt(R.flesh, 0.25 + (rot - 0.6) * 4 - (x - 36) * 0.008, x, y));
      else if (rot < 0.3) b.pset(x, y, C(R.violet, Math.max(0, R.violet.indexOf(b.get(x, y)) - 1)));
    }
  for (const [x0, y0, len] of [[14, 32, 9], [56, 36, 8], [20, 58, 6]]) {
    for (let i = 0; i < len; i++) b.pset(x0 + (i % 2), y0 + i, C(R.blood, 0)), b.pset(x0 + 1 - (i % 2), y0 + i, C(R.guts, 2));
    drip(b, x0, y0 + len, 3);
  }
  // the king's crown, slipped and sunk into the top of it, tarnished
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 20; x++) {
      const spike = y >= 6 || [2, 7, 12, 17].some((sx) => Math.abs(x - sx) <= y * 0.45);
      if (!spike) continue;
      const px = 40 + x, py = 3 + y + Math.round(x * 0.45);
      b.pset(px, py, shadeAt(R.gold, 0.55 - x * 0.015 - y * 0.035, px, py));
    }
  for (const [x, c] of [[46, R.blood], [53, R.bile]] as const) box(b, x, 13 + Math.round((x - 40) * 0.45), 2, 2, C(c, 2));
  // the eye
  const ex = 35.5, ey = 28 + breathe, er = 10;
  for (let y = 0; y < 72; y++)
    for (let x = 0; x < 72; x++) {
      const d = Math.hypot(x + 0.5 - ex, (y + 0.5 - ey) * 1.1) / er;
      if (d > 1) continue;
      if (wild) {
        // burst: a wet red socket
        b.pset(x, y, d < 0.55 ? C(R.void, 0) : shadeAt(R.blood, 0.9 - d * 0.6, x, y));
        continue;
      }
      if (d > 0.88) b.pset(x, y, C(R.flesh, 1));
      else if (d < 0.32) b.pset(x, y, C(R.void, 0));
      else if (d < 0.58) b.pset(x, y, shadeAt([GLOW[1], GLOW[0]], 1 - (d - 0.32) / 0.26, x, y));
      else {
        // the white, veined red
        const vein = Math.abs(Math.sin(Math.atan2(y - ey, x - ex) * 7)) < 0.12 && d > 0.7;
        b.pset(x, y, vein ? C(R.blood, 3) : shadeAt(R.bone, 0.9 - d * 0.4 - (x - ex) * 0.012, x, y));
      }
    }
  if (!wild) box(b, 31, 23 + breathe, 2, 2, WHITE);
  else for (const x of [30, 36, 41]) drip(b, x, 37, 6 + (x % 3));
  // the maw: lips, gums, two rows of teeth, a dark throat, blood running out
  const my = 50, open = wild ? 6 : 3 + breathe;
  for (let y = my - open - 3; y <= my + open + 3; y++)
    for (let x = 12; x < 60; x++) {
      const w = 23 * Math.sqrt(Math.max(0, 1 - ((y - my) / (open + 3.5)) ** 2));
      if (Math.abs(x + 0.5 - 35.5) > w) continue;
      const lip = Math.abs(x + 0.5 - 35.5) > w - 2 || Math.abs(y - my) > open + 1;
      b.pset(x, y, lip ? shadeAt(R.flesh, 0.5 - (x - 35) * 0.01, x, y) : C(R.void, 0));
    }
  // red gums, and teeth gone long, yellowed and gapped
  for (let x = 14; x < 58; x++) {
    if (inside(b, x, my - open - 1) && b.get(x, my - open - 1) === C(R.void, 0)) b.pset(x, my - open - 1, C(R.flesh, 2));
  }
  for (let x = 16; x <= 55; x++) {
    if (P.hash(x, 7, 1) < 0.14) continue;
    const len = 2 + Math.floor(P.hash(x >> 1, 3, 2) * 4);
    for (let i = 0; i < len; i++) b.pset(x, my - open + i, C(i < len - 1 ? R.bone : R.sac, i === 0 ? 3 : i === len - 1 ? 4 : 4));
  }
  for (let x = 18; x <= 53; x++) {
    if (P.hash(x, 9, 4) < 0.18) continue;
    const len = 2 + Math.floor(P.hash(x >> 1, 5, 6) * 3);
    for (let i = 0; i < len; i++) b.pset(x, my + open - i, C(R.bone, i === 0 ? 3 : 4));
  }
  for (const x of [22, 31, 40, 49]) drip(b, x, my + open + 3, 3 + ((x / 9) % 3));
  return b;
}
export const sweetTooth = (): Sprite => monster("sweettooth", R.violet, [0, 1, 2].map(sweetToothFrame));

// --- the floor's hands, and their shadow ----------------------------------------------------

function handsFrame(rise: number) {
  const b = blank(24);
  const ground = 19;
  // two hands of bone and torn gummy, clawing up out of the floor
  for (const [hx, lean] of [[7, -1], [16, 1]] as const) {
    const h = [5, 10, 14][rise];
    // the wrist and palm
    blobs(b, [P.cap(hx, ground, hx + lean, ground - h + 3, 2.4, 2.8)], R.flesh, { ambient: 0.32 });
    // fingers of bone, spread more as they rise
    for (let k = 0; k < 4; k++) {
      const a = -Math.PI / 2 + (k - 1.5) * (0.22 + rise * 0.12) + lean * 0.1;
      const fx = hx + lean, fy = ground - h + 3;
      for (let i = 1; i < 4 + (rise > 0 ? 1 : 0); i++) {
        const px = Math.round(fx + Math.cos(a) * (i + 1.5)), py = Math.round(fy + Math.sin(a) * (i + 1.5));
        if (py > 0) b.pset(px, py, C(R.bone, i === 3 ? 5 : 4));
      }
    }
  }
  // the floor torn open around them
  box(b, 3, ground + 1, 18, 2, C(R.blood, 1));
  return b;
}
export const hands = (): Sprite => monster("hands", R.flesh, [0, 1, 2].map(handsFrame));

/** the shadow where hands, or a stalker, will come up */
export function mark(): Sprite {
  const b = blank(24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) if (Math.hypot((x + 0.5 - 12) / 8, (y + 0.5 - 12) / 3) < 1) b.pset(x, y, C(R.void, P.bt(x, y) < 0.3 ? 1 : 0));
  return { name: "mark", frames: [b] };
}

// --- gore --------------------------------------------------------------------------------

/** blood on the floor, in three shapes; no outline, as they lie flat */
export function splats(): Sprite {
  const frames = [0, 1, 2].map((k) => {
    const b = blank(24);
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const a = Math.atan2(y - 12, x - 12), d = Math.hypot(x + 0.5 - 12, (y + 0.5 - 12) * 1.25);
        const r = 5.5 + 2.2 * Math.sin(a * (3 + k) + k) + 1.4 * Math.sin(a * 7 + k * 2);
        if (d < r) b.pset(x, y, shadeAt(R.blood, 0.7 - d / 14 + (P.fbm(x * 0.4 + k * 9, y * 0.4, 2) - 0.5) * 0.3, x, y));
      }
    // flung drops
    for (let i = 0; i < 6; i++) {
      const a = P.hash(i, k, 5) * Math.PI * 2, d = 8 + P.hash(i, k, 9) * 3;
      b.pset(Math.round(12 + Math.cos(a) * d), Math.round(12 + Math.sin(a) * d * 0.8), C(R.blood, 2));
    }
    return b;
  });
  return { name: "splat", frames };
}

/** a monster bursting: blood, meat and bone flying out */
export function bloodPop(): Sprite {
  const frames = [0, 1, 2, 3].map((f) => {
    const b = blank(24);
    const t = (f + 1) / 4;
    if (f === 0) blobs(b, [P.ell(11.5, 11.5, 5, 5)], R.blood, { ambient: 0.5 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + P.hash(i, 1, 1), d = 3 + t * (6 + P.hash(i, 2, 2) * 4);
      const x = Math.round(11.5 + Math.cos(a) * d), y = Math.round(11.5 + Math.sin(a) * d + t * t * 3);
      const c = i % 4 === 0 ? C(R.bone, 4) : i % 3 === 0 ? C(R.guts, 3) : C(R.blood, 2 + (i % 2));
      if (f < 3) box(b, x, y, 2, 2, c);
      else b.pset(x, y, c);
    }
    return b;
  });
  return { name: "bloodpop", frames };
}

/** a weeper's tear of blood */
export function bloodDrop(): Sprite {
  const b = blank(12);
  for (let y = 1; y < 11; y++)
    for (let x = 0; x < 12; x++) {
      const t = (y - 1) / 9, half = t < 0.45 ? t * 6 : 2.8 * Math.sqrt(Math.max(0, 1 - ((t - 0.68) / 0.33) ** 2));
      if (Math.abs(x + 0.5 - 6) > half) continue;
      b.pset(x, y, shadeAt(R.blood, 0.8 - (x - 4) * 0.12 - t * 0.2, x, y));
    }
  b.pset(5, 6, C(R.flesh, 5));
  return monster("blood_drop", R.blood, [b]);
}

/** a tooth flung by the sweet tooth, roots and all */
export function toothShot(): Sprite {
  const b = blank(12);
  blobs(b, [P.ell(6, 4.5, 3.4, 2.8)], R.bone, { ambient: 0.4 });
  for (let y = 6; y < 10; y++) b.pset(4, y, C(R.bone, 2)), b.pset(7, y, C(R.bone, 2));
  b.pset(4, 10, C(R.blood, 2)), b.pset(7, 10, C(R.blood, 2));
  return monster("tooth", R.bone, [b]);
}

// --- pip's nightmare weapons ----------------------------------------------------------------

/** the bone scythe's blade, turned round pip; and the fading afterimage it leaves */
export function scythe(): Sprite {
  const blade = blank(48);
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const dx = x + 0.5 - 24, dy = y + 0.5 - 24, d = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx);
      // a crescent along the right, from above round to below, widest in the middle
      if (Math.abs(a) > 1.25) continue;
      const width = 6 * Math.cos(a * 1.2) ** 1.5;
      if (d < 21 - width || d > 22.5) continue;
      // vertebrae along the back of the blade
      const knuckle = d > 21.3 && Math.floor((a + 2) * 9) % 2 === 0;
      a = (d - (21 - width)) / (width + 1.5);
      blade.pset(x, y, knuckle ? C(R.bone, 2) : shadeAt(R.bone, 0.35 + a * 0.6, x, y));
    }
  const ghost = blank(48);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (blade.get(x, y) >>> 24 && P.bt(x, y) < 0.4) ghost.pset(x, y, C(R.bone, 3));
  return { name: "scythe", frames: [finishNightmare("scythe_0", blade, R.bone), ghost] };
}

/** a haunted tooth, glowing as it hunts */
export function ghostTooth(): Sprite {
  const b = blank(12);
  blobs(b, [P.ell(6, 5, 3.2, 2.6)], R.bone.slice(2), { ambient: 0.6 });
  b.pset(4, 8, C(R.bone, 4)), b.pset(7, 8, C(R.bone, 4));
  // lit by its glow on one side, the nightmare's red on the other
  const out = P.crop(P.selout(b, GLOW[1], OUTLINE_RED), 1, 1, 12, 12);
  out.pset(4, 3, GLOW[0]);
  return { name: "ghost_tooth", frames: [out] };
}

/** a watching eye, circling pip: bloodshot white, its glowing iris looking out */
export function eye(): Sprite {
  const b = blank(14);
  blobs(b, [P.ell(7, 7, 4.6, 4.4)], R.bone.slice(2), { ambient: 0.62, gloss: 0.5 });
  // veins creeping in from the edge
  for (const [x0, y0, x1, y1] of [[3, 5, 5, 6], [3, 9, 5, 8], [10, 10, 9, 8]]) b.line(x0, y0, x1, y1, C(R.blood, 3));
  // the iris, off to one side, and its pupil
  blobs(b, [P.ell(8.5, 6.5, 2.2, 2.2)], R.sac, { ambient: 0.6 });
  box(b, 8, 6, 2, 2, C(R.void, 0));
  b.pset(7, 5, WHITE);
  const out = P.crop(P.selout(b, C(R.blood, 2), OUTLINE_RED), 1, 1, 14, 14);
  return { name: "eye", frames: [out] };
}

/** pip's burning trail: hot pink, so it's never taken for the crawlers' blood */
export function pool(): Sprite {
  const frames = [0, 1].map((k) => {
    const b = blank(24);
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const a = Math.atan2(y - 12, x - 12), d = Math.hypot(x + 0.5 - 12, (y + 0.5 - 12) * 1.5);
        if (d > 8 + Math.sin(a * 4 + k) * 1.2) continue;
        b.pset(x, y, shadeAt(R.pink, 0.5 + (P.fbm(x * 0.5, y * 0.5 + k * 3, 2) - 0.5) * 0.9, x, y));
      }
    for (const [x, y] of k ? [[9, 10], [15, 13]] : [[13, 9], [8, 13]]) b.pset(x, y, C(R.cream, 4));
    return b;
  });
  return { name: "pool", frames };
}

// --- the floor ----------------------------------------------------------------------------

/**
 * the picnic cloth, rotted: the same gingham gone dark, soaked in old blood, torn through to
 * nothing in places, with teeth and bone dropped about. it wraps at `size`, like the candy floor.
 */
export function rottenFloor(size: number, random: () => number): Buf {
  const b = blank(size);
  const stripes = Math.round(size / 12.8);
  // seamless noise: sampled on a torus so the floor wraps
  const wrapped = (x: number, y: number, scale: number) => {
    const ax = (x / size) * Math.PI * 2, ay = (y / size) * Math.PI * 2, r = (size * scale) / (Math.PI * 2);
    return P.fbm(Math.cos(ax) * r + Math.sin(ay) * r * 0.37, Math.sin(ax) * r + Math.cos(ay) * r * 0.61, 3);
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const across = Math.floor((x * stripes) / size) % 2, down = Math.floor((y * stripes) / size) % 2;
      const stain = wrapped(x, y, 0.045);
      if (stain > 0.74) b.pset(x, y, C(R.void, 0));
      else if (stain > 0.67) b.pset(x, y, C(R.blood, stain > 0.71 ? 0 : 1));
      else b.pset(x, y, C(R.rot, 3.4 - (across + down) * 1.2));
    }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(random() * (size - 3)), y = Math.floor(random() * (size - 3));
    if (random() < 0.5) box(b, x, y, 2, 1, C(R.bone, 2));
    else b.pset(x, y, C(R.bone, 3)), b.pset(x + 1, y + 1, C(R.bone, 1));
  }
  return b;
}

export function nightmare(): Sprite[] {
  return [husk(), crawler(), lurcher(), weeper(), brood(), mite(), stalker(), butcher(), sweetTooth(), hands(), mark(), splats(), bloodPop(), bloodDrop(), toothShot(), scythe(), ghostTooth(), pool(), eye()];
}
