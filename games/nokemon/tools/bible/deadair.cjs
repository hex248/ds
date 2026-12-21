// deadair (#60, never evolves), 96x96, head-on and turned a touch to its left: an old cathedral valve
// radio in dark mahogany, hovering, its cord hanging loose beneath it with the plug on the end,
// plugged into nothing. its speaker grille is a sunburst of fretwork over the cloth, and in the
// cloth is a face: two eyes like a magic-eye tuning tube, green with a dark wedge, and a mouth
// glowing between the slats. the dial's needle sits between two stations, and pale broken arcs
// of whisper come off it on both sides. from behind, the open back: the valves, lit.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const wood = P.hueRamp(5, { hue: 12, shift: 16, sat: 0.42, satDrop: 0.3, light: [0.1, 0.5] }).map(snap);
const glow = P.hueRamp(4, { hue: 140, shift: 25, sat: 0.55, satDrop: 0.3, light: [0.1, 0.72] }).map(snap);
const amber = [R.lantern[2], R.lantern[4]];
const ivory = [R.bone[2], R.bone[4]];
const clamp = (v) => Math.max(0, Math.min(1, v));

function fill(b, x0, y0, x1, y1, test, colour) {
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++)
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) if (test(x, y)) b.pset(x, y, colour(x, y));
}

/** the cabinet's face: straight sides, a round-arched top, the plinth a little wider at the foot */
function cabinetShape({ cx, top, bot, hw, arch }) {
  const ys = top + arch;
  const inside = (x, y) => {
    const u = x + 0.5 - cx, v = y + 0.5;
    if (v > bot || v < top) return false;
    const w = v > bot - 4 ? hw + 1.5 : hw;
    if (v >= ys) return Math.abs(u) <= w;
    return (u / hw) ** 2 + ((v - ys) / arch) ** 2 <= 1;
  };
  const normal = (x, y) => {
    const u = x + 0.5 - cx, v = y + 0.5;
    if (v >= ys) return v > bot - 1 ? [0, 1] : [Math.sign(u), 0];
    const nx = u / hw ** 2, ny = (v - ys) / arch ** 2, l = Math.hypot(nx, ny) || 1;
    return [nx / l, ny / l];
  };
  return { inside, normal };
}

/** the cabinet: its depth stepped back along (ex, ey) under the face, the tops lit, the sides dark */
function cabinet(b, shape, { ex, ey, depth }) {
  const { inside, normal } = shape;
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      if (inside(x, y)) continue;
      for (let d = 0.5; d <= depth; d += 0.5) {
        const sx = Math.round(x - ex * d), sy = Math.round(y - ey * d);
        if (!inside(sx, sy)) continue;
        const [nx, ny] = normal(sx, sy);
        const lit = -0.62 * nx - 0.78 * ny;
        let i = lit > 0.55 ? 3 : lit > 0.1 ? 2 : lit > -0.5 ? 1 : 0;
        if (d > depth - 1) i = Math.max(0, i - 1);
        b.pset(x, y, wood[i]);
        break;
      }
    }
}

/** the face: mahogany with a little grain, bevelled lit on its top-left edges and dark on the others */
function face(b, { inside }, x0, y0, x1, y1, seed) {
  const near = (x, y, dx, dy) => !inside(x + dx, y + dy);
  fill(b, x0, y0, x1, y1, inside, (x, y) => {
    if (near(x, y, -1, 0) || near(x, y, 0, -1) || near(x, y, -1, -1)) return wood[3];
    if (near(x, y, 1, 0) || near(x, y, 0, 1)) return wood[1];
    const g = P.noise(x * 0.9, y * 0.09, seed) - 0.5;
    const v = 0.55 - (x - x0) / (x1 - x0) * 0.3 - (y - y0) / (y1 - y0) * 0.25 + g * 0.45;
    return wood[1 + P.band(clamp(v), 3, x, y, 0.25)];
  });
}

