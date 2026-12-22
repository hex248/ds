// magpip (#10), 96x96, three-quarters on: a round ball of a magpie chick, all down, a big head on a
// fluffy body, a stub of a tail. black with a blue-green sheen, a white belly and white shoulder
// patches. its near wing is held up with its flight feathers spread like fingers, counting, its beak
// open on a number, its eyes fixed on you: it has just stopped counting.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const hexes = (list) =>
  list.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  });
// the line's colours: a blue-black lit from the top left, the blue-green sheen that streaks its lit
// curves, and a cool white with a grey-blue shadow
const K = hexes(["#202238", "#2a3050", "#3a4468", "#56648c"]);
const SH = hexes(["#2c6474", "#4c9890"]);
const W = hexes(["#7884a0", "#b4c0c8", "#e0e6e0"]);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** fill whatever the test says with whatever the shade says */
function fill(b, x0, y0, x1, y1, inside, shade) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y)) b.pset(x, y, shade(x, y));
}

/** down: a ragged fringe of the colour next door on the edges of what's drawn in the box */
function fuzz(b, x0, y0, x1, y1, seed = 0) {
  const add = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (b.get(x, y) >>> 24) continue;
      const n = [b.get(x + 1, y), b.get(x - 1, y), b.get(x, y + 1)].find((c) => c >>> 24);
      if (n && P.hash(x, y, 71 + seed) < 0.4) add.push([x, y, n]);
    }
  for (const [x, y, c] of add) b.pset(x, y, c);
}

/** down texture: small soft tufts, a lit tip over a shadowed underside, scattered over the black */
function down(b, x0, y0, x1, y1, seed = 0, density = 0.1) {
  const up = new Map([[K[0], K[1]], [K[1], K[2]], [K[2], K[3]], [K[3], SH[1]]]);
  const dn = new Map([[K[1], K[0]], [K[2], K[1]], [K[3], K[2]], [SH[0], K[1]], [SH[1], K[2]]]);
  const marks = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) if (P.hash(x, y, 91 + seed) < density && up.has(b.get(x, y)) && dn.has(b.get(x, y + 1))) marks.push([x, y]);
  for (const [x, y] of marks) {
    b.pset(x, y + 1, dn.get(b.get(x, y + 1)));
    b.pset(x, y, up.get(b.get(x, y)));
  }
}

/**
 * a tapering feather or limb along a polyline of [x, y, radius], lit from the top left across its
 * width, a core shadow on its far side and, with sheen, a blue-green streak down its lit side
 */
function tube(b, pts, { ramp = K, sheen = true, from = 0.15, to = 0.85 } = {}) {
  for (let t = 0; t <= 1; t += 0.004) {
    const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
    const u = t * (pts.length - 1) - i;
    const [ax, ay, ar] = pts[i], [bx, by, br] = pts[i + 1];
    const x = ax + (bx - ax) * u, y = ay + (by - ay) * u, r = ar + (br - ar) * u;
    const l = Math.hypot(bx - ax, by - ay) || 1;
    let nx = -(by - ay) / l, ny = (bx - ax) / l;
    if (nx + ny > 0) (nx = -nx), (ny = -ny);
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if (Math.hypot(xx - x, yy - y) > r) continue;
        const lat = ((xx - x) * nx + (yy - y) * ny) / Math.max(r, 0.8);
        let c = ramp[P.band(clamp(0.48 + lat * 0.5), ramp.length, xx, yy, 0.3)];
        if (sheen && r >= 1 && t > from && t < to && lat > 0.2 && lat < 0.62) c = lat > 0.32 && lat < 0.5 && t > from + 0.12 && t < to - 0.12 ? SH[1] : SH[0];
        b.pset(xx, yy, c);
      }
  }
}

/**
 * a body of blended shapes, lit from the top left: four tones of black with a soft core shadow,
 * the sheen on its brightest curve, and white where `white` says, shaded the same way
 */
function form(b, prims, { k = 1.6, white = () => false, sheen = 0.9, shade } = {}) {
  const n = 12;
  const marks = Array.from({ length: n }, (_, i) => [i + 1, 0, 0]);
  const t = new P.Buf(b.w, b.h);
  P.solid(t, prims, marks, { k, shade });
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const p = t.get(x, y);
      if (!(p >>> 24)) continue;
      const v = (P.unpack(p)[0] - 1) / (n - 1);
      if (white(x, y)) b.pset(x, y, W[v < 0.3 ? 0 : v < 0.58 ? 1 : 2]);
      // the sheen rings the highlight, so it streaks along the lit curve
      else if (sheen && v >= sheen - 0.14 && v < sheen) b.pset(x, y, v >= sheen - 0.07 ? SH[1] : SH[0]);
      else b.pset(x, y, K[v < 0.36 ? 0 : v < 0.6 ? 1 : v < 0.72 ? 2 : 3]);
    }
}

/** a white patch, lit from the top left with a grey-blue shadow, clipped to what's already drawn */
function patch(b, cx, cy, rx, ry, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  fill(
    b,
    Math.floor(cx - rx - ry),
    Math.floor(cy - rx - ry),
    Math.ceil(cx + rx + ry),
    Math.ceil(cy + rx + ry),
    (x, y) => {
      const u = ((x - cx) * c + (y - cy) * s) / rx, v = (-(x - cx) * s + (y - cy) * c) / ry;
      return u * u + v * v <= 1 && b.get(x, y) >>> 24;
    },
    (x, y) => W[P.band(clamp(0.72 - (x - cx) / (rx * 2) - (y - cy) / (ry * 2)), 3, x, y, 0.3)],
  );
}

