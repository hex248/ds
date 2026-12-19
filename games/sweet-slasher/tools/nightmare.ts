// the art of sweet slasher's second phase, where pip's world falls apart.
// same rules as art.ts: one character per pixel, "." is see-through.

import { type Grid, blank, bob, hero, outlined, popFrames, toGrid } from "./art";

// --- pip, crying -------------------------------------------------------------------

/** pip's walk frames with a frown and tears running down, the tears a pixel further on each frame */
export const heroCrying: Grid[] = hero.map((frame, f) => {
  const cells = frame.map((row) => [...row]);
  // the top of the face is a row lower on the second walk frame
  const face = f === 0 ? 5 : 6;
  // a sad brow over each eye
  cells[face][4] = "k";
  cells[face][11] = "k";
  // cheeks go wet instead of rosy
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (cells[y][x] === "r") cells[y][x] = "w";
  // a frown: the mouth's corners turn down
  const mouth = face + 4;
  cells[mouth + 1][6] = "k";
  cells[mouth + 1][9] = "k";
  // tears from both eyes
  for (const ex of [5, 10]) {
    for (let y = face + 3; y < face + 8; y++) if ((y + f) % 2 === 0 && cells[y][ex] === "w") cells[y][ex] = "c";
    cells[face + 3][ex] = "c";
  }
  return toGrid(cells);
});

// --- the nightmare roster ------------------------------------------------------------

/** a hollowed-out bone-white shell with burning, bleeding eyes; they come in droves */
const huskStill: Grid = [
  "................",
  "................",
  ".......kk.......",
  ".....kkssk......",
  "....ksSsssk.....",
  "...ksSssssssk...",
  "...kssssssssk...",
  "..kssWVssVWssk..",
  "..kssWWssWWssk..",
  "..kssESSSSESsk..",
  "..kssEsiisEssk..",
  "..kssssiissssk..",
  "...kSsESSSSSk...",
  "....kkkEkkkk....",
  "........E.......",
  "................",
];
export const husk: Grid[] = [huskStill, bob(huskStill).map((r, y) => (y === 15 ? "........E......." : r))];

/** split open, dragging what's left of its insides; it leaves a trail */
const crawlerStill: Grid = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "....kkkkkk......",
  "...krrRrrrk.....",
  "..krrkrkrrrkkk..",
  "..krWVrrrrrEEek.",
  ".kRrWWEEErEeEEk.",
  ".kRrrEeeEEEEDk..",
  "..kRREEDDEDkk...",
  "...kkkDkkDk.....",
  ".....kE..kEk....",
  "......E...E.....",
  "................",
];
export const crawler: Grid[] = [crawlerStill, crawlerStill.map((r, y) => (y >= 12 ? r.replace("kkkDkkDk", "kkDkkkDk").replace("kE..kEk", "Ek..kEk") : r))];

/** a melted thing that's mostly mouth; it twitches, then lunges twice */
const lurcherStill: Grid = [
  "................",
  "................",
  ".....kkkkkk.....",
  "...kkQTQQTQkk...",
  "..kQQVQQQQVQQk..",
  "..kQWeQQQQeWQk..",
  ".kQQQQQQQQQQQQk.",
  ".kQkkkkkkkkkkQk.",
  ".kkswswswswswkk.",
  ".kiiiiiiiiiiiik.",
  ".kkwswswswswskk.",
  ".kQkkkkkkkkkkQk.",
  "..kQQTQQQQTQQk..",
  "...kkEkkkkEkk...",
  ".....E....E.....",
  "................",
];
export const lurcher: Grid[] = [lurcherStill, bob(lurcherStill)];

/** a pale hooded thing crying blood; it keeps away and weeps at you */
const weeperStill: Grid = [
  "................",
  ".....kkkkkk.....",
  "....kssssssk....",
  "...kssssssssk...",
  "...ksWVssVWsk...",
  "...ksEWssWEsk...",
  "...ksEssssEsk...",
  "...ksssksssk....",
  "....kssEssEk....",
  "...kAAAAAAAAk...",
  "..kAAAAEAAAAAk..",
  "..kAAAAAAAEAAk..",
  ".kAAAAAAAAAAAAk.",
  ".kAkAAkAAkAAkAk.",
  ".kk.kk.kk.kk.kk.",
  "................",
];
export const weeper: Grid[] = [weeperStill, weeperStill.map((r, y) => (y >= 13 ? (y === 13 ? ".kAAkAAkAAkAAkk." : "..kk.kk.kk.kk...") : r))];

