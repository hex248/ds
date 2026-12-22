// pipling (#27), 96x96, head-on: a tiny pipistrelle, a round plum-brown puff of fur with its wings
// folded down round it like a cloak, a snub nose, two pin fangs and beady sickly-green eyes. it is
// all ears: two huge ridged ears, taller than the rest of it, one stood straight up and the other
// swivelled out to the side towards a sound, faint rings coming in to it from a bell nobody has rung
// yet. from behind: the backs of the ears, veined, the folded wings and the ringing it hears first.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

// the line's colours: a plum-brown fur, a dark violet membrane, rose ear skin, a sickly venom green
const fur = P.hueRamp(5, { hue: 330, shift: 25, sat: 0.22, satDrop: 0.25, light: [0.12, 0.56] }).map(snap);
const mem = P.hueRamp(3, { hue: 280, shift: 15, sat: 0.2, satDrop: 0.2, light: [0.12, 0.32] }).map(snap);
const skin = P.hueRamp(2, { hue: 355, shift: 15, sat: 0.35, satDrop: 0.2, light: [0.42, 0.64] }).map(snap);
const venom = P.hueRamp(3, { hue: 75, shift: 20, sat: 0.6, satDrop: 0.2, light: [0.35, 0.66] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));

const inside = (poly, x, y) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/** fill a polygon, each pixel coloured by paint(x, y) */
function poly(b, pts, paint) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++)
      if (inside(pts, x + 0.5, y + 0.5)) {
        const c = paint(x, y);
        if (c !== null) b.pset(x, y, c);
      }
}

/**
 * a bat's ear from its base (bx, by) to its tip (tx, ty): a long rounded leaf, furred round its rim,
 * the bare skin inside ridged across. `back` shows its furred outside instead. `bend` curls the tip.
 */
function ear(b, { bx, by, tx, ty, w, back = false, bend = 0, light = 0 }) {
  const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const half = (u) => w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12)), 0.6) * (1 - u * 0.25);
  for (let y = Math.floor(Math.min(by, ty) - w - 2); y <= Math.max(by, ty) + w + 2; y++)
    for (let x = Math.floor(Math.min(bx, tx) - w - 4); x <= Math.max(bx, tx) + w + 4; x++) {
      const px = x + 0.5 - bx, py = y + 0.5 - by;
      const u = (px * ux + py * uy) / L;
      if (u < 0 || u > 1) continue;
      const off = -px * uy + py * ux - bend * u * u * L * 0.25;
      const h = half(u);
      if (Math.abs(off) > h) continue;
      const v = off / h;
      // lit on the side towards the top left
      const side = (-uy * -1 + ux * -1) > 0 ? -v : v;
      let lit = 0.55 + side * 0.3 + u * 0.15 + light;
      if (back) {
        // the outside: fur, a dark vein up its middle and a lit rim
        if (Math.abs(v - 0.1) < 0.1 && u > 0.15 && u < 0.85) {
          b.pset(x, y, fur[0]);
          continue;
        }
        lit += (1 - Math.abs(v)) * 0.1 - 0.3;
        b.pset(x, y, Math.abs(v) > 0.8 && side < 0 ? fur[3] : fur[1 + P.band(clamp(lit), 3, x, y, 0.3)]);
        continue;
      }
      // the rim of fur, then the skin inside, shadowed deep in the bowl at its base, ridged across
      if (Math.abs(v) > 0.68 || u > 0.93) {
        b.pset(x, y, fur[1 + P.band(clamp(lit), 4, x, y, 0.3)]);
        continue;
      }
      const deep = u < 0.2 || (Math.abs(v) > 0.5 && side > 0);
      const ridge = u > 0.22 && u < 0.86 && Math.abs(((u * L) % 4) - 2 - v * 1.2) < 0.55;
      b.pset(x, y, deep ? fur[2] : ridge ? fur[3] : skin[P.band(clamp(0.5 + side * 0.4 + u * 0.3), 2, x, y, 0.3)]);
    }
}

/** a folded wing hanging down a side like a cloak: the dark membrane in folds, the forearm along its top, a thumb claw */
function folded(b, s, { x, y, h, w }) {
  const X = (dx) => x + s * dx;
  const pts = [[X(0), y], [X(w * 0.7), y - 2], [X(w), y + h * 0.3], [X(w * 0.98), y + h * 0.8], [X(w * 0.8), y + h * 0.9], [X(w * 0.62), y + h], [X(w * 0.42), y + h * 0.88], [X(w * 0.2), y + h * 0.97], [X(-1), y + h * 0.6]];
  poly(b, pts, (px, py) => {
    const f = (py - y) / h, q = Math.abs(px - x) / w;
    // the folds: each finger a ridge, lit on its left, a dark crease behind it
    const ph = (q * 3 + f * 0.4) % 1;
    if (ph > 0.9 && f > 0.1) return mem[0];
    const lit = (s < 0 ? 0.75 : 0.5) - f * 0.3 + (0.5 - ph) * 0.5;
    return mem[P.band(clamp(lit), 3, px, py, 0.3)];
  });
  // the forearm along the top, a bump of wrist and its thumb's hook
  P.solid(b, [P.cap(X(0), y + 1, X(w * 0.75), y - 1, 2, 1.8)], fur.slice(1, 4), { k: 0.8 });
  b.pset(Math.round(X(w * 0.8)), y - 3, fur[3]);
  b.pset(Math.round(X(w * 0.85)), y - 4, O);
}

