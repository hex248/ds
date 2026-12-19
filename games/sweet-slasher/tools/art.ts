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

export function shiftRows(grid: Grid, from: number, to: number, by: number): Grid {
  return grid.map((row, i) => {
    if (i < from || i > to) return row;
    return by > 0 ? ".".repeat(by) + row.slice(0, row.length - by) : row.slice(-by) + ".".repeat(-by);
  });
}

export const jelly: Grid[] = [jellyStill, shiftRows(shiftRows(jellyStill, 1, 4, 1), 5, 7, 0)];

/** the second walk frame of a 16x16 grid: the whole thing one pixel lower */
export const bob = (grid: Grid): Grid => [".".repeat(grid[0].length), ...grid.slice(0, -1)];

/** a chocolate truffle with a pink drizzle; it winds up and charges */
const bonbonStill: Grid = [
  "................",
  "................",
  ".....kkkkkk.....",
  "...kkpPpPPpkk...",
  "..kPPpNNNNPPPk..",
  "..kNNNNNNNNNNk..",
  ".kNnkkNNNNkkNNk.",
  ".kNnNwkNNkwNNNk.",
  ".kNNNwkNNkwNNNk.",
  ".kNNNNNNNNNNNNk.",
  ".kNNNNNkkkNNNNk.",
  ".kNnNNNNNNNNNNk.",
  "..kNNNNNNNNNNk..",
  "..kkNNNNNNNNkk..",
  "....kkkkkkkk....",
  "................",
];
export const bonbon: Grid[] = [bonbonStill, bob(bonbonStill)];

/** candy corn; keeps its distance and spits pellets */
const cornStill: Grid = [
  "................",
  ".......kk.......",
  "......kwwk......",
  "......kwwk......",
  ".....kwwwwk.....",
  ".....kOOOOk.....",
  "....kOOOOOOk....",
  "....kOkOOkOk....",
  "...kOOkOOkOOk...",
  "...kOOOOOOOOk...",
  "..kOOOOkkOOOOk..",
  "..kYYYYYYYYYYk..",
  ".kYYYYYYYYYYYYk.",
  ".kYyYYYYYYYYYYk.",
  "..kkkkkkkkkkkk..",
  "................",
];
export const corn: Grid[] = [cornStill, bob(cornStill)];

/** a speckled gumball; splits into gummies when popped */
const gumballStill: Grid = [
  "................",
  ".....kkkkkk.....",
  "...kkGGGGGGkk...",
  "..kGGwwGGGGGGk..",
  "..kGwwGGGGGGGk..",
  ".kGGwGGGGGGGGGk.",
  ".kGGGkGGGGkGGGk.",
  ".kGGGkGGGGkGGGk.",
  ".kGGGGGGGGGGGGk.",
  ".kGgGGGkkGGGGGk.",
  ".kGGgGGGGGGGgGk.",
  "..kGGGGGGGGGGk..",
  "..kGGgGGGGGGGk..",
  "...kkGGGGGGkk...",
  ".....kkkkkk.....",
  "................",
];
export const gumball: Grid[] = [gumballStill, bob(gumballStill)];

/** a fizzing soda bomb with a sparkler fuse; arms when it gets close, then goes off */
const fizzStill: Grid = [
  "..........Y.....",
  ".........YwY....",
  "..........kY....",
  ".........k......",
  "......kkkk......",
  "....kkCCCCkk....",
  "...kCcwCCCCCk...",
  "..kCcwCCCCCCCk..",
  "..kCCCkCCkCCCk..",
  "..kCCCkCCkCCCk..",
  "..kCCCCCCCCCCk..",
  "..kCwCCkkCCCCk..",
  "...kCCCCCCCCk...",
  "....kkBBBBkk....",
  "......kkkk......",
  "................",
];
export const fizz: Grid[] = [fizzStill, fizzStill.map((r, y) => (y < 3 ? r.replaceAll("Y", "O").replaceAll("w", "Y") : r))];

