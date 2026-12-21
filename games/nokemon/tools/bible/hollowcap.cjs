// hollowcap (#46, ringcap's evolution), 96x96, head-on and from a little above: a tall pale toadstool,
// the cream of ringcap's stem grown up into a tall bell of a cap, flushed with ringcap's lilac at its
// brim, a ring like a collar round its stem, the same small eyes in the shade under the brim. its cap is
// hollow, open at the crown like an ear trumpet, and down in the dark of it pale rings go on and on
// down, an echo that never quite stops. round its foot its own small toadstools stand in a ring, eleven
// of them, with a gap where the twelfth should be, facing you. from behind and above, the open crown.
const { P, RAMPS: R } = require("./palette.cjs");
const { cap, stem, sd, render, tone, button, face } = require("./ringcap.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** the collar on the stem: a thin skirt hanging from y0, flaring from r0 to r1 down to y1, its hem ragged */
const skirt = (p, x, y0, y1, r0, r1) => {
  const r = Math.hypot(p[0] - x, p[2]);
  const hem = y1 + (P.noise(Math.atan2(p[0] - x, p[2]) * 3 + 10, 0, 4) - 0.5) * 2;
  const t = clamp((p[1] - y0) / (y1 - y0));
  return Math.max(Math.abs(r - (r0 + (r1 - r0) * Math.sqrt(t))) - 0.8, y0 - p[1], p[1] - hem);
};

/**
 * the whole toadstool, centred on x with its foot on gy, h tall: a funnel of a cap on a tall stem, hollow
 * down into the stem, and the ring of small ones laid out round it on an ellipse rx across and rz deep,
 * the gap at hour `gap` (0 is towards us). the parts by name, so paint can tell them apart
 */
function hollowcap({ x, gy, h, rx, rz, gap = 0, lean = 0.1, fh = 15, rt = 16 }) {
  const top = gy - h;
  const rb = 4;
  const base = top + fh;
  const ring = [];
  for (let k = 0; k < 12; k++) {
    if (k === gap) continue;
    const a = ((k + 0.25) / 12) * Math.PI * 2;
    ring.push([x + Math.sin(a) * rx, gy, Math.cos(a) * rz, 2.6 + ((k * 7) % 5) * 0.3]);
  }
  // the funnel leans its mouth towards us, tipped about the top of the stem
  const lc = Math.cos(-lean), ls = Math.sin(-lean);
  const local = (p) => {
    const dy = p[1] - base, dz = p[2];
    return [p[0], base + lc * dy + ls * dz, -ls * dy + lc * dz];
  };
  // the funnel's radius at height u (0 at the stem, fh at the rim): a trumpet's flare
  const f = (u) => rb + (rt - rb) * Math.pow(clamp(u / fh), 1.7);
  const funnel = (q) => {
    const u = base - q[1], r = Math.hypot(q[0] - x, q[2]);
    const slope = (f(u + 0.2) - f(u - 0.2)) / 0.4;
    const side = Math.abs((r - f(u)) / Math.sqrt(1 + slope * slope)) - 1.4;
    return Math.max(side, -u - 1, u - fh);
  };
  const well = (p) => Math.hypot(p[0] - x, p[2]) - 2.6;
  return {
    top,
    base,
    fh,
    gap,
    gy,
    local,
    parts: {
      stem: (p) => Math.max(sd.smin(sd.cone(p, [x, gy - 2, 0], [x, base, 0], 5.6, 4.4), sd.ell(p, x, gy - 4, 0, 7.5, 5, 7.5), 3), p[1] < base + 3 ? -well(p) : -1e9, base - 0.5 - p[1]),
      collar: (p) => skirt(p, x, base + 11, base + 18, 4.4, 7.4),
      cap: (p) => funnel(local(p)),
      ring: (p) => Math.min(...ring.map(([bx, by, bz, r]) => button(p, bx, by, bz, r))),
    },
    // which side of the funnel's wall a point is on: its surface faces in towards the axis
    inside: (p, n) => {
      const q = local(p);
      return n[0] * (q[0] - x) + (-ls * n[1] + lc * n[2]) * q[2] < 0 && Math.hypot(q[0] - x, q[2]) < f(base - q[1]);
    },
    // the well down the stem under the funnel's throat
    inWell: (p) => well(p) < 0.4 && p[1] < base + 4,
  };
}

function paintWith(H, { x }) {
  return (q) => {
    const d = Object.fromEntries(Object.entries(H.parts).map(([k, f]) => [k, f(q.p)]));
    const m = Object.keys(d).reduce((a, k) => (d[k] < d[a] ? k : a));
    const v = tone(q);
    if ((m === "cap" && H.inside(q.p, q.n)) || H.inWell(q.p)) {
      // inside: lit lilac at the lip going down into the dark, and pale rings going down it, an
      // echo that doesn't stop
      const depth = H.local(q.p)[1] - H.top;
      if (depth < 1.6) return stem[P.band(clamp(v + 0.1), 4, q.x, q.y, 0.3)];
      const k = (depth - 1.6) % 3.6;
      if (depth < 20 && k < 1) return depth < 8 ? cap[3] : depth < 14 ? cap[2] : cap[1];
      const dark = clamp(1 - depth / 12) * (0.4 + v * 0.8);
      return dark > 0.6 ? cap[2] : dark > 0.32 ? cap[1] : dark > 0.12 ? cap[0] : O;
    }
    if (m === "cap") {
      const l = H.local(q.p);
      // pale on its lip, flushed lilac down the outside, the gills running down into the stem
      const u = H.base - l[1];
      // the hours round its lip, lilac on the pale, the twelfth missing
      if (u > H.fh - 2.6) {
        const az = Math.atan2(l[0] - x, l[2]);
        for (let k = 0; k < 12; k++) {
          if (k === H.gap) continue;
          const da = Math.abs(((az - (k / 12) * Math.PI * 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (da < 0.09) return cap[Math.min(3, 1 + P.band(v, 3, q.x, q.y, 0.3))];
        }
      }
      const gill = Math.round(Math.atan2(l[0] - x, l[2]) * 9) & 1;
      if (u < 5 && q.n[1] > -0.1) return gill ? cap[P.band(v, 3, q.x, q.y, 0.3)] : cap[Math.min(4, P.band(v, 3, q.x, q.y, 0.3) + 1)];
      return stem[P.band(clamp(v + 0.12), 4, q.x, q.y, 0.3)];
    }
    if (m === "ring") return q.p[1] < H.gy - 2.8 ? cap[1 + P.band(clamp(v + 0.15), 4, q.x, q.y, 0.3)] : stem[P.band(v, 4, q.x, q.y, 0.3)];
    // the skirt, pale, its inside in shadow and its hem flushed lilac
    if (m === "collar") return q.n[2] < -0.2 ? stem[0] : q.p[1] > H.base + 16 ? cap[2] : stem[P.band(clamp(v + 0.1), 4, q.x, q.y, 0.3)];
    return stem[P.band(clamp(v + 0.2 + (q.p[1] < H.base + 9 ? 0.12 : 0)), 4, q.x, q.y, 0.3)];
  };
}

function front() {
  const H = hollowcap({ x: 48, gy: 86, h: 54, rx: 34, rz: 10 });
  const scene = (p) => Math.min(...Object.values(H.parts).map((f) => f(p)));
  const b = render(S, S, { scene, tilt: 0.42, pivot: [48, 86], paint: paintWith(H, { x: 48 }) });
  face(b, 48, 54, 3);
  return P.selout(b, cap[1], O);
}

function back() {
  const H = hollowcap({ x: 32, gy: 78, h: 58, rx: 30, rz: 14, gap: 6, lean: 0, fh: 18, rt: 23 });
  const scene = (p) => Math.min(...Object.values(H.parts).map((f) => f(p)));
  const b = render(64, 64, { scene, tilt: 0.85, pivot: [32, 78], paint: paintWith(H, { x: 32 }) });
  return P.selout(b, cap[1], O);
}

module.exports = { hollowcap: front(), hollowcapBack: back() };