/** a bloated orange sac, veined with blood; something burning inside wants out */
const broodStill: Grid = [
  "................",
  "......kkkk......",
  "....kkOOookk....",
  "...kOOoOOoOOk...",
  "..kOoOOEEOOoOk..",
  "..kOOEEooEEOOk..",
  ".kOoOOoWWoOOoOk.",
  ".kOOoOWVVWOoOOk.",
  ".kOoOOWVVWOOoOk.",
  ".kOOEoOWWOoEOOk.",
  "..kOOEEooEEOOk..",
  "..kOoOOOOOOoOk..",
  "...kkOOEEOOkk...",
  ".....kkEEkk.....",
  ".......EE.......",
  "................",
];
export const brood: Grid[] = [broodStill, broodStill.map((r) => r.replace("VV", "WW"))];

/** what comes out of a brood sac: small, fast and many */
const miteStill: Grid = [
  "................",
  "................",
  "................",
  "................",
  "................",
  "....k......k....",
  ".....kkkkkk.....",
  "...kkOOOOOOkk...",
  "....kOVeeVOk....",
  "...kkOOOOOOkk...",
  ".....kkkkkk.....",
  "....k......k....",
  "................",
  "................",
  "................",
  "................",
];
export const mite: Grid[] = [
  miteStill,
  miteStill.map((r, y) => (y === 5 || y === 11 ? ".....k....k....." : y === 7 || y === 9 ? "..kkkOOOOOOkkk.." : r)),
];

/** a tall shadow, darker than the dark, with burning eyes and a wide grin; it vanishes and comes back beside you */
const stalkerStill: Grid = [
  "......kkkk......",
  ".....kiiiik.....",
  "....kiiiiiik....",
  "....kiViiVik....",
  "....kiWiiWik....",
  "....kiiiiiik....",
  "....kiwwwwik....",
  "....kiEiiEik....",
  ".....kiiiik.....",
  "....kiiiiiik....",
  "...kiikiikiik...",
  "...kiik..kiik...",
  "..kiik....kiik..",
  "..kik......kik..",
  "..kk........kk..",
  "................",
];
export const stalker: Grid[] = [stalkerStill, bob(stalkerStill)];

/** a pellet of blood, wept by a weeper */
export const bloodDrop: Grid = [
  "...kk...",
  "..kEek..",
  ".kEeeEk.",
  ".kEEEEk.",
  "kEEEEEEk",
  "kEEEEEDk",
  ".kEEDDk.",
  "..kkkk..",
];

/** a tooth, spat by the sweet tooth */
export const tooth: Grid = [
  "..kkkk..",
  ".kssssk.",
  "kswsssSk",
  "ksssssSk",
  ".ksssSk.",
  ".kssSSk.",
  "..ksSk..",
  "...kk...",
];

// --- procedural ------------------------------------------------------------------------

/** deterministic noise, so every build draws the same */
function noiseAt(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** blood splats left on the floor, 16x16: lumpy blobs with drips, no outline */
export function splats(): Grid[] {
  return [0, 1, 2].map((seed) => {
    const cells = blank(16, 16);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - 8;
        const dy = y + 0.5 - 8;
        const angle = Math.atan2(dy, dx);
        // a wobbly edge with a few long splashes
        const reach = 4.5 + 1.5 * Math.sin(angle * 3 + seed) + (noiseAt(Math.round(angle * 4), 0, seed) > 0.7 ? 2.5 : 0);
        const r = Math.hypot(dx, dy);
        if (r > reach) continue;
        cells[y][x] = r < reach * 0.45 ? "D" : noiseAt(x, y, seed) > 0.8 ? "e" : "E";
      }
    // a few droplets thrown clear
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(noiseAt(i, 1, seed) * 16);
      const y = Math.floor(noiseAt(i, 2, seed) * 16);
      cells[y][x] = "E";
    }
    return toGrid(cells);
  });
}

