// peatlet (#24), 96x96, head-on: a small wet clod of peat, dark red-brown and fibrous, glistening where
// the light catches it, slumped into a soft lump with two little stubs for feet. tufts of cotton grass
// sprout from its crown, white heads nodding on thin stalks. deep-set eyes in the peat. things are kept
// in it, half sunk and perfectly preserved: a brass coin, a red button, a tooth.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const hexes = (list) => list.map((h) => snap(P.col([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))));
const peat = hexes(["#100a14", "#26161b", "#40251f", "#5e3b2a", "#80583a"]);
// p.solid only reaches a ramp's last colour at full light, so the top tone is doubled for it
const lump = [...peat, peat[4]];
const wet = hexes(["#9cb2b8"])[0];
const cotton = [R.fog[1], R.bone[4]];
const stem = [R.reed[1], R.reed[3]];
const coinCol = [snap(P.col(P.hsl(36, 0.42, 0.34))), snap(P.col(P.hsl(44, 0.5, 0.58)))];
const buttonCol = snap(P.col(P.hsl(355, 0.42, 0.4)));
const clamp = (v) => Math.max(0, Math.min(1, v));

/** peat's look over whatever is drawn in its ramp: horizontal fibres, crumbs, and wet glints on the lit side */
function texture(b, seed, { glints = 0.9 } = {}) {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const i = peat.indexOf(b.get(x, y));
      if (i < 0) continue;
      const f = P.noise(x * 0.12, y * 0.7, seed);
      let j = i;
      if (f > 0.8 && i > 1) j = i - 1;
      else if (f < 0.12 && i > 0 && i < 3) j = i + 1;
      if (P.hash(x, y, seed + 1) < 0.02 && i > 1) j = i - 1;
      b.pset(x, y, peat[j]);
      // glints: short bright dashes where the surface faces the light
      if (i === 4 && P.noise(x * 0.45, y * 1.6, seed + 2) > 1 - glints * 0.3 && peat.indexOf(b.get(x - 1, y - 1)) >= 3) b.pset(x, y, wet);
    }
}

/** a stalk of cotton grass from its root, bending over to a fluffy white head */
function cotton1(b, x, y, h, lean, r = 2.6) {
  let hx = x, hy = y;
  for (let k = 0; k <= h; k++) {
    const t = k / h;
    hx = x + lean * t * t;
    hy = y - k;
    b.pset(Math.round(hx), Math.round(hy), k % 3 === 0 ? stem[0] : stem[1]);
  }
  // the head: a ragged puff of small tufts, drooping, shaded underneath and to the right
  const cx = hx + lean * 0.12, cy = hy - r * 0.5;
  const seed = Math.round(x * 13 + y * 7 + h);
  const puffs = [[0, 0, r * 0.75]];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + P.hash(k, seed, 72) * 0.8;
    puffs.push([Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.55 + 0.3, r * (0.4 + P.hash(k, seed, 73) * 0.25)]);
  }
  for (let yy = Math.floor(cy - r - 2); yy <= cy + r + 2; yy++)
    for (let xx = Math.floor(cx - r - 2); xx <= cx + r + 2; xx++) {
      if (!puffs.some(([px, py, pr]) => Math.hypot(xx - cx - px, yy - cy - py) <= pr + 0.3)) continue;
      const lit = -(xx - cx) * 0.8 - (yy - cy) * 1.2;
      b.pset(xx, yy, lit > -r * 0.3 ? cotton[1] : cotton[0]);
    }
}

/** a tuft of cotton grass: a few blades of leaf at the root, then stalks fanning out to their heads */
function tuft(b, x, y, stalks, { blades = 4 } = {}) {
  for (let k = 0; k < blades; k++) {
    const dir = (k / (blades - 1) - 0.5) * 2;
    const len = 4 + ((k * 7) % 3);
    for (let t = 0; t < len; t++) b.pset(Math.round(x + dir * (t * 0.7) + dir * 2), y - Math.round(t * 0.8), t < 2 ? stem[0] : stem[1]);
  }
  for (const [dx, h, lean, r] of stalks) cotton1(b, x + dx, y, h, lean, r);
}

/** a thing kept in the peat: sunk in a little hollow, its lower right rim in the hollow's shadow */
function hollow(b, x, y, rx, ry) {
  for (let yy = y - ry - 1; yy <= y + ry + 1; yy++)
    for (let xx = x - rx - 1; xx <= x + rx + 1; xx++)
      if (Math.hypot((xx - x - 0.6) / (rx + 0.8), (yy - y - 0.6) / (ry + 0.8)) <= 1) b.pset(xx, yy, peat[0]);
}

