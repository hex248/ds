// sweet slasher's art still drawn as character grids: the palette, the hud's icons, the font,
// and helpers the nightmare's sprites use. one character is one pixel; `palette` maps
// characters to colours, "." is transparent. phase one's sprites are drawn in tools/sprites.

export type Grid = string[];

/** the named colours, first in the shared 256-colour palette (index 0 is transparent); drawn sprites' colours follow */
export const palette: Record<string, string> = {
  k: "#2b1633", // outline
  w: "#ffffff",
  P: "#ff4f9a", // hot pink
  p: "#ff9cc8",
  q: "#ffd1e6",
  C: "#2fc8ff", // cyan
  c: "#a6efff",
  M: "#2fd68f", // mint
  m: "#b4ffd8",
  Y: "#ffcf2f", // lemon
  y: "#fff3a3",
  G: "#9a5bff", // grape
  g: "#d6bcff",
  O: "#ff8a3d", // orange
  o: "#ffc08a",
  R: "#ff3d5a", // cherry
  r: "#ff8c9b",
  B: "#3d6bff", // blue
  b: "#9cb8ff",
  N: "#8a4b2b", // chocolate
  n: "#c27a4e",
  f: "#ffe6f1", // floor
  F: "#ffd5e8",
  h: "#fff6fa",
  x: "#f4bcd6", // floor shadow
  u: "#3a1f4a", // ui dark
  U: "#5b3270",
  v: "#7d4a95",
  L: "#fff0f7", // ui light
  l: "#ffe0ee",
  // the nightmare: blood, bone, rot and the dark
  D: "#4a0710", // dried blood
  E: "#9e1022", // blood
  e: "#e0332f", // fresh blood
  i: "#120a0f", // void
  j: "#33262d", // ash
  J: "#6b5a61", // grey ash
  s: "#d8c8b4", // bone
  S: "#8c7a6b", // dirty bone
  t: "#3f4a2c", // rot
  T: "#76844c", // sick green
  z: "#1d1218", // dark floor
  Z: "#281820", // dark floor, the other square
  H: "#3a2430", // dark floor, light
  K: "#140b10", // dark floor, shadow
  // the nightmare's monsters: each kind its own colour, a dull red outline, and eyes that glow
  a: "#7a1426", // their outline
  V: "#fff4b0", // an eye's glow
  W: "#ff8a2a", // around it
  Q: "#9dbb3c", // bile
  A: "#6a3cc4", // violet
};

/** the second walk frame of a 16x16 grid: the whole thing one pixel lower */
export const bob = (grid: Grid): Grid => [".".repeat(grid[0].length), ...grid.slice(0, -1)];

/** white silhouette with the outline kept, for hit flashes */
export function flash(grid: Grid): Grid {
  return grid.map((row) => row.replace(/[^.k]/g, "w"));
}

/** sugar crystal; c, C and B are swapped for each value */
const gemBase: Grid = [
  "...kk...",
  "..kcck..",
  ".kcwcCk.",
  "kcwcCCCk",
  "kCcCCCBk",
  ".kCCCBk.",
  "..kCBk..",
  "...kk...",
];

// --- procedural sprites ---------------------------------------------------------


export function blank(w: number, h: number): string[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => "."));
}

export const toGrid = (cells: string[][]): Grid => cells.map((r) => r.join(""));

