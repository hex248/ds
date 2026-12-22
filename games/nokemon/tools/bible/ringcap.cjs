// ringcap (#45), 96x96, head-on and a little from above: a squat little toadstool, a fat wood-blewit
// lilac cap on a short cream stem with a bulb of a foot, its face peeping out of the shade under the
// brim. round the top of its cap, a ring of pale spots set like the hours on a clock face: eleven of
// them, and a gap where the twelfth should be, the hour you lose in its ring. three buttons of its own
// sprout round its feet, the start of the ring. from behind and above, the clock is all you see.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const cap = P.hueRamp(5, { hue: 292, shift: 22, sat: 0.32, satDrop: 0.3, light: [0.14, 0.66] }).map(snap);
const stem = P.hueRamp(4, { hue: 44, shift: 34, sat: 0.18, satDrop: 0.3, light: [0.38, 0.9] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));

// ---- a small signed-distance renderer: x right, y down, z towards us, looked at from a little above
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const norm = ([x, y, z]) => {
  const l = len3(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const LIGHT = norm([-0.55, -0.65, 0.52]);

const sd = {
  sphere: (p, cx, cy, cz, r) => len3(p[0] - cx, p[1] - cy, p[2] - cz) - r,
  /** an ellipsoid, near enough */
  ell: (p, cx, cy, cz, rx, ry, rz) => {
    const x = (p[0] - cx) / rx, y = (p[1] - cy) / ry, z = (p[2] - cz) / rz;
    const k0 = len3(x, y, z), k1 = len3(x / rx, y / ry, z / rz);
    return (k0 * (k0 - 1)) / (k1 || 1e-6);
  },
  /** a tapered capsule from a (radius ra) to b (radius rb); returns its distance and t along it */
  cone: (p, a, b, ra, rb) => {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
    const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1));
    return len3(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
  },
  smin: (a, b, k) => {
    const h = clamp(0.5 + (0.5 * (b - a)) / k);
    return b + (a - b) * h - k * h * (1 - h);
  },
};

/**
 * renders `scene(p) -> distance` into a w x h buf, orthographic, tilted `tilt` radians to look down
 * on it, pivoting round (px, py). `paint(hit)` colours each hit from its world point, normal, light
 * (lit: -1..1, shadow: 0..1 from a soft shadow towards the light) and screen x, y, or returns null.
 * a dark crease is drawn on the far side wherever one surface passes in front of another.
 */
function render(w, h, { scene, paint, tilt = 0.3, pivot = [w / 2, h], crease = 3, shadows = true }) {
  const b = new P.Buf(w, h);
  const c = Math.cos(tilt), s = Math.sin(tilt);
  const toWorld = (x, y, z) => {
    const dy = y - pivot[1];
    return [x, pivot[1] + c * dy - s * z, s * dy + c * z];
  };
  const toView = (n) => [n[0], c * n[1] + s * n[2], -s * n[1] + c * n[2]];
  const L = [LIGHT[0], c * LIGHT[1] - s * LIGHT[2], s * LIGHT[1] + c * LIGHT[2]];
  const depth = new Float32Array(w * h).fill(-1e9);
  const hits = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let z = 120, hit = null, step = 0;
      for (let i = 0; i < 300 && z > -120; i++) {
        const p = toWorld(x + 0.5, y + 0.5, z);
        const d = scene(p);
        // stepped through a thin wall: back up and take a smaller step
        if (d < -0.05 && step > 0.05) {
          z += step;
          step *= 0.5;
          z -= step;
          continue;
        }
        if (d < 0.02) {
          hit = p;
          break;
        }
        step = Math.max(0.02, d * 0.8);
        z -= step;
      }
      if (!hit) continue;
      const e = 0.05;
      const n = norm([
        scene([hit[0] + e, hit[1], hit[2]]) - scene([hit[0] - e, hit[1], hit[2]]),
        scene([hit[0], hit[1] + e, hit[2]]) - scene([hit[0], hit[1] - e, hit[2]]),
        scene([hit[0], hit[1], hit[2] + e]) - scene([hit[0], hit[1], hit[2] - e]),
      ]);
      let shadow = 1;
      if (shadows) {
        let t = 0.8;
        for (let i = 0; i < 64 && t < 60; i++) {
          const d = scene([hit[0] + n[0] * 0.3 + L[0] * t, hit[1] + n[1] * 0.3 + L[1] * t, hit[2] + n[2] * 0.3 + L[2] * t]);
          shadow = Math.min(shadow, clamp((6 * d) / t));
          if (d < 0.01) break;
          t += Math.max(0.3, d);
        }
      }
      const nv = toView(n);
      depth[y * w + x] = z;
      hits.push({ x, y, p: hit, n, nv, lit: nv[0] * LIGHT[0] + nv[1] * LIGHT[1] + nv[2] * LIGHT[2], shadow });
    }
  for (const q of hits) {
    const col = paint(q);
    if (col !== null && col !== undefined) b.pset(q.x, q.y, col);
  }
  if (crease)
    for (const q of hits) {
      const z = depth[q.y * w + q.x];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = q.x + dx, yy = q.y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        if (depth[yy * w + xx] - z > crease) {
          b.pset(q.x, q.y, O);
          break;
        }
      }
    }
  return b;
}

