// nokémon master palette: hue-shifted ramps, dark end towards navy, light end towards warm.
// every colour is snapped to the gba's 15-bit colour (5 bits per channel).
const P = require("../../../shared/tools/vendor/codixel/pixel.js");

const snap = (c) => {
  const [r, g, b] = P.unpack(c);
  const s = (v) => Math.round((v * 31) / 255) * (255 / 31);
  return P.col([s(r), s(g), s(b)]);
};
const ramp = (n, opt) => P.hueRamp(n, opt).map(snap);
const fixed = (hexes) =>
  hexes.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  });

// order matters: index 0 is darkest
const RAMPS = {
  // world
  night: ramp(6, { hue: 245, shift: 15, sat: 0.32, satDrop: 0.3, light: [0.07, 0.42] }),
  marsh: ramp(6, { hue: 105, shift: 45, sat: 0.32, satDrop: 0.35, light: [0.1, 0.56] }),
  reed: ramp(5, { hue: 65, shift: 35, sat: 0.34, satDrop: 0.3, light: [0.14, 0.62] }),
  water: ramp(6, { hue: 195, shift: 35, sat: 0.26, satDrop: 0.3, light: [0.1, 0.62] }),
  earth: ramp(6, { hue: 28, shift: 18, sat: 0.26, satDrop: 0.3, light: [0.12, 0.6] }),
  wood: ramp(5, { hue: 20, shift: 14, sat: 0.34, satDrop: 0.3, light: [0.1, 0.5] }),
  stone: ramp(6, { hue: 225, shift: 25, sat: 0.1, satDrop: 0.2, light: [0.12, 0.7] }),
  slate: ramp(5, { hue: 250, shift: 20, sat: 0.18, satDrop: 0.2, light: [0.12, 0.5] }),
  fog: fixed(["#8a9aa4", "#b4c0c4", "#dde2dc"]),
  // the surf's foam, and nothing else: the game cycles these three to make it lap
  surf: fixed(["#9cb4b4", "#c4d4d0", "#e6eee6"]),
  // light: the only warm, bright colours in the world
  lantern: ramp(5, { hue: 38, shift: 30, sat: 0.75, satDrop: 0.25, light: [0.32, 0.86] }),
  // ui
  bone: ramp(5, { hue: 42, shift: 20, sat: 0.2, satDrop: 0.2, light: [0.3, 0.86] }),
  // reserved: only for the cloaks and the sea monster
  cloak: ramp(5, { hue: 282, shift: 18, sat: 0.4, satDrop: 0.25, light: [0.06, 0.38] }),
  abyss: ramp(5, { hue: 352, shift: 15, sat: 0.78, satDrop: 0.2, light: [0.12, 0.55] }),
  // the player
  skin: fixed(["#6e3e34", "#9a5f48", "#c98a64", "#e0aa80"]),
  hair: fixed(["#3b2420", "#5e3a26", "#87573a"]),
  shirt: fixed(["#24483a", "#3a6b45", "#5e8f52"]),
  denim: fixed(["#23304f", "#36507a", "#5277a0"]),
  shoe: fixed(["#6e2a26", "#b0483a", "#d8cfc0"]),
  leather: fixed(["#4a2e22", "#7a4e34"]),
  outline: fixed(["#1c1a2a"]),
};

const hex = (c) => {
  const [r, g, b] = P.unpack(c);
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
};

// generated files: the gallery's images in build/bible, the figure's renders in build/figure
const path = require("node:path");
const BUILD = path.join(__dirname, "../../build");
const FIGURE = path.join(BUILD, "figure");
const out = (name) => {
  const dir = path.join(BUILD, "bible");
  require("node:fs").mkdirSync(dir, { recursive: true });
  return path.join(dir, name);
};

module.exports = { P, RAMPS, snap, hex, out, FIGURE };

if (require.main === module) {
  const names = Object.keys(RAMPS);
  const W = 10, row = 14;
  const b = new P.Buf(56 + 8 * W, names.length * row + 4);
  b.rect(0, 0, b.w, b.h, [14, 13, 20]);
  names.forEach((n, i) => {
    P.text(b, 2, i * row + 6, n.toUpperCase(), [154, 148, 138], 1);
    RAMPS[n].forEach((c, j) => b.rect(56 + j * W, i * row + 3, 56 + j * W + W - 1, i * row + 3 + row - 2, c));
  });
  P.save(P.sheet([{ buf: b, label: "MASTER PALETTE", scale: 4 }]), out("palette.png"));
  for (const n of names) console.log(n.padEnd(8), RAMPS[n].map(hex).join(" "));
}