/** the pop when something bursts in the nightmare: the confetti, in blood */
export function bloodPopFrames(): Grid[] {
  const swap: Record<string, string> = { P: "E", Y: "e", C: "D", M: "E", G: "D", O: "e", w: "e", R: "E", y: "e" };
  return popFrames().map((g) => g.map((row) => [...row].map((c) => swap[c] ?? c).join("")));
}

/** hands reaching up out of the floor, 16x16: three frames, from fingertips to a full grasp */
export function handFrames(): Grid[] {
  return [0.35, 0.7, 1].map((reach) => {
    const cells = blank(16, 16);
    const base = 15;
    const fingers = [3, 6, 9, 12];
    fingers.forEach((fx, i) => {
      const height = Math.round((6 + (i === 1 || i === 2 ? 2 : 0)) * reach);
      for (let y = base - 4 - height; y < base - 3; y++) {
        if (y < 0) continue;
        cells[y][fx] = "s";
        cells[y][fx + 1] = y === base - 4 - height ? "S" : "s";
      }
    });
    // the palm, and blood where it breaks the floor
    const palmTop = base - 4 - Math.round(2 * reach);
    for (let y = Math.max(0, palmTop); y <= base - 2; y++) for (let x = 3; x <= 13; x++) cells[y][x] = y >= base - 3 ? "E" : "s";
    for (let x = 1; x <= 15; x++) if (noiseAt(x, 9, 4) > 0.4) cells[base][x] = "D";
    return outlined(cells);
  });
}

/** the shadow that marks where a stalker will come back, or hands will rise: 16x16 */
export const markShadow: Grid = (() => {
  const cells = blank(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = (x + 0.5 - 8) / 7.5;
      const dy = (y + 0.5 - 8) / 4.5;
      if (dx * dx + dy * dy <= 1) cells[y][x] = dx * dx + dy * dy > 0.6 ? "j" : "i";
    }
  return toGrid(cells);
})();

/** the butcher: a hulk in a bloody apron with a cleaver, 32x32, two frames */
export function butcherFrames(): Grid[] {
  return [0, 1].map((f) => {
    const cells = blank(32, 32);
    const rect = (x0: number, y0: number, x1: number, y1: number, c: string) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (y >= 0 && y < 32 && x >= 0 && x < 32) cells[y][x] = c;
    };
    const sway = f;
    // legs, body and apron
    rect(9, 26, 12, 30 - sway, "j");
    rect(19, 26, 22, 29 + sway, "j");
    rect(6, 11, 25, 26, "S");
    rect(9, 14, 22, 27, "s");
    for (let y = 14; y <= 27; y++) for (let x = 9; x <= 22; x++) if (noiseAt(x, y, 7) > 0.72) cells[y][x] = noiseAt(x, y, 8) > 0.5 ? "E" : "D";
    // arms, one raised with the cleaver
    rect(2, 12, 5, 21, "S");
    rect(26, 6 + sway, 29, 14 + sway, "S");
    rect(23, 0 + sway, 31, 6 + sway, "J");
    rect(23, 6 + sway, 31, 6 + sway, "E");
    cells[1 + sway][24] = "s";
    // head: a sack over it, eye holes and a stitched mouth
    rect(10, 2, 21, 11, "S");
    rect(12, 5, 13, 6, "i");
    rect(18, 5, 19, 6, "i");
    for (let x = 12; x <= 19; x += 2) cells[9][x] = "k";
    for (let x = 12; x <= 19; x++) cells[8][x] = x % 2 ? "k" : "S";
    cells[7][12] = "E";
    cells[7][19] = "E";
    return outlined(cells);
  });
}

/**
 * the sweet tooth, the last thing in the nightmare: a rotting mound that's all
 * mouth, with one great eye. 48x48: two frames calm, and a third with the eye
 * burst for when it's enraged.
 */