/** light to a 0..1 tone: half lambert, darkened in shadow */
const tone = (q, { amb = 0.12, lift = 0 } = {}) => clamp(amb + (1 - amb) * (0.5 + q.lit * 0.6) * (0.35 + 0.65 * q.shadow) + lift);

// ---- the toadstool, shared with hollowcap

/** a toadstool: a stem from foot to cap (with a bulb at its foot), a dome of a cap, flat underneath */
function toadstool({ x, foot, top, r0, r1, bulb, cx, cy, crx, cry, cut }) {
  return {
    stem: (p) => sd.smin(sd.cone(p, [x, foot, 0], [x, top, 0], r0, r1), sd.ell(p, x, foot - bulb * 0.6, 0, bulb, bulb * 0.75, bulb), 3),
    cap: (p) => Math.max(sd.ell(p, cx, cy, 0, crx, cry, crx), p[1] - cut),
  };
}

/** a tiny button of a toadstool at x, z on the ground at gy: a stub and a round cap */
const button = (p, x, gy, z, r) => Math.min(sd.cone(p, [x, gy, z], [x, gy - r * 1.4, z], r * 0.45, r * 0.4), Math.max(sd.sphere(p, x, gy - r * 1.4, z, r), p[1] - (gy - r * 1.1)));

/** the clock's hub: a dark dimple on the crown */
function clockHub(p, cx, cy, crx, cry) {
  const u = (p[0] - cx) / crx, v = (p[1] - cy) / cry, w = p[2] / crx;
  return Math.acos(clamp(-v / (len3(u, v, w) || 1))) < 0.16;
}

/** the clock: spots round the crown at the hours, the twelfth (towards us) missing */
function clockSpot(p, cx, cy, crx, cry, { ring = 0.7, size = 0.12, gap = 0 } = {}) {
  const u = (p[0] - cx) / crx, v = (p[1] - cy) / cry, w = p[2] / crx;
  const az = Math.atan2(u, w);
  const pol = Math.acos(clamp(-v / (len3(u, v, w) || 1)));
  for (let k = 0; k < 12; k++) {
    if (k === gap) continue;
    const a = (k / 12) * Math.PI * 2;
    // angular distance on the sphere between the point and the spot's centre
    const cd = Math.sin(pol) * Math.sin(ring) * Math.cos(az - a) + Math.cos(pol) * Math.cos(ring);
    if (Math.acos(clamp(cd)) < size) return true;
  }
  return false;
}