/** a lavender macaron that hops in arcs */
const macaronStill: Grid = [
  "................",
  "................",
  "................",
  ".....kkkkkk.....",
  "...kkggggggkk...",
  "..kgwwgggggggk..",
  "..kggkggggkggk..",
  "..kggkggggkggk..",
  "..kkkkkkkkkkkk..",
  "..kwwwwwwwwwwk..",
  "..kkkkkkkkkkkk..",
  "..kggggggggggk..",
  "..kgGGGGGGGGgk..",
  "...kkGGGGGGkk...",
  ".....kkkkkk.....",
  "................",
];
export const macaron: Grid[] = [macaronStill, bob(macaronStill)];

/** a sleepy cotton candy cloud that drifts and leaves sticky floss behind */
const flossStill: Grid = [
  "................",
  "................",
  "....kkk..kkk....",
  "...kpppkkcccck..",
  "..kppwpppccwcck.",
  ".kpppppppcccccck",
  ".kppkkpppcckkcck",
  ".kpppppppcccccck",
  "..kppppkkkcccck.",
  "...kkppppcccckk.",
  ".....kkkkkkkk...",
  "........kok.....",
  "........kok.....",
  ".........k......",
  "................",
  "................",
];
export const floss: Grid[] = [flossStill, shiftRows(flossStill, 2, 10, 1)];

/**
 * a layered jawbreaker: three shells crack off one by one (teal, pink, yellow),
 * down to a white core
 */
function jawbreakerLayer(outer: string, inner: string): Grid {
  return [
    "................",
    ".....kkkkkk.....",
    "...kkAAAAAAkk...",
    "..kAAwwAAAAAAk..",
    "..kAwBBBBBBAAk..",
    ".kAABBBBBBBBAAk.",
    ".kAABkBBBBkBAAk.",
    ".kAABkBBBBkBAAk.",
    ".kAABBBBBBBBAAk.",
    ".kAABBBkkBBBAAk.",
    ".kAAABBBBBBAAAk.",
    "..kAAABBBBAAAk..",
    "..kAAAAAAAAAAk..",
    "...kkAAAAAAkk...",
    ".....kkkkkk.....",
    "................",
  ].map((row) => row.replaceAll("A", outer).replaceAll("B", inner));
}
export const jawbreaker: Grid[] = [
  jawbreakerLayer("C", "c"),
  jawbreakerLayer("P", "p"),
  jawbreakerLayer("Y", "y"),
  jawbreakerLayer("w", "q"),
];

/** a licorice rope: the head leads, the segments follow */
export const licoriceHead: Grid[] = [
  [
    "................",
    "................",
    ".....kkkkkk.....",
    "....kNNNNNNk....",
    "...kNkkkkkkNk...",
    "..kkkkkkkkkkkk..",
    "..kkwwkkkkwwkk..",
    "..kkwkkkkkkwkk..",
    "..kkkkkkkkkkkk..",
    "..kkkkRRRRkkkk..",
    "...kkkRrRRkkk...",
    "....kkkRRkkk....",
    ".....kkkkkk.....",
    "................",
    "................",
    "................",
  ],
  [
    "................",
    "................",
    "................",
    ".....kkkkkk.....",
    "....kNNNNNNk....",
    "...kNkkkkkkNk...",
    "..kkkkkkkkkkkk..",
    "..kkwwkkkkwwkk..",
    "..kkwkkkkkkwkk..",
    "..kkkkkkkkkkkk..",
    "..kkkkkRRkkkkk..",
    "...kkkkRRkkkk...",
    "....kkkkkkkk....",
    ".....kkkkkk.....",
    "................",
    "................",
  ],
];
export const licoriceBody: Grid = [
  "................",
  "................",
  "................",
  "................",
  ".....kkkkkk.....",
  "....kNnNNNNk....",
  "...kNnkkkkkNk...",
  "...kkkkkkkkkk...",
  "...kkkkkkkkkk...",
  "...kkkkkkkkkk...",
  "....kkkkkkkk....",
  ".....kkkkkk.....",
  "................",
  "................",
  "................",
  "................",
];