export function sweetToothFrames(): Grid[] {
  return [0, 1, 2].map((f) => {
    const cells = blank(48, 48);
    const open = f === 1 ? 2 : 0;
    // the mound
    for (let y = 6; y < 47; y++)
      for (let x = 2; x < 46; x++) {
        const dx = (x + 0.5 - 24) / 22;
        const dy = (y + 0.5 - 46) / 40;
        if (dx * dx + dy * dy > 1) continue;
        const n = noiseAt(x, y, 11);
        cells[y][x] = n > 0.9 ? "t" : n > 0.75 ? "E" : y > 40 ? "D" : "N";
      }
    // the mouth: a wide dark gash with jagged teeth top and bottom
    const mouthTop = 26 - open;
    const mouthBottom = 38 + open;
    for (let y = mouthTop; y <= mouthBottom; y++)
      for (let x = 7; x <= 40; x++) {
        const edge = Math.abs(x - 23.5) / 17;
        if (y < mouthTop + edge * 4 || y > mouthBottom - edge * 3) continue;
        cells[y][x] = "i";
      }
    for (let x = 9; x <= 38; x += 3) {
      const tall = 3 + ((x * 7) % 3);
      for (let t = 0; t < tall; t++) {
        cells[mouthTop + 2 + t][x] = t === tall - 1 ? "S" : "s";
        cells[mouthTop + 2 + t][x + 1] = t >= tall - 2 ? "S" : "s";
      }
      for (let t = 0; t < tall - 1; t++) {
        cells[mouthBottom - 2 - t][x + 1] = "s";
        cells[mouthBottom - 2 - t][x + 2] = t === tall - 2 ? "S" : "s";
      }
    }
    // drool
    for (const dx of [14, 30]) for (let y = mouthBottom; y < mouthBottom + 5; y++) if (y < 47) cells[y][dx] = "E";
    // the eye
    for (let y = 8; y <= 22; y++)
      for (let x = 15; x <= 32; x++) {
        const dx = (x + 0.5 - 24) / 8.5;
        const dy = (y + 0.5 - 15) / 7;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        if (f === 2) {
          // burst: a raw socket
          cells[y][x] = d < 0.4 ? "i" : noiseAt(x, y, 3) > 0.5 ? "e" : "E";
          continue;
        }
        cells[y][x] = noiseAt(x, y, 5) > 0.88 ? "E" : "s";
      }
    if (f !== 2) {
      for (let y = 12; y <= 18; y++) for (let x = 21; x <= 26; x++) if ((x - 23.5) ** 2 / 9 + (y - 15) ** 2 / 12 <= 1) cells[y][x] = "i";
      cells[13][22] = "w";
    } else {
      for (let y = 22; y < 28; y++) cells[y][20 + (y % 2)] = "E";
    }
    return outlined(cells);
  });
}

/** the floor of the nightmare: the picnic rotted dark, stained and strewn with bones */
export function nightmareFloor(size: number, random: () => number): string[][] {
  const floor: string[][] = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => (((x >> 4) + (y >> 4)) % 2 ? "Z" : "z")),
  );
  // dark stains
  for (let i = 0; i < 18; i++) {
    const cx = Math.floor(random() * size);
    const cy = Math.floor(random() * size);
    const r = 3 + random() * 6;
    for (let y = -10; y <= 10; y++)
      for (let x = -10; x <= 10; x++) {
        if (x * x + y * y > r * r || random() < 0.25) continue;
        floor[(cy + y + size) % size][(cx + x + size) % size] = random() < 0.2 ? "D" : "K";
      }
  }
  // flecks where the sprinkles were
  for (let i = 0; i < 220; i++) {
    const x = Math.floor(random() * size);
    const y = Math.floor(random() * size);
    floor[y][x] = random() < 0.5 ? "D" : "H";
  }
  // small bones
  for (let i = 0; i < 12; i++) {
    const x = Math.floor(random() * (size - 8));
    const y = Math.floor(random() * (size - 4));
    for (let k = 1; k < 6; k++) floor[y + 1][x + k] = "J";
    for (const ex of [0, 6]) {
      floor[y][x + ex] = "J";
      floor[y + 2][x + ex] = "J";
    }
  }
  return floor;
}

// --- pip's nightmare weapons ---------------------------------------------------------

/**
 * the bone scythe's blade, swung all the way round pip: a crescent of bone along
 * the right edge of a 32x32 square, drawn turned about its middle. the second
 * frame is its fading afterimage
 */