function front() {
  const T = toadstool({ x: 48, foot: 86, top: 64, r0: 7.4, r1: 6, bulb: 8.8, cx: 48, cy: 65, crx: 17.5, cry: 13.5, cut: 66 });
  const buttons = [[27, 4, 3], [69, 6, 3.4], [34, 13, 2.4]];
  const parts = {
    stem: T.stem,
    cap: T.cap,
    buttons: (p) => Math.min(...buttons.map(([bx, bz, r]) => button(p, bx, 88, bz, r))),
  };
  const scene = (p) => Math.min(parts.stem(p), parts.cap(p), parts.buttons(p));
  const b = render(S, S, {
    scene,
    tilt: 0.38,
    pivot: [48, 88],
    paint: (q) => {
      const d = Object.fromEntries(Object.entries(parts).map(([k, f]) => [k, f(q.p)]));
      const m = Object.keys(d).reduce((a, k) => (d[k] < d[a] ? k : a));
      const v = tone(q);
      if (m === "cap") {
        // the flat underside: the gills, dark lilac
        if (q.n[1] > 0.7) return (Math.round(Math.atan2(q.p[0] - 48, q.p[2]) * 7) & 1) ? cap[0] : cap[1];
        if (clockSpot(q.p, 48, 65, 17.5, 13.5, { gap: 0 })) return stem[P.band(clamp(v + 0.25), 4, q.x, q.y, 0.3)];
        const i = P.band(v, 5, q.x, q.y, 0.3);
        if (clockHub(q.p, 48, 65, 17.5, 13.5)) return cap[Math.max(0, i - 2)];
        return cap[i];
      }
      if (m === "buttons" && q.p[1] < 88 - 3) return cap[1 + P.band(clamp(v + 0.15), 4, q.x, q.y, 0.3)];
      return stem[P.band(clamp(v + 0.2), 4, q.x, q.y, 0.3)];
    },
  });
  face(b, 48, 80, 4);
  return P.selout(b, cap[1], O);
}

/** two eyes in the shade under the brim, a glint in each, and a small mouth */
function face(b, x, y, gap, { tall = 4 } = {}) {
  for (const ex of [x - gap - 1, x + gap - 1]) {
    for (let k = 0; k < tall; k++) {
      b.pset(ex, y + k, O);
      b.pset(ex + 1, y + k, O);
    }
    b.pset(ex, y + 1, R.fog[2]);
  }
  b.pset(x - 1, y + tall + 1, stem[0]);
  b.pset(x, y + tall + 1, stem[0]);
}

function back() {
  // from behind and well above: the crown of the cap and the clock round it, the stem's foot below
  const T = toadstool({ x: 32, foot: 64, top: 40, r0: 7, r1: 6, bulb: 8, cx: 32, cy: 36, crx: 23, cry: 16, cut: 38 });
  const buttons = (p) => Math.min(button(p, 10, 64, -2, 3), button(p, 53, 64, -4, 3.4));
  const scene = (p) => Math.min(T.stem(p), T.cap(p), buttons(p));
  const b = render(64, 64, {
    scene,
    tilt: 0.62,
    pivot: [32, 64],
    paint: (q) => {
      const v = tone(q);
      if (buttons(q.p) < Math.min(T.cap(q.p), T.stem(q.p))) return q.p[1] < 61 ? cap[1 + P.band(clamp(v + 0.15), 4, q.x, q.y, 0.3)] : stem[P.band(v, 4, q.x, q.y, 0.3)];
      if (T.cap(q.p) < T.stem(q.p)) {
        // the gap is at the front, so from behind it shows on the far side, at the top
        if (clockSpot(q.p, 32, 36, 23, 16, { gap: 6, ring: 0.66, size: 0.12 })) return stem[P.band(clamp(v + 0.25), 4, q.x, q.y, 0.3)];
        const i = P.band(v, 5, q.x, q.y, 0.3);
        if (clockHub(q.p, 32, 36, 23, 16)) return cap[Math.max(0, i - 2)];
        return cap[i];
      }
      return stem[P.band(v, 4, q.x, q.y, 0.3)];
    },
  });
  return P.selout(b, cap[1], O);
}

module.exports = { ringcap: front(), ringcapBack: back(), cap, stem, sd, render, tone, toadstool, button, clockSpot, clockHub, face, LIGHT };