/** a round glossy eye with a glint */
function eye(b, ex, ey, r) {
  fill(b, ex - r - 1, ey - r - 1, ex + r + 1, ey + r + 1, (x, y) => Math.hypot(x - ex, y - ey) <= r, () => O);
  b.pset(ex - 1, ey - 1, W[2]);
  if (r > 2.5) {
    b.pset(ex - 2, ey - 1, W[2]);
    b.pset(ex - 1, ey - 2, W[2]);
    b.pset(ex + 1, ey + 1, K[2]);
  }
}

/** the counting wing: up from the shoulder, its flight feathers spread like fingers */
function countingWing(b, sx, sy, hx, hy) {
  tube(b, [[sx, sy, 4], [(sx + hx) / 2, (sy + hy) / 2 + 1, 3.2], [hx, hy, 2.4]]);
  for (const [a, l] of [[-2.5, 8], [-2.1, 10], [-1.7, 10], [-1.3, 8]]) {
    tube(b, [[hx, hy, 1.4], [hx + Math.cos(a) * l * 0.6, hy + Math.sin(a) * l * 0.6, 1.2], [hx + Math.cos(a) * l, hy + Math.sin(a) * l, 0.6]]);
    // pale tips, like nails
    b.pset(Math.round(hx + Math.cos(a) * l), Math.round(hy + Math.sin(a) * l), W[1]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  // the far wing and the stub of a tail, behind
  for (const [dy, l] of [[-1, 11], [1, 13], [3, 10]]) tube(b, [[58, 74 + dy, 2.6], [58 + l, 77 + dy * 1.6, 1.6]]);
  form(b, [P.ell(61, 65, 6, 8, -0.3)], { k: 1.2 });
  // the body: a ball of down, the head big on top of it, merged; the belly white up to its edge
  form(b, [P.ell(48, 73, 15, 12), P.ell(47, 58, 12, 10), P.ell(40, 65, 7, 7)], {
    k: 2,
    white: (x, y) => ((x - 49) / 12.5) ** 2 + ((y - 80) / 14) ** 2 < 1 + (P.hash(x, y, 33) - 0.5) * 0.22,
  });
  fuzz(b, 30, 44, 66, 86);
  down(b, 54, 60, 64, 74, 1, 0.08);
  // down tufts on its crown
  for (const [x, y, dx, dy] of [
    [43, 49, -2, -3],
    [47, 48, 0, -4],
    [51, 49, 3, -3],
  ])
    tube(b, [[x, y, 1.6], [x + dx, y + dy, 0.6]], { sheen: false });
  // the shoulder patches, and the near wing held up, counting
  patch(b, 61, 64, 3, 4, 0.3);
  countingWing(b, 38, 68, 28, 63);
  patch(b, 35, 66, 3.5, 2.6, -0.5);
  // the face: big eyes on you, the beak open on a number
  eye(b, 42, 57, 3);
  eye(b, 53, 57, 3);
  const beak = [
    "  .....   ",
    " .33322.  ",
    " w.3221.w ",
    "  .ROOR.  ",
    "   .21.   ",
    "    ..    ",
  ];
  const ink = { 3: K[3], 2: K[2], 1: K[1], ".": O, O, R: R.abyss[1], w: W[0] };
  beak.forEach((row, dy) => [...row].forEach((ch, dx) => ch !== " " && b.pset(43 + dx, 59 + dy, ink[ch])));
  // little stubby legs and three toes each
  for (const lx of [43, 54]) {
    for (let y = 85; y <= 87; y++) b.pset(lx, y, K[1]);
    for (const d of [-2, -1, 0, 1, 2]) b.pset(lx + d, 88, K[d < 0 ? 2 : 1]);
  }
  return P.selout(b, K[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the round back of its head over the ball of its body, all down, the
  // counting wing raised at the left, the tail stub pointing down at you
  for (const dx of [-3, 0, 3]) tube(b, [[32 + dx, 52, 2.6], [32 + dx * 1.6, 63, 1.8]]);
  form(b, [P.ell(32, 49, 18, 13), P.ell(32, 31, 13, 12)], { k: 2 });
  fuzz(b, 10, 16, 54, 63, 3);
  down(b, 14, 18, 52, 63, 3, 0.07);
  for (const [x, y, dx, dy] of [[28, 21, -2, -4], [32, 20, 0, -5], [36, 21, 3, -4]]) tube(b, [[x, y, 1.6], [x + dx, y + dy, 0.6]], { sheen: false });
  patch(b, 46, 45, 3.5, 5, 0.3);
  countingWing(b, 18, 46, 9, 34);
  patch(b, 17, 45, 3.5, 2.8, -0.5);
  // the tip of its beak past its cheek, still open
  for (const [x, y] of [[44, 33], [45, 33], [45, 35]]) b.pset(x, y, K[3]);
  return P.selout(b, K[1], O);
}

module.exports = { magpip: front(), magpipBack: back(), K, SH, W, tube, form, patch, eye, fill, fuzz, down };
