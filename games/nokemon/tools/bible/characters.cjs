// preview sheet for the second art pass
const { P, RAMPS: R, out } = require("./palette.cjs");
const { edith } = require("./edith.cjs");
const back = require("./backsprite.cjs");
const { newt, mole } = require("./starters.cjs");
const { f0: frog } = require("./frog.cjs");

const flat = (s) => {
  const f = new P.Buf(s.w, s.h);
  for (let i = 0; i < s.px.length; i++) if (s.px[i] >>> 24) f.px[i] = P.col(R.night[1]);
  return f;
};
const strip = (sprites, w, h) => {
  const b = new P.Buf(w, h);
  b.rect(0, 0, w, h, R.marsh[1]);
  let x = 4;
  for (const s of sprites) {
    for (let y = 0; y < s.h; y++) for (let xx = 0; xx < s.w; xx++) { const p = s.get(xx, y); if (p >>> 24) b.pset(x + xx, h - s.h - 2 + y, p); }
    x += s.w + 4;
  }
  return b;
};

P.save(P.sheet([
  { buf: back.idle, label: "BACK IDLE", scale: 3 },
  { buf: back.windup, label: "WIND-UP", scale: 3 },
  { buf: back.release, label: "RELEASE", scale: 3 },
  { buf: back.follow, label: "FOLLOW", scale: 3 },
], { cols: 4, gap: 10 }), out("people.png"));
require("node:fs").writeFileSync(out("throw.gif"), P.gif([back.idle, back.windup, back.release, back.follow, back.idle].map((f) => { const g = new P.Buf(64, 64); g.rect(0, 0, 64, 64, [176, 184, 160]); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const p = f.get(x, y); if (p >>> 24) g.pset(x, y, p); } return g; }), { delay: [600, 300, 140, 260, 500], scale: 3 }));

P.save(P.sheet([
  { buf: frog, label: "FOG-FROG", scale: 3 },
  { buf: newt, label: "LANTERN NEWT", scale: 3 },
  { buf: mole, label: "MOSS MOLE", scale: 3 },
  { buf: flat(newt), label: "SIL", scale: 1 },
  { buf: flat(mole), label: "SIL", scale: 1 },
  { buf: strip([frog, newt, mole], 300, 100), label: "1X", scale: 1 },
], { cols: 3, gap: 10 }), out("starters.png"));
for (const [n, s] of [["newt", newt], ["mole", mole]]) console.log(n, P.bounds(s), P.colorCount(s).length);

// edith and the cloaks, all nine frames each: front, back and side, standing and two steps
const { cloak } = require("./cloak.cjs");
const frames = (p) => strip([...p.front, ...p.back, ...p.side], 9 * 20 + 4, 36);
P.save(P.sheet([{ buf: frames(edith), label: "EDITH", scale: 5 }, { buf: frames(cloak), label: "CLOAK", scale: 5 }], { cols: 1, gap: 10 }), out("edith-cloak.png"));

// the name-screen portrait, at 4x and 1x
const { portrait } = require("./portrait.cjs");
P.save(P.sheet([{ buf: portrait, label: "PORTRAIT", scale: 4 }, { buf: portrait, label: "1X", scale: 1 }], { cols: 2, gap: 10 }), out("portrait.png"));
