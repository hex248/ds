// glowjel (#57), 96x96, three-quarters on and a little from above: a tiny jelly, its bell a dusky
// indigo glass, a thin skirt above its scalloped lip that the light comes through, four dim lobes
// seen through its crown like a clover, and a ring of sea-sparkle cells round its rim. two small
// dark eyes on the bell. it glows only where the water is stirred: on the calm side its rim and tentacles
// stay dark, on the other they've just swished and light up in aqua sparks that spill into the water.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { lathe } = require("./shellmit.cjs");
const S = 96;
const O = R.outline[0];

// shared with tidelamp: the glass of the bell, and the sea-sparkle's cold aqua light
const hexes = (list) =>
  list.map((h) => {
    const n = parseInt(h.slice(1), 16);
    return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
  });
const glass = hexes(["#211c40", "#30346e", "#4a5598", "#7180c0", "#b0b2e2"]);
const glow = hexes(["#26827e", "#5cdcc0", "#d2fbe8"]);
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const opaque = (b, x, y) => b.get(x, y) >>> 24;

/** a jelly's bell: a soft dome, a little flared at the rim */
const bellRadius = (r0, len, flat = 2.4) => (t) => r0 * Math.pow(Math.max(0, 1 - Math.pow(t / len, flat)), 0.5) + (t < 1.2 ? 0.6 : 0);

/** where the rim's point at angle th lands on screen (sin th > 0 is the near side) */
function rimAt(cx, cy, axis, r, th) {
  const a = norm(axis);
  const s = Math.hypot(a[1], a[2]);
  return [cx + Math.cos(th) * r, cy + Math.sin(th) * r * (a[2] / s)];
}

/**
 * the bell. `lit(th)` is how lit the rim's sparkle cells are round it (0 dark, 1 bright), `lobes`
 * how bright the four lobes in its crown are (0 dim, 1 lamp-bright)
 */
function bell(b, { cx, cy, axis, r0, len, flat, lit = () => 0, lobes = 0, scallops = 16 }) {
  const radius = bellRadius(r0, len, flat);
  const a = norm(axis);
  lathe(b, {
    cx, cy, axis, len, radius,
    paint: ({ t, th, lit: l, out, x, y }) => {
      if (!out) return glass[0];
      // the scalloped lip: each scallop's edge catches the light, the notches between dark
      if (t < 0.8) return Math.cos(th * scallops) > 0.2 ? glass[l > 0 ? 3 : 2] : glass[1];
      // the thin skirt above the lip: the light comes through it
      if (t < 2.4) return glass[l > 0.1 ? 3 : 2];
      if (t < 3) return glass[1];
      const v = clamp(0.08 + l * 0.8 + (l > 0.8 ? 0.2 : 0));
      return glass[P.band(v, 5, x, y, 0.45)];
    },
  });
  // the sparkle cells round the near rim, one under each scallop
  for (let k = 0; k < scallops; k++) {
    const th = ((k + 0.5) / scallops) * Math.PI * 2;
    if (Math.sin(th) < 0.1) continue;
    const [x, y] = rimAt(cx, cy, axis, r0 + 0.2, th).map(Math.round);
    const on = lit(th);
    b.pset(x, y + 1, on > 0.75 ? glow[2] : on > 0.4 ? glow[1] : on > 0.15 ? glow[0] : glass[2]);
    if (on > 0.75) b.pset(x, y + 2, glow[0]);
  }
  // the four lobes inside the crown, dim on a calm night, lamp-bright on tidelamp
  const top = [cx + a[0] * len * 0.7, cy + a[1] * len * 0.7];
  const squash = Math.max(0.55, Math.abs(a[2]) * 1.3);
  const [ring, core] = lobes > 0.5 ? [glow[1], glow[2]] : [glass[2], glow[0]];
  // each lobe a petal, long along its spoke out from the middle: a clover, seen through the glass
  const pl = Math.max(2, r0 * 0.2), pw = Math.max(1.3, r0 * 0.11);
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const lx = top[0] + Math.cos(ang) * (pl + 0.8);
    const ly = top[1] + Math.sin(ang) * (pl + 0.8) * squash;
    for (let y = Math.floor(ly - pl - 1); y <= ly + pl + 1; y++)
      for (let x = Math.floor(lx - pl - 1); x <= lx + pl + 1; x++) {
        const dx = x - lx, dy = (y - ly) / squash;
        const u = (dx * Math.cos(ang) + dy * Math.sin(ang)) / pl, v = (-dx * Math.sin(ang) + dy * Math.cos(ang)) / pw;
        const d = Math.hypot(u, v);
        if (!opaque(b, x, y) || d > 1.08) continue;
        b.pset(x, y, d > 0.62 ? ring : core);
      }
  }
  // a wet glint, high on the lit side
  const gx = Math.round(cx + a[0] * len * 0.5 - r0 * 0.5), gy = Math.round(cy + a[1] * len * 0.55 - (1 - squash) * 2);
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [2, -1]]) if (opaque(b, gx + dx, gy + dy)) b.pset(gx + dx, gy + dy, glass[4]);
}

/**
 * a thin trailing tentacle down from (x, y): wavy, fading to dots towards its tip; `spark` is how
 * much of it, from the tip up, has been stirred and lights up
 */
