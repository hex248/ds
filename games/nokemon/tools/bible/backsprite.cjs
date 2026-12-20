// the player's battle back sprite, 64x64: idle, wind-up, release, follow-through. traced from our
// own posed 3d figure (see trace.cjs), with the face details placed on landmarks projected from the
// posed head.
const { P, RAMPS: R, FIGURE } = require("./palette.cjs");
const { trace, O, RAMP } = require("./trace.cjs");
const fs = require("node:fs");
const DIR = `${FIGURE}/`;
const marks = JSON.parse(fs.readFileSync(DIR + "marks.json", "utf8"));
const rays = JSON.parse(fs.readFileSync(DIR + "rays.json", "utf8")).frames;

const FRAMES = { idle: 1, windup: 2, release: 3, follow: 4 };
const traced = trace(
  Object.values(FRAMES).map((f) => ({ lit: `${DIR}f${f}.png`, id: `${DIR}f${f}.id.png`, ...rays[f] })),
  { w: 64, h: 64 },
);

function details(out, f) {
  // the rendered eyeballs only mark the sockets: paint them as skin, then draw the eye by hand
  const eyeCols = RAMP.eye.map(P.col);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) if (eyeCols.includes(out.get(x, y))) out.pset(x, y, R.skin[2]);
  const m = marks[f], p = (k) => [Math.floor(m[k].x), Math.floor(m[k].y)];
  let [ex, ey] = p("eyeR");
  // keep the eye off the face's edge: a pixel of skin beyond it
  const skin = RAMP.skin.map(P.col);
  while (ex > 0 && !skin.includes(out.get(ex + 2, ey))) ex--;
  out.pset(ex, ey - 1, O); out.pset(ex, ey, O); out.pset(ex + 1, ey, O); out.pset(ex + 1, ey - 1, [255, 255, 255]);
  const [wx, wy] = p("browR");
  for (const dx of [-1, 0, 1]) out.pset(wx + dx, wy - 1, R.hair[0]);
  const [ax, ay] = p("earR");
  out.pset(ax, ay - 1, R.skin[0]); out.pset(ax + 1, ay, R.skin[0]); out.pset(ax, ay + 1, R.skin[0]);
  return out;
}

module.exports = Object.fromEntries(Object.entries(FRAMES).map(([n, f], i) => [n, details(traced[i], f)]));
