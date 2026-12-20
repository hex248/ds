// lamplighter's characters and props, drawn as grids of palette characters (tools/palette.ts KEY)
// and finished with a two-colour outline from each sprite's own colours (codixel's selout), lit from
// the top left. no rim light.

import { type Buf, type Colour, col, grid, KEY, P } from "./palette.ts";

export type Sprite = { name: string; frames: Buf[] };

const outline = (b: Buf, lit: Colour, shade: Colour = "ink") => P.selout(b, col(lit), col(shade));

// --- the lamplighter: an old man in a straw kasa and an indigo robe -------------------------------
//
// 12 wide before the outline. his pole and its flame are drawn by the game, so they can sway.

const HAT = [".....oo.....", "...oooooo...", ".oooooooooo.", "bbbbbbbbbbbb"];

const FRONT_BODY = [
  "...ssssss...",
  "...skssks...",
  "...spppps...",
  "..mmppppmm..",
  ".mmmmppmmmm.",
  ".smmmrrmmms.",
  "..mmmmmmmm..",
  "..mmmnnmmm..",
];
const BACK_BODY = [
  "...pppppp...",
  "...pppppp...",
  "...mmmmmm...",
  "..mmmmmmmm..",
  ".mmmmmmmmmm.",
  ".smmmrrmmms.",
  "..mmmmmmmm..",
  "..mmmnnmmm..",
];
const SIDE_BODY = [
  "....pssss...",
  "....psksss..",
  "....ppppp...",
  "...mmpppp...",
  "..mmmmmmms..",
  "..mmmmrmm...",
  "..mmmmmmm...",
  "..mmmmnnm...",
];

/** two steps of the walk and a stand, as the robe's hem and feet */
const FRONT_FEET = [
  ["..mmmnnmmm..", "..nnn..nnn..", "..bb....bb.."],
  ["..mmmnnmmm..", "..nnn..nn...", "..bb....bb.."],
  ["..mmmnnmmm..", "...nn..nnn..", "..bb....bb.."],
];
const SIDE_FEET = [
  ["..mmmmnnm...", "...nn.nn....", "...bb.bb...."],
  ["..mmmmnnm...", "..nn...nn...", "..bb....bb.."],
  ["..mmmmnnm...", "...nnnn.....", "....bbb....."],
];

function lamplighter(body: string[], feet: string[], scared = false) {
  const rows = [...HAT, ...body, ...feet];
  if (scared) {
    // wide eyes and a bead of sweat
    rows[5] = rows[5].replace("skssks", "kpsskp");
    rows[4] = `${rows[4].slice(0, 10)}t.`;
  }
  return outline(grid(rows, KEY), "mist");
}

export function hero(): Sprite[] {
  const walk = (body: string[], feet: string[][]) => [1, 0, 2, 0].map((i) => lamplighter(body, feet[i]));
  return [
    { name: "hero_down", frames: walk(FRONT_BODY, FRONT_FEET) },
    { name: "hero_up", frames: walk(BACK_BODY, FRONT_FEET) },
    { name: "hero_side", frames: walk(SIDE_BODY, SIDE_FEET) },
    { name: "hero_scared", frames: [lamplighter(FRONT_BODY, FRONT_FEET[0], true)] },
  ];
}

// --- hitodama: a soul-flame with a tail and a quiet face ---------------------------------------

const WISP_HEAD = [
  "..tttttt..",
  ".ttppppptt",
  "tppppppppt",
  "tppkppkppt",
  "tppppppppt",
  "ttppppppt.",
  ".tttttttt.",
];
const WISP_TAILS = [
  ["......t...", ".....tt...", "....tt....", "...ttt....", "..tttt...."],
  [".......t..", "......tt..", ".....tt...", "....ttt...", "..tttt...."],
  ["......t...", "......tt..", ".....ttt..", "....ttt...", "..tttt...."],
  ["....t.....", ".....tt...", ".....tt...", "....ttt...", "..tttt...."],
];

export function wisps(): Sprite[] {
  return [{ name: "wisp", frames: WISP_TAILS.map((tail) => outline(grid([...tail, ...WISP_HEAD], KEY), "teal", "night")) }];
}

// --- a paper lantern hung on the bamboo ---------------------------------------------------------