/** a wad of bubble gum, cheeks puffed, blowing bubbles at pip */
const blowerStill: Grid = [
  "................",
  "................",
  ".....kkkkkk.....",
  "...kkppppppkk...",
  "..kppwpppppppk..",
  "..kpwppppppppk..",
  ".kppkkppppkkppk.",
  ".kpppppppppppppk",
  ".kPPpppppppppPPk",
  ".kPPppppkkkppPPk",
  ".kpppppkqqqkpppk",
  "..kpppppkkkppk..",
  "..kkppppppppkk..",
  "....kkkkkkkk....",
  "................",
  "................",
];
export const blower: Grid[] = [blowerStill, bob(blowerStill)];

/** the gum bubble, drifting after pip */
export const bubble: Grid = [
  "................",
  ".....kkkkkk.....",
  "...kkqqqqqqkk...",
  "..kqwwqqqqqqqk..",
  "..kqwqqqqqqqqk..",
  ".kqwqqqqqqqqqqk.",
  ".kqqqqqqqqqqqqk.",
  ".kqqqqqqqqqqqqk.",
  ".kqqqqqqqqqqqqk.",
  ".kqqqqqqqqqqppk.",
  ".kqqqqqqqqqqppk.",
  "..kqqqqqqqqppk..",
  "..kqqqqqqqpppk..",
  "...kkqqqqqqkk...",
  ".....kkkkkk.....",
  "................",
];

/** a stampede sprinkle, charging in a straight line */
export const sprinkle: Grid[] = [
  [
    "................",
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...kOOOOOOOOk...",
    "..kOwwOOOOOOOk..",
    "..kOOkOOOOkOOk..",
    "..kOOkOOOOkOOk..",
    "..kOOOOOOOOOOk..",
    "...kOOOOOOOOk...",
    "....kkkkkkkk....",
    "................",
    "................",
    "................",
    "................",
  ],
  [
    "................",
    "................",
    "................",
    "................",
    "................",
    "....kkkkkkkk....",
    "...kOOOOOOOOk...",
    "..kOwwOOOOOOOk..",
    "..kOOkOOOOkOOk..",
    "..kOOkOOOOkOOk..",
    "..kOOOOOOOOOOk..",
    "...kOOOOOOOOk...",
    "....kkkkkkkk....",
    "................",
    "................",
    "................",
  ],
];

/** a sticky patch of floss on the floor */
export const stickyPatch: Grid = [
  "................",
  "................",
  "....qq...pp.....",
  "...qppq.pccp....",
  "..qpccppcccpq...",
  "..pcqccpcqcppq..",
  ".qpccqcccccqcp..",
  ".pcqcccqccqccpq.",
  ".qpcccqccqcccp..",
  "..pcqcccqcccqp..",
  "..qppcccccqpp...",
  "...qqppcqppq....",
  ".....qq.pq......",
  "................",
  "................",
  "................",
];

/** the stampede warning: an arrow pointing in from the screen's edge (this one points right) */
export const warningArrow: Grid = [
  "................",
  "......kk........",
  "......kRk.......",
  "......kRRk......",
  "kkkkkkkRrRk.....",
  "kRRRRRRRrrRk....",
  "kRrrrrrrrrrRk...",
  "kRrrrrrrrrrrRk..",
  "kRrrrrrrrrrRk...",
  "kRRRRRRRrrRk....",
  "kkkkkkkRrRk.....",
  "......kRRk......",
  "......kRk.......",
  "......kk........",
  "................",
  "................",
];

/** the candy corn's pellet, 8x8 */
export const shot: Grid = [
  "..kkkk..",
  ".kOOOOk.",
  "kOwYOOOk",
  "kOYOOOOk",
  "kOOOOOOk",
  "kOOOOORk",
  ".kOORRk.",
  "..kkkk..",
];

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