function coin(b, x, y, r = 3) {
  hollow(b, x, y, r, r);
  for (let yy = y - r; yy <= y + r; yy++)
    for (let xx = x - r; xx <= x + r; xx++) {
      const d = Math.hypot(xx - x, yy - y);
      if (d > r + 0.3) continue;
      const lit = -(xx - x) - (yy - y);
      b.pset(xx, yy, d > r - 0.8 ? (lit > 0 ? coinCol[1] : coinCol[0]) : lit > 1.5 ? coinCol[1] : coinCol[0]);
    }
  b.pset(x - 1, y - 1, R.bone[4]);
}

function button(b, x, y, r = 2.5) {
  hollow(b, x, y, r, r);
  for (let yy = y - 3; yy <= y + 3; yy++)
    for (let xx = x - 3; xx <= x + 3; xx++) if (Math.hypot(xx - x, yy - y) <= r + 0.3) b.pset(xx, yy, buttonCol);
  b.pset(x - 1, y - 1, R.bone[4]);
  b.pset(x, y, peat[0]);
  b.pset(x + 1, y, peat[0]);
}

function tooth(b, x, y, s = 1) {
  // a molar, crown up, its roots sunk in: two lobes on top, tapering down
  const rows = s > 1 ? [[-2, 2], [-2, 2], [-2, 2], [-2, 1], [-1, 1], [-2, -1], [0, 1]] : [[-1, 1], [-2, 1], [-2, 1], [-1, 0], [-1, 0]];
  hollow(b, x, y + 2, 2, 3);
  rows.forEach(([a, z], k) => {
    for (let dx = a; dx <= z; dx++) b.pset(x + dx, y + k - 1, dx < 0 && k < 3 ? cotton[1] : cotton[0]);
  });
}

/** the eyes: little dark pits sunk in the peat, a wet point of light in each */
function eyes(b, xs, y, h = 3) {
  for (const ex of xs) {
    for (let yy = y - 1; yy <= y + h; yy++) for (let xx = ex - 2; xx <= ex + 2; xx++) b.pset(xx, yy, peat[1]);
    for (let yy = y; yy < y + h; yy++) for (let xx = ex - 1; xx <= ex + 1; xx++) b.pset(xx, yy, O);
    b.pset(ex - 1, y, cotton[1]);
    for (let xx = ex - 2; xx <= ex + 2; xx++) b.pset(xx, y + h, peat[3]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  // a soft slumped clod, heavier on one side, a crumb of peat beside it, two stubs of feet
  P.solid(b, [P.cap(41, 86, 39, 89, 3.5, 3), P.cap(57, 86, 59, 89, 3.5, 3)], peat, { k: 1 });
  P.solid(
    b,
    [P.ell(48, 78, 17, 10), P.ell(46, 70, 12, 10), P.ell(57, 75, 9, 8), P.ell(37, 80, 7, 6), P.ell(50, 64, 6, 5)],
    lump,
    { k: 2.2, ambient: 0.3 },
  );
  texture(b, 11);
  // the cotton grass on its crown
  tuft(b, 48, 61, [[-1, 7, -6, 3], [2, 5, 6, 2.8], [0, 8, 1, 3.2], [-3, 3, -7, 2.4]]);
  eyes(b, [42, 52], 69);
  coin(b, 38, 81, 3);
  button(b, 60, 76);
  tooth(b, 55, 83);
  return P.selout(b, peat[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the clod's rounded back, the cotton grass, and something else kept in it
  P.solid(b, [P.cap(22, 58, 20, 61, 4, 3.5), P.cap(42, 58, 44, 61, 4, 3.5)], peat, { k: 1 });
  P.solid(b, [P.ell(32, 47, 22, 13), P.ell(30, 38, 15, 12), P.ell(44, 44, 9, 9), P.ell(34, 30, 8, 6)], lump, { k: 2.4 });
  texture(b, 17);
  tuft(b, 32, 27, [[-1, 12, -7, 3.6], [2, 9, 7, 3.4], [0, 15, 1, 3.8], [-3, 6, -9, 3], [3, 5, 10, 2.8]], { blades: 5 });
  coin(b, 22, 44, 3);
  // a key, kept the same way
  hollow(b, 40, 49, 6, 2);
  for (let xx = 37; xx <= 45; xx++) b.pset(xx, 49, xx < 41 ? coinCol[1] : coinCol[0]);
  for (const [dx, dy] of [[0, -1], [1, -1], [-1, 0], [-1, 1], [0, 2], [1, 2], [2, 0], [2, 1]]) b.pset(35 + dx, 49 + dy - 0, dy < 1 ? coinCol[1] : coinCol[0]);
  b.pset(44, 50, coinCol[0]);
  b.pset(42, 50, coinCol[0]);
  return P.selout(b, peat[2], O);
}

module.exports = { peatlet: front(), peatletBack: back(), hexes, peat, lump, wet, cotton, stem, coinCol, buttonCol, texture, cotton1, tuft, hollow, coin, button, tooth, eyes };