const LANTERN_UNLIT = [
  "...kkkk...",
  "..kbbbbk..",
  ".rrrrrrrr.",
  "rbrrrrrrbr",
  "kkkkkkkkkk",
  "rbrrrrrrbr",
  "rbrrrrrrbr",
  "kkkkkkkkkk",
  "rbrrrrrrbr",
  ".rrrrrrrr.",
  "..kbbbbk..",
  "...kkkk...",
];
/** lit, at three heats: the flame inside shows through the paper */
const LANTERN_LIT = [
  [
    "...kkkk...",
    "..kbbbbk..",
    ".rrggggrr.",
    "rrgyyyygrr",
    "bbbbbbbbbb",
    "rgyyppyygr",
    "rgyyppyygr",
    "bbbbbbbbbb",
    "rrgyyyygrr",
    ".rrggggrr.",
    "..kbbbbk..",
    "...kkkk...",
  ],
  [
    "...kkkk...",
    "..kbbbbk..",
    ".rrrggrrr.",
    "rrggyyggrr",
    "bbbbbbbbbb",
    "rggyyyyggr",
    "rggyyyyggr",
    "bbbbbbbbbb",
    "rrggyyggrr",
    ".rrrggrrr.",
    "..kbbbbk..",
    "...kkkk...",
  ],
  [
    "...kkkk...",
    "..kbbbbk..",
    ".rrrrrrrr.",
    "rrrggggrrr",
    "bbbbbbbbbb",
    "rrggyyggrr",
    "rrggyyggrr",
    "bbbbbbbbbb",
    "rrrggggrrr",
    ".rrrrrrrr.",
    "..kbbbbk..",
    "...kkkk...",
  ],
];

export function lanterns(): Sprite[] {
  return [
    { name: "lantern_unlit", frames: [outline(grid(LANTERN_UNLIT, KEY), "bark")] },
    { name: "lantern_lit", frames: LANTERN_LIT.map((rows) => outline(grid(rows, KEY), "glow", "bark")) },
  ];
}

// --- the hokora: a little wayside shrine ---------------------------------------------------------

/** the shrine with the light behind its paper doors: resting, and flaring as it takes souls */
const SHRINE = [
  [
    ".......kk.......",
    ".....kbbbbk.....",
    "...kbbbbbbbbk...",
    ".kbbbbbbbbbbbbk.",
    "kkkkkkkkkkkkkkkk",
    "..p.p......p.p..",
    "..rr.pppppp.rr..",
    "..rr.pkggkp.rr..",
    "..rr.pgyygp.rr..",
    "..rr.pkggkp.rr..",
    "..rr.pppppp.rr..",
    ".oooooooooooooo.",
    "oooooooooooooooo",
    "bbbbbbbbbbbbbbbb",
  ],
  [
    ".......kk.......",
    ".....kbbbbk.....",
    "...kbbbbbbbbk...",
    ".kbbbbbbbbbbbbk.",
    "kkkkkkkkkkkkkkkk",
    "..p.p......p.p..",
    "..rr.pppppp.rr..",
    "..rr.pgyygp.rr..",
    "..rr.pyppyp.rr..",
    "..rr.pgyygp.rr..",
    "..rr.pppppp.rr..",
    ".oooooooooooooo.",
    "oooooooooooooooo",
    "bbbbbbbbbbbbbbbb",
  ],
];

export function shrine(): Sprite[] {
  return [{ name: "shrine", frames: SHRINE.map((rows) => outline(grid(rows, KEY), "bark")) }];
}

// --- the flame at the tip of his pole, and embers ---------------------------------------------

export function flames(): Sprite[] {
  const tip = [
    ["..y..", ".yyy.", "ypppy", ".yyy."],
    [".y...", ".yy..", "yppy.", ".yyy."],
    ["...y.", "..yy.", ".yppy", ".yyy."],
  ].map((rows) => outline(grid(rows, KEY), "glow", "red"));
  const ember = [
    ["..t...", "..tt..", ".tttt.", "ttpptt", "tppppt", ".tppt.", "..tt.."],
    ["...t..", "..tt..", ".tttt.", "ttpptt", "tppppt", ".tppt.", "..tt.."],
  ].map((rows) => outline(grid(rows, KEY), "teal", "night"));
  return [
    { name: "pole_flame", frames: tip },
    { name: "ember", frames: ember },
  ];
}

// --- the title: the font at three times, paper on glow, inked ---------------------------------------

export function logo(text: string, font: Record<string, string[]>, scale = 3): Buf {
  const w = text.length * 6 * scale, h = 7 * scale;
  const b = new P.Buf(w, h);
  [...text].forEach((ch, i) =>
    font[ch].forEach((row, y) =>
      [...row].forEach((on, x) => {
        if (on !== "#") return;
        for (let j = 0; j < scale; j++)
          for (let k = 0; k < scale; k++) b.pset(i * 6 * scale + x * scale + k, y * scale + j, col(y * scale + j >= h - scale ? "glow" : y < 2 ? "flame" : "paper"));
      }),
    ),
  );
  return P.outline(P.outline(b, col("red")), col("ink"));
}