function tentacle(b, x, y, len, { amp = 2, phase = 0, lean = 0, spark = 0, seed = 0 }) {
  for (let k = 0; k <= len; k += 0.4) {
    const q = k / len;
    const px = Math.round(x + Math.sin(k * 0.35 + phase) * amp * q + lean * q * q * len);
    const py = Math.round(y + k);
    if (q > 0.7 && (px + py) % 2) continue;
    let c = q < 0.4 ? glass[3] : glass[2];
    if (spark && q > 1 - spark) c = P.hash(Math.round(k), seed, 3) > 0.6 ? glow[2] : glow[1];
    b.pset(px, py, c);
  }
}

/** a frilly oral arm: a wavy ribbon down from (x, y), crimped along both edges, sparking towards its tip */
function arm(b, x, y, len, { w = 2, phase = 0, lean = 0, spark = 0, seed = 0 }) {
  const pts = [];
  for (let k = 0; k <= len; k += 2) {
    const q = k / len;
    pts.push([x + Math.sin(k * 0.3 + phase) * 2 * q + lean * q * q * len, y + k, w * (1 - q * 0.65)]);
  }
  const prims = [];
  for (let i = 0; i < pts.length - 1; i++) prims.push(P.cap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2]));
  P.solid(b, prims, glass.slice(2), { k: 0.9 });
  // the frills: crimped bumps off both edges, and the stirred tip's sparks
  pts.forEach(([px, py, r], i) => {
    const q = i / (pts.length - 1);
    const lit = spark && q > 1 - spark;
    const side = i % 2 ? 1 : -1;
    b.pset(Math.round(px + side * (r + 0.6)), Math.round(py), lit ? glow[1] : glass[side < 0 ? 3 : 1]);
    if (lit) b.pset(Math.round(px), Math.round(py), P.hash(i, seed, 9) > 0.5 ? glow[2] : glow[0]);
  });
}

/** stirred water: sparkle spilling off to one side */
function sparkle(b, pts) {
  for (const [x, y, big] of pts) {
    b.pset(x, y, glow[big ? 2 : 1]);
    if (big) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.pset(x + dx, y + dy, glow[big > 1 ? 1 : 0]);
  }
}

/** the eyes: small, dark and glossy, a glint in each */
function eyes(b, pts, w = 2, h = 3) {
  for (const [x, y] of pts) {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) b.pset(x + dx, y + dy, O);
    b.pset(x, y, glass[4]);
  }
}

// the stir is on the right: the sparks light up from there
const stirred = (th) => clamp(Math.cos(th) * 1.5 - 0.15);

function front() {
  const b = new P.Buf(S, S);
  const cx = 47, cy = 64, axis = [0, -1, 0.3], r0 = 12, len = 15;
  // the far tentacles and arm, behind the bell
  for (const [dx, ph, ln, lean, sp] of [[-9, 1, 18, -0.18, 0], [-3, 2.2, 22, -0.04, 0], [4, 0.4, 22, 0.22, 0.6], [10, 3, 18, 0.45, 0.8]])
    tentacle(b, cx + dx, cy - 2, ln, { amp: 1.8, phase: ph, lean, spark: sp, seed: 11 + dx });
  arm(b, cx + 3, cy, 16, { phase: 2.4, lean: 0.14, spark: 0.5, seed: 2, w: 2 });
  bell(b, { cx, cy, axis, r0, len, lit: stirred });
  // the oral arms, out from under the middle; the right-hand one swept by the stir and sparking
  arm(b, cx - 3, cy + 5, 16, { phase: 0.5, lean: -0.04 });
  arm(b, cx + 2, cy + 6, 15, { phase: 4, lean: 0.3, spark: 0.65, seed: 3, w: 2 });
  // the near tentacles, off the front of the rim
  for (const [dx, ph, ln, lean, sp] of [[-11, 0.2, 15, -0.2, 0], [-7, 1.6, 20, -0.1, 0], [8, 2.6, 19, 0.5, 0.75], [11, 0.8, 14, 0.7, 0.9]]) {
    const y = Math.round(rimAt(cx, cy, axis, r0, Math.acos(dx / r0))[1]) + 1;
    tentacle(b, cx + dx, y, ln, { amp: 1.6, phase: ph, lean, spark: sp, seed: dx + 40 });
  }
  eyes(b, [[cx - 5, cy - 6], [cx + 2, cy - 6]]);
  sparkle(b, [[67, 74, 1], [71, 81, 0], [64, 85, 2], [73, 69, 0], [62, 77, 0], [70, 89, 0], [76, 76, 0]]);
  return P.selout(b, glass[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the crown near and big, its lobes, the sparking rim, and the arms and
  // tentacles trailing away down past it, lit on the side they've been swished
  const cx = 31, cy = 34, axis = [0, -0.86, 0.6], r0 = 18, len = 16;
  for (const [x, ph, lean, sp] of [[16, 0.5, -0.25, 0], [22, 2, -0.1, 0], [41, 1.2, 0.3, 0.65], [47, 2.8, 0.5, 0.8]])
    tentacle(b, x, 40, 22, { amp: 2, phase: ph, lean, spark: sp, seed: x });
  arm(b, 26, 42, 20, { phase: 1, lean: -0.08, w: 3 });
  arm(b, 36, 42, 20, { phase: 3, lean: 0.2, spark: 0.6, seed: 5, w: 3 });
  bell(b, { cx, cy, axis, r0, len, lit: stirred, scallops: 18 });
  sparkle(b, [[54, 36, 1], [58, 44, 0], [55, 52, 2], [60, 30, 0], [50, 58, 0]]);
  return P.selout(b, glass[2], O);
}

module.exports = { glowjel: front(), glowjelBack: back(), glass, glow, bell, rimAt, tentacle, arm, sparkle, eyes, stirred, opaque };