export function blank(w: number, h: number): string[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => "."));
}

export const toGrid = (cells: string[][]): Grid => cells.map((r) => r.join(""));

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

/** the elite: a strawberry shortcake, 32x32, two frames (the top wobbles) */
export function cakeFrames(): Grid[] {
  return [0, 1].map((f) => {
    const cells = blank(32, 32);
    const rect = (x0: number, y0: number, x1: number, y1: number, c: string) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells[y][x] = c;
    };
    // plate
    rect(2, 28, 29, 29, "q");
    rect(4, 30, 27, 30, "x");
    // sponge with a cream and jam filling
    rect(4, 15, 27, 27, "y");
    rect(4, 20, 27, 21, "w");
    rect(4, 22, 27, 22, "P");
    rect(4, 27, 27, 27, "o");
    // frosting, with drips down the front
    const shift = f;
    rect(3 + shift, 11, 28 + shift, 15, "w");
    for (const [x, length] of [
      [6, 3],
      [11, 2],
      [17, 4],
      [23, 2],
    ])
      rect(x + shift, 16, x + 1 + shift, 15 + length, "w");
    rect(5 + shift, 12, 8 + shift, 12, "q");
    // the strawberry on top
    for (let y = 3; y <= 11; y++)
      for (let x = 11; x <= 20; x++) {
        const dx = x + 0.5 - 16;
        const dy = y + 0.5 - 7.5;
        if ((dx * dx) / 25 + (dy * dy) / 18 <= 1) cells[y][x + shift] = (x + y) % 4 === 0 ? "y" : "R";
      }
    cells[5][13 + shift] = "r";
    cells[6][13 + shift] = "r";
    rect(14 + shift, 1, 17 + shift, 3, "M");
    cells[2][13 + shift] = "M";
    cells[2][18 + shift] = "M";
    // a cross little face on the sponge
    rect(10, 17, 11, 18, "k");
    rect(20, 17, 21, 18, "k");
    rect(9, 16, 11, 16, "k");
    rect(20, 16, 22, 16, "k");
    rect(14, 24, 17, 24, "k");
    rect(13, 25, 13, 25, "k");
    rect(18, 25, 18, 25, "k");
    rect(7, 23, 8, 24, "r");
    rect(23, 23, 24, 24, "r");
    return outlined(cells);
  });
}

/** the boss: a towering gumdrop in a crown, 32x32, two frames (it squashes as it walks) */
export function gumdropKingFrames(): Grid[] {
  return [0, 1].map((f) => {
    const cells = blank(32, 32);
    const squash = f;
    // the gumdrop: a dome on a flat base, grape with a sugar sparkle
    for (let y = 9 + squash; y <= 29; y++)
      for (let x = 2; x <= 29; x++) {
        const dx = (x + 0.5 - 16) / (13 + squash);
        const dy = (y + 0.5 - 29) / (20 - squash);
        if (dx * dx + dy * dy > 1) continue;
        cells[y][x] = (x * 7 + y * 3) % 23 === 0 ? "g" : y > 25 ? "B" : "G";
      }
    for (let y = 12 + squash; y <= 16 + squash; y++) for (let x = 8; x <= 9; x++) cells[y][x] = "g";
    cells[11 + squash][10] = "w";
    // the crown, points and jewels
    const crownY = 3 + squash;
    for (let y = crownY + 3; y <= crownY + 6; y++) for (let x = 10; x <= 21; x++) cells[y][x] = "Y";
    for (const px of [10, 15, 16, 21])
      for (let y = crownY; y < crownY + 3; y++) cells[y][px] = "Y";
    cells[crownY + 1][13] = cells[crownY + 1][18] = "Y";
    cells[crownY + 4][12] = cells[crownY + 4][19] = "R";
    cells[crownY + 4][15] = cells[crownY + 4][16] = "C";
    for (let x = 10; x <= 21; x++) cells[crownY + 6][x] = "O";
    // a stern face
    const eyeY = 17 + squash;
    for (const ex of [11, 19]) {
      cells[eyeY][ex] = cells[eyeY][ex + 1] = cells[eyeY + 1][ex] = cells[eyeY + 1][ex + 1] = "k";
      cells[eyeY][ex + (ex < 16 ? 1 : 0)] = "w";
    }
    for (let x = 10; x <= 13; x++) cells[eyeY - 2 + (x - 10 > 1 ? 1 : 0)][x] = "k";
    for (let x = 18; x <= 21; x++) cells[eyeY - 2 + (21 - x > 1 ? 1 : 0)][x] = "k";
    for (let x = 14; x <= 17; x++) cells[eyeY + 5][x] = "k";
    cells[eyeY + 4][13] = cells[eyeY + 4][18] = "k";
    return outlined(cells);
  });
}

