// coilet (#53), 96x96, side on and turned a little towards us: a small ammonite in a coiled shell of
// fossil stone, chalky and ribbed, banded with old rust and cracked where the cliff let it go, a few
// flakes still crumbling off its back. out of the mouth of the shell it peeps: a soft mauve hood, one
// big, heavy-lidded, sea-green eye with a bar for a pupil (older than the sea, and it looks it), and
// a fringe of short tentacles feeling at the ground.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const stone = P.hueRamp(5, { hue: 34, shift: 22, sat: 0.2, satDrop: 0.3, light: [0.16, 0.8] }).map(snap);
const rust = P.hueRamp(2, { hue: 16, shift: 10, sat: 0.36, satDrop: 0.1, light: [0.3, 0.46] }).map(snap);
const flesh = P.hueRamp(4, { hue: 338, shift: 22, sat: 0.26, satDrop: 0.25, light: [0.2, 0.66] }).map(snap);
const iris = P.hueRamp(2, { hue: 150, shift: 12, sat: 0.34, satDrop: 0.1, light: [0.36, 0.6] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const LIGHT = norm([-0.55, -0.65, 0.52]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** rotate a point (x right, y down, z towards us): spin in the shell's plane, then yaw, then pitch */
function rotor({ spin = 0, yaw = 0, pitch = 0 }) {
  const cs = Math.cos(spin), ss = Math.sin(spin), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return ([x, y, z]) => {
    const x1 = x * cs - y * ss, y1 = x * ss + y * cs;
    const x2 = x1 * cy + z * sy, z2 = -x1 * sy + z * cy;
    return [x2, y1 * cp - z2 * sp, y1 * sp + z2 * cp];
  };
}

/**
 * a coiled shell, splatted point by point with a depth buffer: a tube wound in a logarithmic spiral
 * in its own plane, each whorl `ratio` the size of the next, `turns` of them, ending at the mouth
 * (radius r0 from the centre) at the bottom, opening towards the viewer's left. its cross-section is
 * squashed sideways by `flat`. `ribs` per turn ridge it across. `paint` colours each point from
 * {a (0 at the mouth, growing inwards in turns), th, ph, lit, out, x, y}; `marks` are
 * [a, ph, colour(pixel, q)] stamped afterwards where they face us and nothing covers them. returns
 * the depth buffer and where the mouth is on screen.
 */
function shell(b, { cx, cy, r0, turns = 3.2, ratio = 0.5, flat = 0.72, ribs = 20, rib = 0.35, view, paint, marks = [], seamDepth = 2.5, seamColour = stone[0] }) {
  const rot = rotor(view);
  const k = -Math.log(ratio) / (Math.PI * 2);
  const q = ((1 - ratio) / (1 + ratio)) * 1.08;
  const end = Math.PI / 2;
  const depth = new Float32Array(b.w * b.h).fill(-1e9);
  const at = (a, ph) => {
    const th = end - a * Math.PI * 2;
    const R0 = r0 * Math.exp(-k * a * Math.PI * 2);
    const rho = R0 * q;
    const rad = [Math.cos(th), Math.sin(th), 0];
    // the tube grows towards the mouth, so its tangent points along decreasing a
    const tan = [-Math.sin(th), Math.cos(th), 0];
    const p = [rad[0] * (R0 + rho * Math.cos(ph)), rad[1] * (R0 + rho * Math.cos(ph)), rho * flat * Math.sin(ph)];
    let n = [rad[0] * Math.cos(ph), rad[1] * Math.cos(ph), Math.sin(ph) / flat];
    // ribs: ridges across the tube, strongest on the outer flank
    const wave = Math.sin(th * ribs) * rib * (0.4 + 0.6 * Math.max(0, Math.cos(ph)));
    n = norm([n[0] + tan[0] * wave, n[1] + tan[1] * wave, n[2]]);
    const P3 = rot(p), N3 = rot(n);
    return { x: Math.round(cx + P3[0]), y: Math.round(cy + P3[1]), z: P3[2], n: N3, lit: dot(N3, LIGHT), th, rho };
  };
  for (let a = 0; a <= turns; ) {
    const R0 = r0 * Math.exp(-k * a * Math.PI * 2);
    const rho = R0 * q;
    const steps = Math.max(24, Math.ceil(rho * Math.PI * 2 * 3));
    for (let i = 0; i < steps; i++) {
      const ph = (i / steps) * Math.PI * 2;
      const s = at(a, ph);
      if (s.x < 0 || s.y < 0 || s.x >= b.w || s.y >= b.h) continue;
      const j = s.y * b.w + s.x;
      if (s.z <= depth[j]) continue;
      depth[j] = s.z;
      const c = paint({ a, th: s.th, ph, lit: s.lit, out: s.n[2] >= -0.05, x: s.x, y: s.y });
      if (c !== null) b.pset(s.x, s.y, c);
    }
    a += 0.25 / ((R0 + rho) * Math.PI * 2);
  }
  for (const [a, ph, colour] of marks) {
    const s = at(a, ph);
    if (s.x < 0 || s.y < 0 || s.x >= b.w || s.y >= b.h || s.n[2] < 0.1) continue;
    if (depth[s.y * b.w + s.x] - s.z > 0.8) continue;
    const c = colour(b.get(s.x, s.y), s);
    if (c !== null) b.pset(s.x, s.y, c);
  }
  // a dark seam where one whorl lies over the next, so the coil reads
  const seam = [];
  for (let y = 1; y < b.h - 1; y++)
    for (let x = 1; x < b.w - 1; x++) {
      const d = depth[y * b.w + x];
      if (d < -1e8) continue;
      for (const [dx, dy] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
        const e = depth[(y + dy) * b.w + x + dx];
        if (e > -1e8 && e - d > seamDepth) {
          seam.push([x, y]);
          break;
        }
      }
    }
  for (const [x, y] of seam) if (b.get(x, y) !== O) b.pset(x, y, seamColour);
  const mouth = rot([0, r0, 0]);
  return { depth, mouth: [cx + mouth[0], cy + mouth[1]], rho: r0 * q, at };
}

/** fossil stone: lit from the top left, banded with rust every so often, the inside of the mouth dark */
function stonePaint({ bands = 0.18, seed = 5 } = {}) {
  return ({ a, lit, out, x, y }) => {
    if (!out) return a < 0.02 ? stone[1] : O;
    const v = clamp(0.38 + lit * 0.7 + (P.noise(x * 0.4, y * 0.4, seed) - 0.5) * 0.14);
    const i = P.band(v, 5, x, y, 0.3);
    // the lip of the mouth, a raised pale rim
    if (a < 0.015) return stone[Math.min(4, i + 1)];
    const band = (a / bands) % 1;
    if (a > 0.06 && band < 0.12) return i >= 3 ? rust[1] : rust[0];
    return stone[i];
  };
}

/** the shell's rim arching over whatever peeps out of its mouth, from angle a0 to a1 */
function lip(b, x, y, rx, ry, a0, a1, w = 1.6) {
  for (let a = a0; a <= a1; a += 0.02)
    for (let t = 0; t < w; t += 0.5) {
      const px = Math.round(x + Math.cos(a) * (rx + t)), py = Math.round(y + Math.sin(a) * (ry + t));
      b.pset(px, py, t < 0.6 ? stone[0] : a < (a0 + a1) / 2 + 0.3 ? stone[4] : stone[2]);
    }
}

/** cracks: a jagged dark line wandering across the stone from (x, y) */
function crack(b, x, y, steps, seed, dir = 1) {
  const rng = P.rng(seed);
  let px = x, py = y;
  for (let k = 0; k < steps; k++) {
    const c = b.get(Math.round(px), Math.round(py));
    if (!(c >>> 24) || c === O) return;
    b.pset(Math.round(px), Math.round(py), stone[0]);
    if (k > 0 && rng() > 0.6) b.pset(Math.round(px) + 1, Math.round(py), stone[1]);
    px += dir * (0.5 + rng() * 0.7);
    py += rng() * 1.6 - 0.5;
  }
}

/** a tapering soft tube through [x, y, r] points, shaded on the flesh ramp, suckers optional */
function tentacle(b, pts, { suckers = false, ramp = flesh } = {}) {
  const prims = [];
  for (let i = 0; i < pts.length - 1; i++) prims.push(P.cap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2]));
  P.solid(b, prims, ramp, { k: 0.7, ambient: 0.3 });
  if (!suckers) return;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y, r] = pts[i];
    if (r < 1.4) continue;
    const [nx, ny] = pts[i + 1];
    const dx = nx - x, dy = ny - y, l = Math.hypot(dx, dy) || 1;
    // on the underside of the curl
    b.pset(Math.round(x + (dy / l) * r * 0.5), Math.round(y - (dx / l) * r * 0.5), ramp[3]);
  }
}

