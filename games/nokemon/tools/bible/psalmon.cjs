// psalmon (#62), 96x96, side on: a big salmon mid-leap, arched over, its head up and its hooked jaw
// dropped wide on a long held note. its scales are panes of stained glass, leaded like a chapel
// window: blue along the back, rose down the flank, amber on the belly, the old leading dark between
// them, a few panes long gone and dark inside. its fins are glass too, its dorsal fin a lancet
// window with tracery in its point, its tail tattered like a drowned banner, and the light inside it
// comes out of its open mouth: it sings with the chapel's glow. from behind, three-quarters: swimming up and away, its far flank and the lancet
// fin towards us, its jaw open past its head and the song rising out of it.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const ramp = (o) => P.hueRamp(o.n, o).map(snap);
// the fish itself, a cold drowned silver-teal; its darkest tone is the leading
const fish = ramp({ n: 5, hue: 196, shift: 26, sat: 0.2, satDrop: 0.25, light: [0.13, 0.7] });
const lead = fish[0];
// the glass, and the glow behind it
const blue = ramp({ n: 3, hue: 226, shift: 14, sat: 0.5, satDrop: 0.1, light: [0.24, 0.56] });
const rose = ramp({ n: 3, hue: 348, shift: 12, sat: 0.46, satDrop: 0.1, light: [0.3, 0.62] });
const amber = ramp({ n: 2, hue: 40, shift: 10, sat: 0.62, satDrop: 0, light: [0.44, 0.66] });
const glow = snap(P.col([246, 236, 196]));
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const LIGHT = norm([-0.55, -0.65, 0.52]);

/** a cubic bezier through four [x, y] points, with its tangent */
const bez = (p) => (t) => {
  const m = 1 - t;
  const w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
  const d = [-3 * m * m, 3 * m * m - 6 * m * t, 6 * m * t - 3 * t * t, 3 * t * t];
  const sum = (k, i) => w.reduce((s, v, j) => s + v * p[j][i], 0) * (1 - k) + d.reduce((s, v, j) => s + v * p[j][i], 0) * k;
  return { x: sum(0, 0), y: sum(0, 1), dx: sum(1, 0), dy: sum(1, 1) };
};

/** where along a spine and its unit normal (towards the belly) */
const frame = (spine, t) => {
  const q = spine(t);
  const l = Math.hypot(q.dx, q.dy);
  return { x: q.x, y: q.y, tx: q.dx / l, ty: q.dy / l, nx: -q.dy / l, ny: q.dx / l };
};

/**
 * a body swept along a spine, splatted point by point: each pixel keeps where along the spine it is
 * (t, 0 at the snout), across it in pixels (s) and as a fraction (u, -1 on the back, 1 on the belly),
 * and how lit it is
 */
function sweep(spine, radius, w, h, from = 0) {
  const map = new Array(w * h).fill(null);
  for (let t = from; t <= 1; t += 0.0015) {
    const f = frame(spine, t);
    const [rt, rb] = radius(t);
    for (let s = -rt; s <= rb; s += 0.3) {
      const x = Math.round(f.x + f.nx * s), y = Math.round(f.y + f.ny * s);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const u = s < 0 ? s / rt : s / rb;
      const n = norm([f.nx * u, f.ny * u, Math.sqrt(Math.max(0, 1 - u * u)) + 0.1]);
      map[y * w + x] = { t, u, s, lit: n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2], x, y };
    }
  }
  return map;
}

/** scale panes: a staggered, jittered grid of seeds in (along, across) pixels; the nearest two */
function panes(seed, pitch) {
  const rng = P.rng(seed);
  const seeds = [];
  for (let row = -5; row <= 5; row++)
    for (let k = -2; k < 40; k++)
      seeds.push({ a: (k + (row % 2 ? 0.5 : 0)) * pitch + (rng() - 0.5) * pitch * 0.4, c: row * pitch * 0.8 + (rng() - 0.5) * pitch * 0.3, h: rng() });
  return (a, c) => {
    let d1 = 1e9, d2 = 1e9, best = null;
    for (const s of seeds) {
      const d = Math.hypot(a - s.a, c - s.c);
      if (d < d1) (d2 = d1), (d1 = d), (best = s);
      else if (d < d2) d2 = d;
    }
    return { edge: d2 - d1, cell: best, d: d1 };
  };
}

