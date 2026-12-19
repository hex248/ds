// all of sweet slasher's art, drawn as character grids.
// one character is one pixel; `palette` maps characters to colours, "." is transparent.

export type Grid = string[];

/** one shared 256-colour palette for every layer; index 0 is transparent */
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
};

// --- characters ---------------------------------------------------------------

/** pip, a marshmallow with a strawberry swirl cap; two walk frames */
export const hero: Grid[] = [
  [
    "......kkkk......",
    "....kkPPppkk....",
    "...kPPppPPpPk...",
    "..kPpPPPPppPPk..",
    "..kkkkkkkkkkkk..",
    "..kwwwwwwwwwwk..",
    ".kwwwkwwwwkwwwk.",
    ".kwwwkwwwwkwwwk.",
    ".kwrrwwwwwwrrwk.",
    ".kwwwwwkkwwwwwk.",
    ".kwwwwwwwwwwwwk.",
    "..kwwwwwwwwwwk..",
    "..kqwwwwwwwwqk..",
    "...kkqqqqqqkk...",
    "....kPk..kPk....",
    "....kkk..kkk....",
  ],
  [
    "................",
    "......kkkk......",
    "....kkPPppkk....",
    "...kPPppPPpPk...",
    "..kPpPPPPppPPk..",
    "..kkkkkkkkkkkk..",
    ".kwwwwwwwwwwwwk.",
    ".kwwwkwwwwkwwwk.",
    ".kwwwkwwwwkwwwk.",
    ".kwrrwwwwwwrrwk.",
    ".kwwwwwkkwwwwwk.",
    ".kwwwwwwwwwwwwk.",
    "..kqwwwwwwwwqk..",
    "...kkqqqqqqkk...",
    "...kPk....kPk...",
    "...kkk....kkk...",
  ],
];

/** gumdrop; A and a are swapped for each flavour */
const gummyBase: Grid[] = [
  [
    "................",
    "................",
    ".......kk.......",
    ".....kkAAkk.....",
    "....kAAaaAAk....",
    "...kAAawAAAAk...",
    "...kAaAAAAwAk...",
    "..kAAAAAAAAAAk..",
    "..kAAkAAAAkAAk..",
    "..kAAkAAAAkAAk..",
    "..kAAAAkkAAAAk..",
    "..kAwAAAAAAAAk..",
    "...kAAAAAAAwk...",
    "....kkkkkkkk....",
    "................",
    "................",
  ],
  [
    "................",
    "................",
    "................",
    "......kkkk......",
    "....kkAAaAkk....",
    "...kAAawAAAAk...",
    "..kAAaAAAAAwAk..",
    "..kAAAAAAAAAAk..",
    ".kAAAkAAAAkAAAk.",
    ".kAAAkAAAAkAAAk.",
    ".kAAAAAkkAAAAAk.",
    ".kAwAAAAAAAAAAk.",
    "..kAAAAAAAAAwk..",
    "...kkkkkkkkkk...",
    "................",
    "................",
  ],
];

export const gummyFlavours: Record<string, [string, string]> = {
  cherry: ["R", "r"],
  lime: ["M", "m"],
  lemon: ["Y", "y"],
  grape: ["G", "g"],
};

export function flavour(grids: Grid[], main: string, light: string): Grid[] {
  return grids.map((g) => g.map((row) => row.replaceAll("A", main).replaceAll("a", light)));
}

export const gummy = gummyBase;

/** a wobbling jelly on a plate */
const jellyStill: Grid = [
  "................",
  "....kkkkkkkk....",
  "...kcccccccck...",
  "...kcwwcCCCCk...",
  "..kCcwCCCCCCCk..",
  "..kCCCCCCCCCCk..",
  "..kCCkCCCCkCCk..",
  "..kCCkCCCCkCCk..",
  "..kCCCCCCCCCCk..",
  ".kCCCCCkkCCCCCk.",
  ".kCCCCCCCCCCCCk.",
  ".kBCCCCCCCCCCBk.",
  ".kkBBBBBBBBBBkk.",
  "kqqkkkkkkkkkkqqk",
  ".kkqqqqqqqqqqkk.",
  "...kkkkkkkkkk...",
];

function shiftRows(grid: Grid, from: number, to: number, by: number): Grid {
  return grid.map((row, i) => {
    if (i < from || i > to) return row;
    return by > 0 ? ".".repeat(by) + row.slice(0, row.length - by) : row.slice(-by) + ".".repeat(-by);
  });
}