/** confetti pop when an enemy bursts: four frames, 16x16 */
export function popFrames(): Grid[] {
  const colours = ["P", "Y", "C", "M", "G", "O", "w", "R"];
  return [0, 1, 2, 3].map((f) => {
    const cells = blank(16, 16);
    if (f === 0) {
      for (const [x, y] of [
        [7, 5],
        [8, 5],
        [5, 7],
        [6, 7],
        [7, 7],
        [8, 7],
        [9, 7],
        [10, 7],
        [6, 8],
        [7, 8],
        [8, 8],
        [9, 8],
        [7, 9],
        [8, 9],
        [7, 10],
        [8, 10],
      ])
        cells[y][x] = y === 7 || y === 8 ? "w" : "y";
    }
    const radius = 2 + f * 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + f * 0.3;
      const x = Math.round(7.5 + Math.cos(a) * radius);
      const y = Math.round(7.5 + Math.sin(a) * radius);
      const c = colours[i];
      const size = f < 3 ? 2 : 1;
      for (let oy = 0; oy < size; oy++)
        for (let ox = 0; ox < size; ox++) if (cells[y + oy]?.[x + ox] !== undefined) cells[y + oy][x + ox] = c;
    }
    return toGrid(cells);
  });
}

/** rings every filled shape with a one pixel outline */
export function outlined(cells: string[][]): Grid {
  const out = cells.map((r) => [...r]);
  for (let y = 0; y < cells.length; y++) {
    for (let x = 0; x < cells[y].length; x++) {
      if (cells[y][x] !== ".") continue;
      const near = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([ox, oy]) => (cells[y + oy]?.[x + ox] ?? ".") !== ".");
      if (near) out[y][x] = "k";
    }
  }
  return toGrid(out);
}

/** a swirly lollipop on a stick, 16x16; it circles pip */
function lollipop(): Grid {
  const cells = blank(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 8;
      const dy = y + 0.5 - 6.5;
      const r = Math.hypot(dx, dy);
      if (r > 5.6) continue;
      const turn = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
      cells[y][x] = Math.floor(r / 1.4 + turn * 2) % 2 ? "w" : "P";
    }
  cells[3][5] = "w";
  for (let y = 12; y <= 14; y++) cells[y][7] = cells[y][8] = "w";
  return outlined(cells);
}

// --- upgrade icons (16x16) -------------------------------------------------------