/** a pane's glass: its tone by the light, nudged a little per pane so neighbours differ */
const glass = (g, lit, x, y, h = 0.5) => {
  const v = clamp(0.3 + lit * 0.8 + (h - 0.5) * 0.25);
  // the shadowed underside goes dark to the leading
  if (v < 0.14 && P.bt(x, y) < (0.14 - v) * 6) return lead;
  return g[P.band(v, g.length, x, y, 0.15)];
};

/** which glass by how far round the body: blue on the back, rose on the flank, amber underneath */
const bandOf = (u, h) => (u < -0.4 + (h - 0.5) * 0.3 ? blue : u < 0.45 + (h - 0.5) * 0.3 ? rose : amber);

/** the plain silver of the head and jaws, banded down its ramp */
const silver = (lit, x, y) => fish[P.band(clamp(0.25 + lit * 0.85), 4, x, y, 0.25) + 1];

/**
 * a lancet window: two pointed lights side by side under one pointed arch, leaded, a small round
 * light in the point between them; its sill centred on (mx, y0), `w` wide, `h` tall, turned by `rot`
 */
function lancet(b, mx, y0, w, h, rot = 0) {
  const half = w / 2, cr = Math.cos(rot), sr = Math.sin(rot);
  // the pointed arch's half width at a height v (0 sill, 1 point), as two arcs meeting at the point
  const arch = (v, w, top) => (v < top ? w : w * (2 * Math.sqrt(Math.max(0, 1 - 0.75 * ((v - top) / (1 - top)) ** 2)) - 1));
  for (let y = Math.floor(y0 - h - w); y <= y0 + h + w; y++)
    for (let x = Math.floor(mx - h - w); x <= mx + h + w; x++) {
      const v = (-(x - mx) * sr - (y - y0) * cr) / h;
      const a = (x - mx) * cr - (y - y0) * sr;
      const outer = arch(v, half, 0.45);
      if (v > 1 || v < -0.12 || Math.abs(a) > outer) continue;
      // each light: its own narrower pointed arch either side of the mullion
      const lw = half * 0.42, lc = half * 0.48;
      const lv = v / 0.72;
      const inLight = (c) => lv <= 1 && Math.abs(a - c) < arch(lv, lw, 0.5) - 0.2;
      const oc = Math.hypot(a, (v - 0.82) * h) < 1.3;
      let c = lead;
      if (oc) c = glow;
      else if (v > 0.06 && inLight(-lc)) c = glass(blue, 0.7 - lv * 0.2 - (a + lc) * 0.15, x, y);
      else if (v > 0.06 && inLight(lc)) c = glass(rose, 0.5 - lv * 0.1 - (a - lc) * 0.15, x, y);
      else if (outer - Math.abs(a) < 1.2 && a < 0 && v > 0.1) c = fish[2];
      else if (v > 0.06 && outer - Math.abs(a) > 1 && v < 0.98) c = fish[1];
      b.pset(x, y, c);
    }
}