/** fur texture: tufts scattered over what's drawn, each a lit tip over a shadow */
function tufts(b, x0, y0, x1, y1, seed, density) {
  const marks = [];
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = fur.indexOf(b.get(x, y)), j = fur.indexOf(b.get(x, y + 1));
      if (i > 0 && i < 4 && j > 0 && P.hash(x, y, seed) < density) marks.push([x, y, i, j]);
    }
  for (const [x, y, i, j] of marks) {
    b.pset(x, y, fur[i + 1]);
    b.pset(x, y + 1, fur[j - 1]);
  }
}

/** a small round eye: dark, the venom green ringed in it, a glint */
function eye(b, x, y, r = 1.6) {
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j) <= r + 0.3) b.pset(x + i, y + j, O);
  b.pset(x, y, venom[1]);
  b.pset(x + 1, y, venom[0]);
  b.pset(x - 1, y - 1, R.fog[2]);
}

/** faint rings coming in to an ear from somewhere off to the side: arcs round (cx, cy) */
function rings(b, cx, cy, radii, a0, a1, cols) {
  radii.forEach((r, i) => {
    for (let a = a0; a <= a1; a += 0.5 / r) {
      const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
      if (Math.floor((a - a0) * r / 3) % 3 === 2) continue;
      if (!(b.get(x, y) >>> 24)) b.pset(x, y, cols[i] ?? cols[cols.length - 1]);
    }
  });
}

function front() {
  const b = new P.Buf(S, S);
  // the ears first, behind the head: the near one swivelled out towards the sound
  ear(b, { bx: 43, by: 60, tx: 29, ty: 37, w: 8.5, bend: 0.2, light: 0.1 });
  ear(b, { bx: 53, by: 59, tx: 73, ty: 46, w: 8.5, bend: -0.25, light: -0.05 });
  // the body: a round puff, the wings folded down round it, little clawed feet
  P.solid(b, [P.ell(48, 75, 10, 10)], fur, { k: 1.4, ambient: 0.3 });
  for (const s of [-1, 1]) for (const d of [0, 2]) b.pset(48 + s * (4 + d), 86, O), b.pset(48 + s * (4 + d), 85, fur[1]);
  // a pale fluffy chest
  for (let y = 68; y <= 82; y++)
    for (let x = 42; x <= 54; x++)
      if (((x - 47.5) / 5.5) ** 2 + ((y - 74) / 7) ** 2 < 1 + (P.hash(x, y, 3) - 0.5) * 0.4)
        b.pset(x, y, fur[P.band(clamp(0.95 - (x - 44) / 14 - (y - 68) / 30), 2, x, y, 0.3) + 3]);
  folded(b, -1, { x: 41, y: 69, h: 17, w: 10 });
  folded(b, 1, { x: 55, y: 69, h: 17, w: 10 });
  // the head: round, sitting right down on the body
  P.solid(b, [P.ell(48, 63, 9.5, 8)], fur, { k: 1.4, ambient: 0.3 });
  tufts(b, 38, 54, 58, 84, 6, 0.06);
  // tufts on its crown between the ears
  for (const [x, y, c] of [[45, 55, 3], [47, 54, 3], [48, 55, 2], [50, 54, 2], [52, 55, 1]]) b.pset(x, y, fur[c]);
  // the face: beady eyes, a snub nose, two pin fangs
  eye(b, 44, 62);
  eye(b, 52, 62);
  for (const [x, y, c] of [[47, 65, skin[1]], [49, 65, skin[0]], [48, 66, fur[1]], [47, 66, O], [49, 66, O]]) b.pset(x, y, c);
  for (let x = 45; x <= 51; x++) b.pset(x, 68 + (x === 45 || x === 51 ? -1 : 0), O);
  b.pset(46, 69, R.fog[2]);
  b.pset(50, 69, R.fog[2]);
  const out = P.selout(b, fur[1], O);
  // the bell it hears before it rings: rings coming in to the swivelled ear from off to its right
  rings(out, 91, 45, [11, 15], Math.PI * 0.72, Math.PI * 1.22, [skin[1], skin[0]]);
  return out;
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and a little above: the backs of the huge ears, one swivelled to the right towards
  // the ringing, the round furred back and the wings folded down its sides
  folded(b, -1, { x: 27, y: 38, h: 22, w: 12 });
  folded(b, 1, { x: 37, y: 38, h: 22, w: 12 });
  P.solid(b, [P.ell(32, 46, 11, 13)], fur, { k: 1.6, ambient: 0.3 });
  P.solid(b, [P.ell(32, 30, 11, 9.5)], fur, { k: 1.4, ambient: 0.3 });
  // the fur: small soft tufts, a lit tip over a shadowed underside
  tufts(b, 18, 20, 46, 60, 5, 0.06);
  ear(b, { bx: 26, by: 27, tx: 12, ty: 4, w: 8.5, back: true, bend: 0.3, light: 0.05 });
  ear(b, { bx: 38, by: 26, tx: 57, ty: 12, w: 8.5, back: true, bend: -0.5, light: -0.1 });
  const out = P.selout(b, fur[1], O);
  rings(out, 70, 9, [9, 13], Math.PI * 0.6, Math.PI * 1.05, [skin[1], skin[0]]);
  return out;
}

module.exports = { pipling: front(), piplingBack: back(), fur, mem, skin, venom, poly, ear, folded, tufts, eye, rings };
