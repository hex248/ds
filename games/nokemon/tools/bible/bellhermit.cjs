// bellhermit (#16, shellmit's evolution), 96x96, head-on and a little from below: a big hermit crab
// wearing the drowned chapel's bell, the same old brass as shellmit's thimble, streaked green with
// verdigris down from its crown and crusted with barnacles round its lip. the bell is tipped up at
// the front, so the dark inside shows, the clapper swung over mid-ring with nobody touching it.
// under the lip, the same eyes on stalks, legs splayed wide, and the one claw still far too big.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { brass, crab, lathe, leg, claw, eye } = require("./shellmit.cjs");
const S = 96;
const O = R.outline[0];

const verd = P.hueRamp(3, { hue: 170, shift: 15, sat: 0.34, satDrop: 0.2, light: [0.24, 0.52] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** the bell's profile from its lip (t = 0) to its crown: a flared sound bow, a long waist, a round shoulder */
const BELL = { len: 32, shoulder: 27 };
const bellRadius = (r0) => (t) => {
  const r = (r0 * (0.5 + 0.5 * Math.exp(-t / 5.5)) - t * 0.06) * (t < 1.5 ? 1.03 : 1);
  if (t <= BELL.shoulder) return r;
  const q = (t - BELL.shoulder) / (BELL.len - BELL.shoulder);
  return r * Math.sqrt(Math.max(0, 1 - q ** 4));
};

/** the brass, banded with raised mouldings, streaked with verdigris running down from the crown and the bands */
function bellPaint(seed) {
  const rng = P.rng(seed);
  // each streak: where round the bell, how wide, where it starts and how far it runs down
  const streaks = Array.from({ length: 14 }, () => ({ th: rng() * Math.PI * 2, w: 0.05 + rng() * 0.07, top: rng() > 0.4 ? BELL.len : 24, run: 6 + rng() * 14 }));
  return ({ t, th, lit, out, x, y }) => {
    if (!out) return t < 0.8 ? brass[2] : t < 3.5 ? brass[0] : O;
    const v = clamp(0.4 + lit * 0.7 + (lit > 0.66 ? 0.3 : 0) - (lit > 0.4 && lit < 0.5 ? 0.12 : 0));
    let i = P.band(v, 5, x, y, 0.08);
    if (t < 1.5 || Math.abs(t - 5) < 0.5 || Math.abs(t - 23.5) < 0.5 || Math.abs(t - 25.5) < 0.4) i = Math.min(4, i + 1);
    else if (t < 2.3 || Math.abs(t - 6) < 0.5 || Math.abs(t - 24.5) < 0.5) i = Math.max(0, i - 1);
    const green = verd[Math.min(2, Math.max(0, i - 2))];
    if (t > BELL.shoulder + 1 && P.noise(x * 0.5, y * 0.5, seed + 2) > 0.4) return green;
    for (const s of streaks) {
      const d = Math.abs(((th - s.th + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      const k = (s.top - t) / s.run;
      if (t <= s.top && k < 1 && d < s.w * (1 - k * 0.7)) return green;
    }
    return brass[i];
  };
}

/** barnacles round the lip, in a few clusters: little pale cones with a dark hole */
function barnacles(b, seed, n = 24) {
  const rng = P.rng(seed);
  const clusters = Array.from({ length: 5 }, () => [2.6 + rng() * 3, rng() * Math.PI * 2]);
  const out = [];
  for (let k = 0; k < n; k++) {
    const [ct, cth] = clusters[k % clusters.length];
    const big = rng() > 0.5;
    out.push([
      ct + (rng() - 0.5) * 4,
      cth + (rng() - 0.5) * 0.5,
      (c, lit, q) => {
        b.pset(q.x, q.y, R.fog[1]);
        b.pset(q.x + 1, q.y, verd[0]);
        if (big) {
          b.pset(q.x - 1, q.y, R.fog[2]);
          b.pset(q.x, q.y - 1, R.fog[2]);
          b.pset(q.x, q.y + 1, verd[0]);
        }
        return null;
      },
    ]);
  }
  return out;
}

/** the clapper: a rod hung from the dark of the crown, its ball swung over, only where the inside shows */
function clapper(b, x0, y0, x1, y1, r) {
  const inside = (x, y) => b.get(x, y) === O;
  for (let k = 0; k <= 1; k += 0.02) {
    const x = Math.round(x0 + (x1 - x0) * k);
    const y = Math.round(y0 + (y1 - y0) * k);
    if (inside(x, y)) b.pset(x, y, brass[1]);
    if (inside(x + 1, y)) b.pset(x + 1, y, brass[0]);
  }
  for (let y = Math.floor(y1 - r); y <= y1 + r; y++)
    for (let x = Math.floor(x1 - r); x <= x1 + r; x++) {
      const d = Math.hypot(x - x1, (y - y1) * 1.1);
      if (d > r) continue;
      const lit = -(x - x1) - (y - y1);
      b.pset(x, y, d > r - 0.8 ? brass[0] : lit > r * 0.6 ? brass[3] : lit > -r * 0.3 ? brass[2] : brass[1]);
    }
}

/** the bell and the loop on its crown it once hung from; returns where its crown is */
function bell(b, { cx, cy, axis, r0, seed, barnacleCount }) {
  lathe(b, { cx, cy, axis, len: BELL.len, radius: bellRadius(r0), paint: bellPaint(seed), marks: barnacles(b, seed + 1, barnacleCount) });
  const l = Math.hypot(...axis);
  const tx = cx + (axis[0] / l) * BELL.len;
  const ty = cy + (axis[1] / l) * BELL.len;
  const arch = [];
  for (let k = 0; k < 6; k++) {
    const a0 = Math.PI * (1 + k / 6);
    const a1 = Math.PI * (1 + (k + 1) / 6);
    arch.push(P.cap(tx + Math.cos(a0) * 4, ty + 1 + Math.sin(a0) * 5, tx + Math.cos(a1) * 4, ty + 1 + Math.sin(a1) * 5, 1.6, 1.6));
  }
  P.solid(b, arch, brass, { k: 0.9 });
  return [tx, ty];
}

function front() {
  const b = new P.Buf(S, S);
  // the legs, out from under the lip and splayed wide, the far ones first
  leg(b, [[30, 68], [16, 64], [8, 82]], 2);
  leg(b, [[66, 68], [80, 64], [88, 82]], 2);
  leg(b, [[32, 72], [20, 74], [15, 88]], 2.2);
  leg(b, [[64, 72], [76, 74], [81, 88]], 2.2);
  const [tx, ty] = bell(b, { cx: 48, cy: 70, axis: [0.04, -0.93, -0.37], r0: 25, seed: 7, barnacleCount: 26 });
  // the clapper, hung from the dark of the crown and swung over, mid-ring
  clapper(b, tx, ty + 18, 38, 70, 4);
  // the eyes under the lip, and the small claw
  eye(b, 52, 75, 51, 69);
  eye(b, 56, 75, 57, 70);
  leg(b, [[40, 74], [32, 80], [29, 88]], 2.2);
  P.solid(b, [P.ell(38, 81, 4, 3, -0.3), P.cap(35, 83, 31, 85, 1.6, 0.8)], crab, { k: 1 });
  // the big claw, holding the way in shut at the front
  claw(b, { x: 66, y: 81, rx: 12, ry: 9.5, rot: 0.2, s: -1, knobs: 8 });
  return P.selout(b, brass[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the bell's crown and shoulder, streaked and crusted, the legs out from
  // under its lip on both sides, the claw's edge out past it at the front
  leg(b, [[14, 44], [5, 40], [2, 54]], 2);
  leg(b, [[50, 44], [59, 40], [62, 54]], 2);
  leg(b, [[16, 52], [7, 54], [5, 63]], 2.2);
  leg(b, [[48, 52], [57, 54], [60, 63]], 2.2);
  claw(b, { x: 14, y: 22, rx: 10, ry: 8, rot: 0.3, s: -1, knobs: 6 });
  bell(b, { cx: 32, cy: 50, axis: [0, -0.96, 0.28], r0: 21, seed: 3, barnacleCount: 20 });
  return P.selout(b, brass[1], O);
}

module.exports = { bellhermit: front(), bellhermitBack: back() };
