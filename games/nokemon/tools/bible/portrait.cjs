// the player's name-screen portrait, 64x80, traced from our own posed 3d figure (see trace.cjs):
// head and shoulders, front 3/4 from his left. the eyes, brows and mouth go on landmarks projected
// from the posed head.
const { P, RAMPS: R, FIGURE } = require("./palette.cjs");
const { trace, O, RAMP } = require("./trace.cjs");
const fs = require("node:fs");
const DIR = `${FIGURE}/`;
const m = JSON.parse(fs.readFileSync(DIR + "portrait.marks.json", "utf8"));
const rays = JSON.parse(fs.readFileSync(DIR + "portrait.rays.json", "utf8"));

const [out] = trace([{ lit: DIR + "portrait.png", id: DIR + "portrait.id.png", ...rays }], { w: 64, h: 80, smooth: 3, blur: { shirt: 5, skin: 2 }, lights: { skin: 0.9 } });
const p = (k) => [Math.round(m[k].x), Math.round(m[k].y)];
const W = [240, 240, 232];

// the rendered eyeballs only mark the sockets: paint them as skin, then draw the eyes by hand
const eyeCols = RAMP.eye.map(P.col);
for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) if (eyeCols.includes(out.get(x, y))) out.pset(x, y, R.skin[2]);
// each eye: the lid line, a white, a dark iris two wide and three tall with a catchlight, and a
// lower lash. the far eye (his right) is foreshortened: its white sits on the inner side only.
for (const [k, far] of [["eyeL", false], ["eyeR", true]]) {
  const [x, y] = p(k);
  for (let dx = -2; dx <= 1; dx++) out.pset(x + dx, y - 2, O);
  for (let dy = -1; dy <= 1; dy++) { out.pset(x - 1, y + dy, R.hair[0]); out.pset(x, y + dy, R.hair[0]); }
  out.pset(x - 1, y - 1, W);
  out.pset(far ? x + 1 : x - 2, y, W);
  if (!far) out.pset(x + 1, y, W);
  out.pset(x, y + 2, R.skin[1]); out.pset(x - 1, y + 2, R.skin[1]);
}
// brows
for (const [k, xs] of [["browL", [-2, -1, 0, 1]], ["browR", [-1, 0, 1]]]) {
  const [x, y] = p(k);
  for (const dx of xs) out.pset(x + dx, y - 1, R.hair[0]);
}
// mouth and the nose's shadow
const [mx, my] = p("mouth");
for (const dx of [-2, -1, 0]) out.pset(mx + dx, my, R.skin[0]);
const [nx, ny] = p("nose");
out.pset(nx, ny + 1, R.skin[0]);
out.pset(nx - 1, ny + 1, R.skin[0]);

module.exports = { portrait: out };
