// ammonarch (#54, coilet's evolution), 96x96, side on and turned a little towards us: a great
// ammonite, the same rust-banded fossil stone shell grown heavy and deeply ribbed, a crown of blunt
// spines standing out along its keel and the frilled suture lines of a fossil showing through its
// flank. the same mauve hood and heavy-lidded sea-green eye, now bulging out of the mouth, with a mass of
// long tentacles: most hang and coil on the ground, but two reach out and point away inland,
// towards where the sea used to be, still dripping with it.
const { P, RAMPS: R } = require("./palette.cjs");
const { stone, rust, flesh, iris, shell, crack, tentacle, eye, lip } = require("./coilet.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** heavier stone than coilet's, darker in its grooves, its rust bands further apart */
const paint = ({ seed = 5 } = {}) => ({ a, lit, out, x, y }) => {
  if (!out) return a < 0.02 ? stone[1] : O;
  const v = clamp(0.36 + lit * 0.74 + (P.noise(x * 0.4, y * 0.4, seed) - 0.5) * 0.12);
  const i = P.band(v, 5, x, y, 0.3);
  if (a < 0.012) return stone[Math.min(4, i + 1)];
  const band = (a / 0.22) % 1;
  if (a > 0.06 && band < 0.08) return i >= 3 ? rust[1] : rust[0];
  return stone[i];
};

/** a few frilled suture lines showing through the flank of the outer whorl, as on a fossil */
function sutures() {
  const out = [];
  for (const a0 of [0.2, 0.42, 0.64]) {
    for (let ph = 0.35; ph <= 2.7; ph += 0.025) {
      // saddles and lobes, frilled at their tips
      const frill = Math.sin(ph * 5) * 0.018 + Math.sin(ph * 15) * 0.004;
      out.push([a0 + frill, ph, (c, q) => (q.lit > 0.3 ? stone[2] : stone[0])]);
    }
  }
  return out;
}

/**
 * knobs on the ribs: on every other rib of the outer whorl a blunt spine standing out from the keel,
 * breaking the outline like a crown
 */
function knobs(b, at, ribs, cx, cy, upto = 0.95) {
  for (let k = 1; k < ribs * upto; k += 2) {
    const a = (k + 0.25) / ribs;
    const q = at(a, 0);
    const dx = q.x - cx, dy = q.y - cy, l = Math.hypot(dx, dy) || 1;
    const len = 2.4 + q.rho * 0.2;
    P.solid(b, [P.cap(q.x - (dx / l) * 1.5, q.y - (dy / l) * 1.5, q.x + (dx / l) * len, q.y + (dy / l) * len, 2.4, 0.9)], stone, { k: 0.6, ambient: 0.3 });
  }
}

/** a drop of the sea, falling from (x, y): a thin tail and a bead with a glint */
function drop(b, x, y) {
  b.pset(x, y, iris[0]);
  b.pset(x, y + 1, iris[1]);
  b.pset(x, y + 2, iris[1]);
  b.pset(x, y + 1, stone[4]);
}

function front() {
  const b = new P.Buf(S, S);
  // the far tentacles, behind the shell
  tentacle(b, [[50, 68, 3.4], [60, 73, 2.6], [70, 75, 1.8], [77, 72, 1.2], [76, 69, 0.8]], { suckers: true });
  const ribs = 15;
  const { mouth, rho, at } = shell(b, {
    cx: 58,
    cy: 46,
    r0: 18,
    turns: 3.6,
    ratio: 0.42,
    ribs,
    rib: 0.7,
    view: { spin: 0.1, yaw: 0.32, pitch: -0.1 },
    paint: paint(),
    marks: sutures(),
  });
  knobs(b, at, ribs, 58, 46);
  crack(b, 70, 30, 8, 13);
  const [mx, my] = mouth;
  // the hood, filling the mouth and bulging out of it, and the eye
  P.solid(b, [P.ell(mx - 4, my - 1, rho * 1.25, rho * 1.1, -0.3), P.ell(mx - 5, my + 5, rho * 1.05, rho * 0.75)], flesh, { k: 1.8, ambient: 0.3 });
  lip(b, mx - 2, my, rho * 1.25 + 0.6, rho * 1.1 + 0.2, Math.PI * 1.05, Math.PI * 1.6, 2.2);
  eye(b, mx - 6, my - 1, 5, { lid: 0.38 });
  // the hanging tentacles, coiling on the ground
  tentacle(b, [[mx - 1, my + 8, 3.6], [mx + 3, my + 14, 2.8], [mx + 8, my + 17, 1.9], [mx + 13, my + 15, 1.2], [mx + 12, my + 12, 0.7]], { suckers: true });
  tentacle(b, [[mx - 7, my + 9, 3.8], [mx - 9, my + 15, 3], [mx - 7, my + 19, 2], [mx - 2, my + 20, 1.2], [mx, my + 18, 0.7]], { suckers: true });
  tentacle(b, [[mx - 12, my + 7, 3.4], [mx - 18, my + 13, 2.6], [mx - 24, my + 17, 1.9], [mx - 30, my + 18, 1.2], [mx - 32, my + 15, 0.8]], { suckers: true });
  // the two long ones, reaching away inland and pointing, the sea dripping off them
  tentacle(b, [[mx - 11, my + 1, 3.4], [mx - 19, my - 2, 2.6], [mx - 27, my - 3, 1.9], [mx - 34, my - 7, 1.3], [mx - 38, my - 11, 0.8]], { suckers: true });
  tentacle(b, [[mx - 11, my + 4, 3.4], [mx - 20, my + 6, 2.6], [mx - 29, my + 6, 1.9], [mx - 36, my + 3, 1.2], [mx - 40, my - 1, 0.8]], { suckers: true });
  drop(b, Math.round(mx - 27), Math.round(my + 2));
  drop(b, Math.round(mx - 35), Math.round(my + 8));
  drop(b, Math.round(mx - 20), Math.round(my + 11));
  return P.selout(b, stone[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the other flank of the great coil, spined and sutured, the hood past its
  // lip with an eye on its side, and the long tentacles reaching away up the screen
  const ribs = 15;
  tentacle(b, [[40, 50, 3], [48, 46, 2.4], [55, 40, 1.8], [59, 33, 1.2], [60, 28, 0.8]], { suckers: true });
  tentacle(b, [[42, 54, 3], [50, 55, 2.4], [57, 52, 1.8], [62, 47, 1.1]], { suckers: true });
  tentacle(b, [[30, 54, 3], [24, 58, 2.4], [18, 60, 1.6], [15, 57, 1]], { suckers: true });
  tentacle(b, [[36, 56, 3], [36, 62, 2.4], [40, 64, 1.6]], { suckers: true });
  P.solid(b, [P.ell(38, 47, 9, 7.5)], flesh, { k: 1.6, ambient: 0.3 });
  eye(b, 45, 47, 2.8, { lid: 0.4 });
  const { at } = shell(b, {
    cx: 30,
    cy: 28,
    r0: 19,
    turns: 3.6,
    ratio: 0.42,
    ribs,
    rib: 0.7,
    view: { spin: -0.2, yaw: Math.PI + 0.45, pitch: 0.45 },
    paint: paint({ seed: 9 }),
    marks: sutures(),
  });
  knobs(b, at, ribs, 30, 28);
  crack(b, 26, 9, 9, 4);
  drop(b, 58, 38);
  return P.selout(b, stone[1], O);
}

module.exports = { ammonarch: front(), ammonarchBack: back() };