/**
 * the eye: a big round glassy eye, sea green, a wide bar of a pupil across it and a glint, under a
 * heavy drooping lid. lid is how far down the lid hangs, 0..1
 */
function eye(b, ex, ey, r, { lid = 0.35, ramp = flesh } = {}) {
  const lidY = ey - r + r * 2 * lid;
  for (let y = Math.floor(ey - r - 2); y <= ey + r + 2; y++)
    for (let x = Math.floor(ex - r - 2); x <= ex + r + 2; x++) {
      const d = Math.hypot(x - ex, y - ey);
      if (d > r + 1.2) continue;
      // the socket's swell: lit above, a dark crease below
      if (d > r) {
        b.pset(x, y, y < ey - 1 ? ramp[3] : y > ey + 1 ? ramp[0] : ramp[1]);
        continue;
      }
      if (y < lidY) {
        b.pset(x, y, y >= lidY - 1 ? ramp[0] : y < ey - r + 1.2 ? ramp[3] : ramp[2]);
        continue;
      }
      const px = (x - ex) / (r * 0.62), py = (y - (ey + 0.4)) / (r * 0.3);
      if (px * px + py * py <= 1) {
        b.pset(x, y, O);
        continue;
      }
      b.pset(x, y, y < lidY + 1 || d > r - 0.8 || x - ex > r * 0.45 ? iris[0] : iris[1]);
    }
  b.pset(Math.round(ex - r * 0.5), Math.round(lidY + 1), stone[4]);
}