export const icons: Record<string, Grid> = {
  damage: [
    "..........kkk...",
    ".........kwwPk..",
    "........kwPPwk..",
    ".......kPwwPk...",
    "......kwPPwk....",
    ".....kPwwPk.....",
    "....kwPPwk......",
    "...kPwwPk.......",
    "..kwPPwk........",
    ".kPwwPk.........",
    "kwPPwk..........",
    "kPwwk...........",
    "kwPk............",
    ".kk.............",
    "................",
    "................",
  ],
  speed: [
    "........kkkk....",
    ".......kYYYk....",
    "......kYyYk.....",
    ".....kYyYk......",
    "....kYyYk.......",
    "...kYyYkkkkk....",
    "..kYyyyyyyYk....",
    "..kkkkkYyYk.....",
    "......kYyk......",
    ".....kYyk.......",
    "....kYyk........",
    "...kYyk.........",
    "...kYk..........",
    "...kk...........",
    "................",
    "................",
  ],
  size: [
    "......kkkk......",
    "....kkGGGGkk....",
    "...kGGPPPPGGk...",
    "..kGPPYYYYPPGk..",
    "..kGPYCCCCYPGk..",
    ".kGPYCwwwwCYPGk.",
    ".kGPYCwkkwCYPGk.",
    ".kGPYCwkkwCYPGk.",
    ".kGPYCwwwwCYPGk.",
    "..kGPYCCCCYPGk..",
    "..kGPPYYYYPPGk..",
    "...kGGPPPPGGk...",
    "....kkGGGGkk....",
    "......kNNk......",
    "......kNNk......",
    "......kkkk......",
  ],
  twin: [
    "....kkkk........",
    "..kkPPPPkk......",
    ".kPPYYYYPPk.....",
    ".kYYk..kkYYk....",
    "kCCk.....kCk....",
    "kk........kk....",
    "................",
    "................",
    "....kk........kk",
    "....kCk.....kCCk",
    "....kYYkk..kYYk.",
    ".....kPPYYYYPPk.",
    "......kkPPPPkk..",
    "........kkkk....",
    "................",
    "................",
  ],
  feet: [
    "................",
    "................",
    "................",
    "........kkk.....",
    ".......kCCCk....",
    ".......kCwCk....",
    "..kkk..kCCCk....",
    ".kcwck.kCCCkk...",
    ".kccckkCCCCCCk..",
    ".kkcccCCCCCCCCk.",
    "..kkccCCCCwwCCk.",
    "....kkkkkkkkkkk.",
    "....kwkwkwkwkwk.",
    ".....kkkkkkkkk..",
    "................",
    "................",
  ],
  heart: [
    "................",
    "................",
    "..kkkk....kkkk..",
    ".kPPPPk..kPPPPk.",
    "kPwwPPPkkPPPPPPk",
    "kPwPPPPPPPPPPPPk",
    "kPPPPPPPPPPPPPPk",
    "kPPPPPPPPPPPPPPk",
    ".kPPPPPPPPPPPPk.",
    "..kPPPPPPPPPPk..",
    "...kPPPPPPPPk...",
    "....kPPPPPPk....",
    ".....kPPPPk.....",
    "......kPPk......",
    ".......kk.......",
    "................",
  ],
  magnet: [
    "................",
    "....kkkkkkkk....",
    "...kPPPPPPPPk...",
    "..kPPkkkkkkPPk..",
    "..kPPk....kPPk..",
    "..kPPk....kPPk..",
    "..kPPk....kPPk..",
    "..kPPk....kPPk..",
    "..kwwk....kwwk..",
    "..kwwk....kwwk..",
    "..kkkk....kkkk..",
    "................",
    "..y.....y....y..",
    "....y.......y...",
    "......y..y......",
    "................",
  ],
  armor: [
    "................",
    "................",
    "................",
    "kk...kkkkkk...kk",
    "kck.kCCCCCCk.kck",
    "kcckCwwCCCCCkcck",
    "kccCCwCCCCCCCcck",
    "kccCCCCCCCCCCcck",
    "kccCCCCCCCCCBcck",
    "kcckCCCCCCCBkcck",
    "kck.kCCCCBBk.kck",
    "kk...kkkkkk...kk",
    "................",
    "................",
    "................",
    "................",
  ],
  cocoa: [
    "................",
    "....w..w..w.....",
    ".....w..w..w....",
    "....w..w..w.....",
    "................",
    "..kkkkkkkkkk....",
    "..kwwwwwwwwk....",
    "..kNNNNNNNNkkk..",
    "..kPPPPPPPPk.k..",
    "..kPwPPPPPPk.k..",
    "..kPwPPPPPPkkk..",
    "..kPPPPPPPPk....",
    "...kPPPPPPk.....",
    "....kkkkkk......",
    "................",
    "................",
  ],
  orbit: lollipop(),
  poprocks: [
    "................",
    ".......kk.......",
    "......kYYk......",
    ".kk...kYYk...kk.",
    ".kPk..kYYk..kPk.",
    "..kPk.kYYk.kPk..",
    "...kPkYwwYkPk...",
    ".kkkkYwwwwYkkkk.",
    ".kCCCCwwwwCCCCk.",
    ".kkkkYwwwwYkkkk.",
    "...kPkYwwYkPk...",
    "..kPk.kYYk.kPk..",
    ".kPk..kYYk..kPk.",
    ".kk...kYYk...kk.",
    "......kYYk......",
    ".......kk.......",
  ],
  // the sugar crystal at double size, in gold
  sugar: gemBase
    .map((r) => r.replaceAll("c", "y").replaceAll("C", "Y").replaceAll("B", "O"))
    .flatMap((r) => {
      const wide = [...r].map((c) => c + c).join("");
      return [wide, wide];
    }),
};

// --- font ------------------------------------------------------------------------

/** 5x7 pixel font, uppercase only; lowercase text is drawn in capitals */
export const font: Record<string, Grid> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "#..#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", "..#..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  "-": [".....", ".....", ".....", "#####", ".....", ".....", "....."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", ".#.##", "#..##"],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  x: [".....", ".....", "#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
};