/** pickups that turn up on the floor, 16x16 */
export const pickups: Record<string, Grid> = {
  soda: [
    "......kkkk......",
    "......kwwk......",
    "......kCCk......",
    ".....kkCCkk.....",
    "....kCcCCCCk....",
    "....kCcCCCCk....",
    "....kwwwwwwk....",
    "....kPPPPPPk....",
    "....kPwPPwPk....",
    "....kPPwwPPk....",
    "....kwwwwwwk....",
    "....kCcCCCCk....",
    "....kCcCCCCk....",
    "....kCCCCCCk....",
    ".....kkkkkk.....",
    "................",
  ],
  fireball: [
    "................",
    "......kk..k.....",
    ".....kOk.kOk....",
    "....kOYOkOYk....",
    "....kOYYOYOk....",
    "...kkRRRRRRkk...",
    "..kRRrrRRRRRRk..",
    "..kRrwRRRRRRRk..",
    "..kRrRRRRRRRRk..",
    "..kRRRRRRRRRRk..",
    "..kRRRRRRRRRRk..",
    "..kRRRRRRRRRNk..",
    "...kRRRRRRRNk...",
    "....kkNNNNkk....",
    "......kkkk......",
    "................",
  ],
  freeze: [
    "................",
    ".....kkkkkk.....",
    "....kcwccccck...",
    "....kcwCcCCCk...",
    "....kccCCCCCk...",
    "....kcCCCCCBk...",
    "....kcCCbCCBk...",
    "....kcCCCCCBk...",
    "....kcCCCCCBk...",
    "....kcCCCCBBk...",
    "....kkCCCBBkk...",
    ".....kkkkkkk....",
    "........knk.....",
    "........knk.....",
    "........knk.....",
    "........kkk.....",
  ],
  firework: [
    "........k.......",
    ".......kYk......",
    "......kYwYk.....",
    "......kPPPk.....",
    ".....kPwPPPk....",
    ".....kPwPPPk....",
    ".....kwwwwwk....",
    ".....kPPPPPk....",
    ".....kPPPPPk....",
    ".....kwwwwwk....",
    "....kkPPPPPkk...",
    "...kGkkkkkkkGk..",
    "...kk..kNk..kk..",
    "......kOYk......",
    ".......Yk.......",
    "......Y.........",
  ],
  star: [
    "................",
    ".......kk.......",
    "......kYYk......",
    "......kYYk......",
    ".....kYwYYk.....",
    "kkkkkkYwYYkkkkkk",
    "kYYYYYYYYYYYYYOk",
    ".kYYYkYYYYkYYOk.",
    "..kYYkYYYYkYOk..",
    "...kYYYYYYYYk...",
    "...kYYYYYYYOk...",
    "..kYYYYkkYYYOk..",
    "..kYYYkk.kkYOk..",
    ".kYYkk.....kkOk.",
    ".kkk.........kk.",
    "................",
  ],
};

/** a swirly lollipop on a stick, 16x16; it circles pip */
export function lollipop(): Grid {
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