/** a magic-eye tuning tube for an eye: a green ring lit from within, a dark wedge cut into it */
function magicEye(b, x, y, r, tilt) {
  fill(b, x - r - 1, y - r - 1, x + r + 1, y + r + 1, (px, py) => Math.hypot(px - x, py - y) <= r + 0.3, (px, py) => {
    const d = Math.hypot(px - x, py - y), a = Math.atan2(py - y, px - x);
    if (d > r - 0.7) return glow[1];
    if (Math.abs(((a - tilt + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.5) return O;
    if (d < 1.2) return O;
    return d < r * 0.6 ? glow[3] : glow[2];
  });
}

/** the grille: a sunburst of fretwork over the cloth, a face glowing through it */
function grille(b, { cx, top, hw, h, eyes = true }) {
  const ys = top + hw;
  const inArch = (x, y) => {
    const u = x + 0.5 - cx, v = y + 0.5;
    if (v > top + h || v < top) return false;
    return v >= ys ? Math.abs(u) <= hw : (u / hw) ** 2 + ((v - ys) / hw) ** 2 <= 1;
  };
  const hub = [cx, top + h + 3];
  const mouth = [cx, top + h - 7];
  fill(b, cx - hw - 2, top - 1, cx + hw + 2, top + h + 1, (x, y) => inArch(x, y) || inArch(x - 1, y) || inArch(x, y - 1) || inArch(x + 1, y) || inArch(x, y + 1), (x, y) => {
    // the moulding round it: a dark groove, lit on its lower right where the frame turns to the light
    if (!inArch(x, y)) return inArch(x - 1, y - 1) || inArch(x - 1, y) || inArch(x, y - 1) ? wood[3] : wood[0];
    const a = Math.atan2(y + 0.5 - hub[1], x + 0.5 - hub[0]);
    const slat = ((a + Math.PI) / (Math.PI / 13)) % 1;
    // the glow in the cloth, round the eyes and the mouth
    const m = Math.hypot((x - mouth[0]) / 6.5, (y - mouth[1]) / 3.6);
    let lum = Math.max(0, 1.4 - m) * 0.9;
    if (eyes) for (const s of [-1, 1]) lum = Math.max(lum, 1.15 - Math.hypot(x - cx - s * 6.5, y - top - 11) / 6.5);
    if (slat < 0.38) {
      if (m < 1) return slat < 0.19 ? wood[1] : wood[0];
      return slat < 0.19 ? wood[2] : wood[1];
    }
    if (m < 1) return m < 0.55 ? glow[3] : glow[2];
    return lum > 0.55 ? glow[1] : P.band(clamp(lum * 1.6), 2, x, y, 0.3) ? glow[1] : glow[0];
  });
  if (eyes) {
    magicEye(b, cx - 6.5, top + 11, 3.8, -Math.PI / 2 - 0.25);
    magicEye(b, cx + 6.5, top + 11, 3.8, -Math.PI / 2 + 0.25);
  }
}

/** the dial: a little arched window, amber, ticks round it and the needle between two stations */
function dial(b, cx, cy, rx, ry) {
  fill(b, cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + 1, (x, y) => y <= cy && ((x + 0.5 - cx) / (rx + 1)) ** 2 + ((y + 0.5 - cy) / (ry + 1)) ** 2 <= 1, (x, y) => {
    const e = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    if (e > 1 || y === cy) return wood[0];
    if (e > 0.55 && (x - cx) % 2 === 0) return wood[1];
    return y < cy - ry * 0.45 ? amber[1] : amber[0];
  });
  for (let k = 0; k < ry; k++) b.pset(Math.round(cx + 1 + k * 0.55), cy - 1 - k, O);
}

/** a knob: ivory, lit from the top left, a pointer notch */
function knob(b, x, y, r = 2.4) {
  fill(b, x - r, y - r, x + r, y + r, (px, py) => Math.hypot(px - x, py - y) <= r, (px, py) => (px - x + py - y < -0.5 ? ivory[1] : px - x + py - y < 1.5 ? ivory[0] : wood[1]));
  b.pset(Math.round(x), Math.round(y - r + 1), wood[0]);
}

/** the cord, fabric-wrapped, hanging in a slack loop to the plug: a squat bakelite block, two prongs */
function cord(b, pts, plug) {
  const prims = [];
  for (let i = 0; i < pts.length - 1; i++) prims.push(P.cap(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 1.3, 1.3));
  P.solid(b, prims, [wood[1], wood[2], wood[3]], { k: 0.6 });
  if (!plug) return;
  const [x, y] = plug;
  P.solid(b, [P.ell(x, y, 3.2, 2.8), P.cap(x, y - 3, x, y + 1, 2.6, 2.6)], [O, wood[0], wood[1], wood[2]], { k: 1 });
  for (const dx of [-1.5, 1.5])
    for (let k = 0; k < 4; k++) b.pset(Math.round(x + dx), y + 3 + k, k < 2 ? ivory[1] : ivory[0]);
}

/** whispers: broken arcs off the grille, each a little fainter as it goes */
function whispers(b, cx, cy, side, radii, spread = 0.6) {
  for (const [n, r] of radii.entries())
    for (let a = -spread; a <= spread; a += 0.5 / r) {
      const x = Math.round(cx + side * Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * 1.1);
      if (P.hash(Math.round(a * r * 0.6), n, 17 + side) < 0.28 + n * 0.12) continue;
      if (b.get(x, y) >>> 24) continue;
      b.pset(x, y, n === 0 ? glow[2] : glow[1]);
    }
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 44, top = 30, bot = 84, hw = 24;
  const shape = cabinetShape({ cx, top, bot, hw, arch: 21 });
  // the cord first, out of the back in a slack loop, the plug hanging off the end of it
  cord(b, [[cx + 29, bot - 9], [cx + 35, bot - 4], [cx + 40, bot - 10], [cx + 44, bot - 7]], [cx + 44, bot - 5]);
  cabinet(b, shape, { ex: 1, ey: -0.45, depth: 8 });
  face(b, shape, cx - hw - 2, top, cx + hw + 2, bot, 5);
  // the plinth's moulding across the foot
  for (let x = cx - hw - 1; x <= cx + hw + 1; x++) b.pset(x, bot - 4, wood[0]);
  grille(b, { cx, top: top + 5, hw: 17, h: 30 });
  dial(b, cx, top + 43, 7, 4);
  knob(b, cx - 15, top + 44, 2.6);
  knob(b, cx + 15, top + 44, 2.6);
  knob(b, cx, top + 48, 1.8);
  // what it's saying, off both sides of the cabinet, unlined so it stays faint
  const out = P.selout(b, wood[2], O);
  whispers(out, cx + 1, top + 24, -1, [30, 34], 0.55);
  whispers(out, cx + 9, top + 20, 1, [31, 35], 0.4);
  return out;
}

function back() {
  const b = new P.Buf(64, 64);
  const cx = 31, top = 14, bot = 64, hw = 22;
  const shape = cabinetShape({ cx, top, bot, hw, arch: 21 });
  // from behind and above: the top of the cabinet lit, its back open on the chassis
  cabinet(b, shape, { ex: 0.35, ey: -0.9, depth: 7 });
  face(b, shape, cx - hw - 2, top, cx + hw + 2, bot, 9);
  // the open back: the dark inside, the chassis across it, the valves stood up and lit, the speaker's
  // magnet round and dark behind them
  const inner = cabinetShape({ cx, top: top + 4, bot: bot - 10, hw: hw - 4, arch: 15 });
  fill(b, 0, 0, 63, 63, inner.inside, (x, y) => (y > bot - 17 ? (y === bot - 17 ? wood[3] : wood[2]) : P.band(clamp((y - top) / 40), 2, x, y, 0.3) ? O : glow[0]));
  // the speaker's back: a pressed cone in its rim, the magnet in the middle
  fill(b, cx - 9, top + 6, cx + 9, top + 24, (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - top - 15) <= 8.5, (x, y) => {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - top - 15), lit = cx - x + top + 15 - y;
    if (d > 7.3) return lit > 0 ? wood[2] : wood[0];
    if (d < 3) return d < 2 && lit > 0 ? wood[2] : wood[1];
    return lit < 0 ? wood[1] : wood[0];
  });
  // the valves, dark glass with their filaments lit amber, a glint down each one's left
  for (const [x, h, r] of [[cx - 12, 13, 3], [cx - 4, 17, 3.6], [cx + 5, 15, 3.3], [cx + 12, 11, 2.8]]) {
    const y0 = bot - 17;
    // an old globe valve: a narrow neck on its base, swelling into a bulb, a nipple of glass on top
    const half = (py) => {
      const t = (y0 - py) / h;
      return t < 0.15 ? r * 0.75 : r * Math.cbrt(Math.max(0, 1 - Math.abs((t - 0.52) / 0.5) ** 2.6));
    };
    fill(b, x - r - 1, y0 - h, x + r + 1, y0, (px, py) => Math.abs(px + 0.5 - x) <= half(py) + 0.2, (px, py) => {
      const u = (px + 0.5 - x) / Math.max(1, half(py)), t = (y0 - py) / h;
      if (py >= y0 - 1) return wood[0];
      // the silvered getter flashed over the top of the glass
      if (t > 0.8) return u < -0.1 && t < 0.95 ? ivory[1] : ivory[0];
      if (Math.abs(u) > 0.62) return u < 0 ? glow[2] : glow[1];
      if (Math.abs(u) < 0.34 && t > 0.2 && t < 0.72) return t > 0.45 ? amber[1] : amber[0];
      return t < 0.3 || t > 0.66 ? glow[1] : glow[0];
    });
  }
  // the back panel, a strip of hardboard over the foot, punched with holes
  fill(b, cx - hw + 2, bot - 12, cx + hw - 2, bot - 4, () => true, (x, y) => (y === bot - 12 ? wood[4] : (x + y * 2) % 4 === 0 && y % 2 === 0 ? wood[1] : wood[3]));
  cord(b, [[cx + 10, bot - 8], [cx + 20, bot - 4], [cx + 27, bot + 2]]);
  return P.selout(b, wood[2], O);
}

module.exports = { deadair: front(), deadairBack: back() };