export const jelly: Grid[] = [jellyStill, shiftRows(shiftRows(jellyStill, 1, 4, 1), 5, 7, 0)];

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

export const gems: Grid[] = [
  gemBase,
  gemBase.map((r) => r.replaceAll("c", "y").replaceAll("C", "Y").replaceAll("B", "O")),
  gemBase.map((r) => r.replaceAll("c", "p").replaceAll("C", "P").replaceAll("B", "R")),
];

// --- procedural sprites ---------------------------------------------------------

function blank(w: number, h: number): string[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => "."));
}

const toGrid = (cells: string[][]): Grid => cells.map((r) => r.join(""));

/**
 * the rainbow swirl: a crescent facing +x around the sprite's centre, in three
 * frames (wind-up, full sweep, fade). bands run white to grape from the outside in.
 */
export function slashFrames(): Grid[] {
  const bands = ["w", "P", "O", "Y", "M", "C", "G"];
  const frames = [
    { sweep: 40, inner: 9, outer: 13, sparse: false },
    { sweep: 80, inner: 7, outer: 15, sparse: false },
    { sweep: 88, inner: 11, outer: 15, sparse: true },
  ];
  return frames.map(({ sweep, inner, outer, sparse }) => {
    const cells = blank(32, 32);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const dx = x + 0.5 - 16;
        const dy = y + 0.5 - 16;
        const r = Math.hypot(dx, dy);
        const a = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (Math.abs(a) > sweep || r < inner || r > outer) continue;
        // the tips of the crescent thin out
        const taper = 1 - Math.abs(a) / sweep;
        const reach = inner + (outer - inner) * (0.35 + 0.65 * Math.sqrt(taper));
        if (r > reach) continue;
        if (sparse && (x + y) % 3 === 0) continue;
        const t = (reach - r) / Math.max(reach - inner, 1);
        cells[y][x] = bands[Math.min(bands.length - 1, Math.floor(t * bands.length))];
      }
    }
    // outline the outside edge so it reads on the pale floor
    const out = cells.map((r) => [...r]);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        if (cells[y][x] !== ".") continue;
        const near = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([ox, oy]) => cells[y + oy]?.[x + ox] && cells[y + oy][x + ox] !== ".");
        if (near && !sparse) out[y][x] = "k";
      }
    }
    return toGrid(out);
  });
}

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
};

// --- floor ---------------------------------------------------------------------

/** small props that sit in a 16x16 floor cell */
export const props: Grid[] = [
  // peppermint
  [
    "................",
    "................",
    ".....kkkkkk.....",
    "....kwRwwRwk....",
    "...kRwwRRwwRk...",
    "...kwRwwwwRwk...",
    "...kwwRwwRwwk...",
    "...kRwwkkwwRk...",
    "...kRwwkkwwRk...",
    "...kwwRwwRwwk...",
    "...kwRwwwwRwk...",
    "...kRwwRRwwRk...",
    "....kwRwwRwk....",
    ".....kkkkkk.....",
    "....xxxxxxxx....",
    "................",
  ],
  // donut
  [
    "................",
    "................",
    "................",
    ".....kkkkkk.....",
    "...kkPPYPPPkk...",
    "..kPPCPPPMPPPk..",
    "..kPYPPkkPPCPk..",
    "..kPPPk..kPPPk..",
    "..knPPk..kPGnk..",
    "..knnPPkkPPnnk..",
    "...knnnnnnnnk...",
    "....kkkkkkkk....",
    "...xxxxxxxxxx...",
    "................",
    "................",
    "................",
  ],
  // lollipop stuck in the ground
  [
    "....kkkkk.......",
    "...kGPPPGk......",
    "..kGPYYYPGk.....",
    "..kPYCwCYPk.....",
    "..kPYwkwYPk.....",
    "..kPYCwCYPk.....",
    "..kGPYYYPGk.....",
    "...kGPPPGk......",
    "....kkwkk.......",
    "......kwk.......",
    "......kwk.......",
    "......kwk.......",
    "......kwk.......",
    ".....xkwkx......",
    "......xxx.......",
    "................",
  ],
  // wrapped sweet
  [
    "................",
    "................",
    "................",
    "................",
    ".kk..........kk.",
    "kCck.kkkkkk.kcCk",
    "kCcckYYOYYOkkcCk",
    "kCcckYOYYOYkccCk",
    "kCcckOYYOYYkkcCk",
    "kCck.kkkkkk.kcCk",
    ".kk..........kk.",
    "..xxxxxxxxxxxx..",
    "................",
    "................",
    "................",
    "................",
  ],
];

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