export function scytheFrames(): Grid[] {
  return [false, true].map((ghost) => {
    const cells = blank(32, 32);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const dx = x + 0.5 - 16;
        const dy = y + 0.5 - 16;
        const r = Math.hypot(dx, dy);
        const a = (Math.atan2(dy, dx) * 180) / Math.PI;
        // the blade leads with its point: thick behind, curving to a fine tip ahead
        if (a < -70 || a > 40) continue;
        const along = (a + 70) / 110;
        const inner = 15.5 - 5 * Math.sin(along * Math.PI) ** 0.7;
        if (r > 15.5 || r < inner) continue;
        if (ghost && (x + y) % 2 === 0) continue;
        const edge = r > 14.4;
        cells[y][x] = ghost ? "S" : edge ? "w" : r < inner + 1.2 ? "S" : "s";
      }
    }
    const out = cells.map((row) => [...row]);
    if (!ghost)
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          if (cells[y][x] !== ".") continue;
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => cells[y + oy]?.[x + ox] && cells[y + oy][x + ox] !== ".");
          if (near) out[y][x] = "a";
        }
    return toGrid(out);
  });
}

/** a haunted tooth, hunting: bone, burning at its edges */
export const ghostTooth: Grid = [
  "..WWWW..",
  ".WswwsW.",
  "WsswwssW",
  "WssssssW",
  ".WsWWsW.",
  ".WsW.Ws.",
  "..W...W.",
  "........",
];

/** pip's own blood, burning hot pink so it's never taken for a crawler's trail; two frames of shimmer */
const poolStill: Grid = [
  "................",
  "................",
  "................",
  ".....aaaaaa.....",
  "...aaPPPPPPaa...",
  "..aPPPpPPPPPPa..",
  ".aPPpqpPPPPpPPa.",
  ".aPPPpPPPPPPPPa.",
  ".aPPPPPPPpPPPPa.",
  ".aPPPPPPpqpPPPa.",
  "..aPPPPPPpPPPa..",
  "...aaPPPPPPaa...",
  ".....aaaaaa.....",
  "................",
  "................",
  "................",
];
export const pool: Grid[] = [poolStill, poolStill.map((r) => r.replace("pqp", "PpP").replace("PPPpPPPPPPPPa", "PPPPPPPpPPPPa"))];

/** the level-up icons for the nightmare's weapons (16x16) */
export const nightmareIcons: Record<string, Grid> = {
  scythe: [
    "....kkkkkk......",
    "..kkswwwwskk....",
    ".kswwkkkkwwsk...",
    ".kwkk....kkswk..",
    "..k........kssk.",
    "............ksk.",
    "...........kNk..",
    "..........kNk...",
    ".........kNk....",
    "........kNk.....",
    ".......kNk......",
    "......kNk.......",
    ".....kNk........",
    "....kNk.........",
    "...kNk..........",
    "....k...........",
  ],
  teeth: [
    "................",
    "..kkkk....kkkk..",
    ".kwssWk..kwssWk.",
    ".kssssk..kssssk.",
    ".kWssWk..kWssWk.",
    ".ksWWsk..ksWWsk.",
    "..kWkWk...kWkWk.",
    "...k.k.....k.k..",
    "......kkkk......",
    ".....kwssWk.....",
    ".....kssssk.....",
    ".....kWssWk.....",
    ".....ksWWsk.....",
    "......kWkWk.....",
    ".......k.k......",
    "................",
  ],
  pool: [
    "................",
    "................",
    ".......kk.......",
    "......kPPk......",
    "......kPPk......",
    ".....kPpPPk.....",
    ".....kPPPPk.....",
    "......kkkk......",
    "................",
    "...kkkkkkkkkk...",
    "..kPPPpPPPPPPk..",
    ".kPPpqpPPPPpPPk.",
    ".kPPPpPPPPPPPPk.",
    "..kPPPPPPpPPPk..",
    "...kkkkkkkkkk...",
    "................",
  ],
  shadow: [
    "................",
    "......kkkk......",
    "....kkiiiikk....",
    "...kiiiiiiiik...",
    "..kkkkkkkkkkkk..",
    "..kiiiiiiiiiik..",
    ".kiiiViiiiViiik.",
    ".kiiiWiiiiWiiik.",
    ".kiiiiiiiiiiiik.",
    ".kiiiiiikkiiiik.",
    ".kiiiiiiiiiiiik.",
    "..kiiiiiiiiiik..",
    "..kiiiiiiiiiik..",
    "...kkiiiiiikk...",
    "....kik..kik....",
    "....kkk..kkk....",
  ],
};