/** a fin: a fan of glass between lead rays from its root out to a ragged edge */
function fin(b, x, y, a0, a1, len, seed, { ragged = 0.25, rays = 5, tint = rose, fork = 0 } = {}) {
  const rng = P.rng(seed);
  const tips = Array.from({ length: 32 }, () => 1 - rng() * ragged);
  const span = ((((a1 - a0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
  for (let yy = Math.floor(y - len - 1); yy <= y + len + 1; yy++)
    for (let xx = Math.floor(x - len - 1); xx <= x + len + 1; xx++) {
      const dx = xx - x, dy = yy - y;
      const d = Math.hypot(dx, dy);
      const f = ((((Math.atan2(dy, dx) - a0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / span;
      if (f > 1 || d > len) continue;
      // forked: the edge dips in the middle
      const tip = tips[Math.min(31, Math.floor(f * 32))] * (1 - fork * Math.max(0, 1 - Math.abs(f - 0.5) * 3.2));
      if (d > len * tip) continue;
      const ray = Math.abs(f * rays - Math.round(f * rays)) * (span * d) / rays < 0.45 && d > 2;
      const lit = 0.55 - f * 0.5 + (1 - d / len) * 0.15;
      b.pset(xx, yy, ray || d > len * tip - 1 ? lead : glass(tint, lit, xx, yy, tips[Math.floor(f * rays) % 32]));
    }
}

/** the glass body along its spine, the plain silver of the head in front of `headEnd`, a gill line */
function body(b, spine, radius, { seed = 3, pitch = 5.5, headEnd = 0.2, bands = bandOf, gills = 1, from = 0 } = {}) {
  let len = 0;
  for (let t = 0.01, p = spine(0); t <= 1.0001; t += 0.01) {
    const q = spine(t);
    len += Math.hypot(q.x - p.x, q.y - p.y);
    p = q;
  }
  const pane = panes(seed, pitch);
  for (const m of sweep(spine, radius, b.w, b.h, from)) {
    if (!m) continue;
    const { t, u, s, lit, x, y } = m;
    let c;
    if (t < headEnd) {
      c = silver(lit, x, y);
      const gill = headEnd - 0.025 - (1 - (gills * u) ** 2) * 0.04;
      if (Math.abs(t - gill) < 0.007 && Math.abs(u) < 0.9) c = lead;
    } else {
      const p = pane(t * len, s);
      c = p.edge < 0.8 ? lead : glass(bands(u, p.cell.h), lit, x, y, p.cell.h);
      // a few panes long gone: the dark of it hollow inside
      if (p.edge >= 0.8 && p.cell.h < 0.045) c = p.edge < 1.6 && t * len > p.cell.a ? lead : O;
      // a glint in the top left corner of the panes the light catches
      if (p.edge >= 0.8 && p.edge < 1.8 && lit > 0.62 && t * len < p.cell.a && s < p.cell.c) c = glow;
    }
    b.pset(x, y, c);
  }
}

/**
 * the head side on, facing left: a rounded skull, the upper jaw running out into a snout hooked down
 * at its tip, the lower jaw dropped open, the throat between them lit from within. `sk` is the skull
 * [x, y, r], `snout` and `chin` the tips of the jaws, `hinge` where they meet
 */
function head(b, { sk, snout, chin, hinge }) {
  const [sx, sy, sr] = sk;
  const [nx, ny] = snout, [cx, cy] = chin, [hx, hy] = hinge;
  const tone = fish.slice(1);
  P.solid(b, [P.ell(sx, sy, sr, sr), P.cap(sx - 2, sy - 2, nx + 1, ny + 1, sr * 0.7, 2.6), P.cap(nx + 1, ny + 1, nx, ny + 4, 1.9, 1.2)], tone, { k: 1.4 });
  // the throat, cut up into the head: dark at its lips and glowing deep in
  const tri = [[hx + 2, hy - 1], [nx + 2, ny + 3], [cx + 1, cy - 1]];
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      if (!P.inPoly(x + 0.5, y + 0.5, tri)) continue;
      const d = Math.hypot(x - hx, y - hy) / Math.hypot(nx - hx, ny - hy);
      b.pset(x, y, d < 0.22 ? glow : d < 0.4 ? amber[1] : d < 0.58 ? amber[0] : O);
    }
  P.solid(b, [P.cap(hx, hy, cx, cy, 3.4, 2), P.cap(cx, cy, cx - 1, cy - 2.5, 1.8, 1.1)], tone, { k: 0.7 });
}

/** an eye: a ringed round pane lit from within, a glint at its top left, a dark pupil */
function eye(b, x, y) {
  const rows = [".OOO.", "OgaaO", "OaOaO", "OaaaO", ".OOO."];
  const key = { O, g: glow, a: amber[1] };
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== "." && b.pset(x - 2 + i, y - 2 + j, key[ch])));
}

/** the song: arcs widening out from the open mouth, broken as they go */
function song(b, x, y, ang, n = 3, r0 = 4) {
  for (let k = 0; k < n; k++) {
    const r = r0 + k * 4;
    for (let a = -0.55 + k * 0.05; a <= 0.55 - k * 0.05; a += 0.015) {
      const px = Math.round(x + Math.cos(ang + a) * r), py = Math.round(y + Math.sin(ang + a) * r);
      if (b.get(px, py) >>> 24) continue;
      if (k > 0 && Math.abs(Math.sin((a + k) * 9)) < 0.25 * k) continue;
      b.pset(px, py, k === 0 ? glow : k === 1 ? fish[4] : fish[3]);
    }
  }
}

function front() {
  const b = new P.Buf(S, S);
  // leaping, arched low and long: the head up at the left, the back high, the tail swept down right
  const spine = bez([
    [28, 58],
    [42, 44],
    [64, 44],
    [80, 64],
  ]);
  const radius = (t) => {
    const r = t < 0.3 ? 11 + Math.sin((t / 0.3) * Math.PI * 0.5) * 2.5 : 13.5 * (1 - ((t - 0.3) / 0.7) ** 1.3 * 0.8);
    return [r, r * 0.92];
  };
  // fins behind the body: the tail, the anal fin, the adipose
  fin(b, 80, 64, -0.05, 1.35, 19, 11, { ragged: 0.4, rays: 6, tint: blue, fork: 0.45 });
  fin(b, 66, 59, 0.9, 2.0, 9, 12, { rays: 3, tint: amber });
  fin(b, 72, 49, -1.3, -0.3, 6, 13, { rays: 2, tint: blue, ragged: 0.1 });
  // the dorsal fin, a lancet window rising out of its back
  lancet(b, 49, 42, 14, 18, 0.25);
  body(b, spine, radius, { seed: 5, headEnd: 0.06 });
  const h = { snout: [11, 46], chin: [13, 63] };
  head(b, { sk: [30, 55, 9], snout: h.snout, chin: h.chin, hinge: [27, 57] });
  // the gill cover's edge
  for (let k = -1; k <= 1; k += 0.05) {
    const gx = Math.round(35 - (1 - k * k) * 2.5), gy = Math.round(56 + k * 9);
    if (b.get(gx, gy) >>> 24) b.pset(gx, gy, lead);
  }
  // the near fins over the body: the pectoral behind the gill, the pelvic under the belly
  fin(b, 38, 61, 1.0, 2.2, 11, 14, { rays: 3, tint: amber, ragged: 0.15 });
  fin(b, 54, 59, 1.0, 2.0, 8, 15, { rays: 2, tint: rose, ragged: 0.15 });
  eye(b, 26, 50);
  song(b, 10, 55, Math.PI + 0.1, 3, 5);
  return P.selout(b, fish[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above, three-quarters: swimming up and away to the right, its far flank and back
  // towards us, the tail fanned out at the bottom left, the lancet window rising off its back, and
  // past its head, the song going up
  const spine = bez([
    [52, 12],
    [42, 18],
    [28, 26],
    [16, 46],
  ]);
  const radius = (t) => {
    const r = t < 0.25 ? 3 + Math.sin((t / 0.25) * Math.PI * 0.5) * 10 : 13 * (1 - ((t - 0.25) / 0.75) ** 1.3 * 0.75);
    return [r, r * 0.9];
  };
  // seen from above: more of the back's blue, the amber belly only just showing
  const top = (u, h) => (-u < -0.05 + (h - 0.5) * 0.3 ? blue : -u < 0.7 + (h - 0.5) * 0.3 ? rose : amber);
  fin(b, 16, 47, 0.75, 2.4, 17, 31, { ragged: 0.35, rays: 6, tint: blue, fork: 0.45 });
  fin(b, 34, 36, 0.6, 1.6, 8, 33, { rays: 3, tint: amber, ragged: 0.15 });
  lancet(b, 30, 19, 13, 18, 0.62);
  body(b, spine, radius, { seed: 9, pitch: 5, headEnd: 0.2, bands: top });
  fin(b, 46, 25, 0.5, 1.6, 9, 34, { rays: 3, tint: amber, ragged: 0.15 });
  // its jaw dropped open past its head, the glow inside, and the song rising out of it
  const tri = [[49, 17], [60, 8], [60, 18]];
  for (let y = 4; y < 24; y++) for (let x = 44; x < 64; x++) if (P.inPoly(x + 0.5, y + 0.5, tri)) b.pset(x, y, x < 53 ? glow : x < 56 ? amber[1] : x < 58 ? amber[0] : O);
  P.solid(b, [P.cap(48, 20, 60, 19, 3, 1.8), P.cap(60, 19, 61, 16.5, 1.7, 1.1)], fish.slice(1), { k: 0.7 });
  eye(b, 45, 12);
  song(b, 61, 9, -0.7, 2, 3);
  return P.selout(b, fish[2], O);
}

module.exports = { psalmon: front(), psalmonBack: back() };