function front() {
  const b = new P.Buf(S, S);
  const { mouth, rho } = shell(b, {
    cx: 52,
    cy: 60,
    r0: 15,
    turns: 3.6,
    ratio: 0.42,
    ribs: 14,
    rib: 0.55,
    view: { spin: 0.12, yaw: 0.3, pitch: -0.1 },
    paint: stonePaint(),
  });
  // cracks where the cliff let it go, and a chip broken off its back
  crack(b, 60, 46, 9, 3);
  crack(b, 66, 63, 7, 8, -1);
  const [mx, my] = mouth;
  // the back tentacles, tucked up under the lip
  tentacle(b, [[mx + 1, my + 4, 2], [mx + 4, my + 9, 1.6], [mx + 7, my + 11, 1.1], [mx + 8, my + 9, 0.7]]);
  // the hood, filling the mouth of the shell, the eye peeping out from under it
  P.solid(b, [P.ell(mx - 2, my - 1, rho * 1.05, rho * 0.95, -0.3), P.ell(mx - 3, my + 3, rho * 0.85, rho * 0.7)], flesh, { k: 1.4, ambient: 0.3 });
  lip(b, mx - 1, my, rho + 0.6, rho + 0.2, Math.PI * 1.02, Math.PI * 1.62);
  eye(b, mx - 4, my - 1, 4, { lid: 0.3 });
  // the near tentacles, short, feeling at the ground
  tentacle(b, [[mx - 7, my + 4, 2.2], [mx - 11, my + 8, 1.8], [mx - 12, my + 12, 1.3], [mx - 10, my + 13, 0.8]], { suckers: true });
  tentacle(b, [[mx - 4, my + 6, 2.3], [mx - 6, my + 11, 1.8], [mx - 4, my + 14, 1.2], [mx - 2, my + 13, 0.7]], { suckers: true });
  tentacle(b, [[mx - 1, my + 6, 2], [mx, my + 11, 1.6], [mx + 3, my + 13, 1], [mx + 4, my + 12, 0.7]], { suckers: true });
  return P.selout(b, stone[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the other flank of the coil, the mouth turned away down the screen, the
  // hood bulging out past its lip with an eye on its side, the tentacles splayed under it
  tentacle(b, [[40, 50, 2.4], [46, 54, 2], [47, 59, 1.4], [44, 60, 0.9]], { suckers: true });
  tentacle(b, [[34, 53, 2.4], [33, 59, 1.8], [36, 62, 1.1], [38, 60, 0.7]], { suckers: true });
  tentacle(b, [[28, 51, 2.2], [23, 55, 1.8], [22, 60, 1.2], [25, 61, 0.8]], { suckers: true });
  P.solid(b, [P.ell(36, 46, 9, 7.5)], flesh, { k: 1.4, ambient: 0.3 });
  eye(b, 44, 46, 2.6, { lid: 0.4 });
  shell(b, {
    cx: 32,
    cy: 28,
    r0: 18,
    turns: 3.6,
    ratio: 0.42,
    ribs: 14,
    rib: 0.55,
    view: { spin: -0.2, yaw: Math.PI + 0.45, pitch: 0.45 },
    paint: stonePaint({ seed: 9 }),
  });
  crack(b, 30, 10, 10, 4);
  crack(b, 46, 30, 8, 6);
  return P.selout(b, stone[1], O);
}

module.exports = { coilet: front(), coiletBack: back(), lip, stone, rust, flesh, iris, shell, stonePaint, crack, tentacle, eye, rotor };
