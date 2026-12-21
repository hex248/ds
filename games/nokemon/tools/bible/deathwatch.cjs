// deathwatch (#41, hushpupa's evolution), 96x96, three-quarters on, facing left: a big, wide, glossy beetle
// in the oxblood of tickworm's head, low to the ground. grown into its wing cases, in the grub's pale
// wax, is a clock-face pattern: a ring of twelve ticks (the quarters bigger) and the hands as two pale
// streaks at five to midnight, the minute hand's last position still faintly showing as if it had
// just ticked. the seam between the wing cases runs through it.
// its head hides under a hooded shield like a cowl, two pale eyes in the dark under it, saw-toothed
// antennae and jointed legs splayed wide; its feet fade out as if it isn't all there.
const { P, RAMPS: R } = require("./palette.cjs");
const { wax, blood, clamp } = require("./tickworm.cjs");
const S = 96;
const O = R.outline[0];

const L = [-0.55, -0.65, 0.52];
const LL = Math.hypot(...L);
const H = [L[0] / LL, L[1] / LL, L[2] / LL + 1];
const HL = Math.hypot(...H);

/** an ellipsoid dome, lit from the top left with a glossy highlight; paint picks each pixel's colour */
function dome(b, { cx, cy, rx, ry, paint, shine = 18 }) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      const q = u * u + v * v;
      if (q > 1) continue;
      const z = Math.sqrt(1 - q);
      const n = [u, v, z * 1.1];
      const nl = Math.hypot(...n);
      const lam = Math.max(0, (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / (nl * LL));
      const spec = Math.pow(Math.max(0, (n[0] * H[0] + n[1] * H[1] + n[2] * H[2]) / (nl * HL)), shine);
      const c = paint({ u, v, z, lam, spec, x, y });
      if (c !== null) b.pset(x, y, c);
    }
}

/** the shell's lacquer: oxblood, a glint where the light catches (`soft` keeps it small and dim) */
const lacquer = ({ lam, spec, x, y }, lift = 0, soft = false) => {
  if (!soft && spec > 0.75) return blood[4];
  if (spec > (soft ? 0.9 : 0.5)) return blood[3];
  return blood[P.band(clamp(lam * 0.62 + lift - 0.04), 3, x, y, 0.3)];
};

/**
 * the clock pattern grown into the wing cases, in the dome's own (u, v) so it curves with it: a ring
 * of pale waxy ticks (the quarter hours bigger) and the hands as pale streaks, no face or rim, the
 * lacquer showing between. `twelve` is the way twelve points in (u, v), the hands are in minutes,
 * `squash` foreshortens it and `seam(u, v)` says where the wing cases meet, splitting it 12 to 6.
 */
function clockPaint({ dial, twelve, minute, hour, squash = 1, seam }) {
  const [dx, dy, dr] = dial;
  const tl = Math.hypot(...twelve);
  const tx = twelve[0] / tl, ty = twelve[1] / tl;
  // clockwise from twelve, on a screen whose y runs down
  const rx = -ty, ry = tx;
  const streak = (along, across, len, w) => along > -0.08 && along < len && across < w * (1 - Math.max(0, along / len) ** 2 * 0.7);
  const hand = (du, dv, mins, len, w) => {
    const a = (mins / 60) * Math.PI * 2;
    const hx = tx * Math.cos(a) + rx * Math.sin(a), hy = ty * Math.cos(a) + ry * Math.sin(a);
    return streak(du * hx + dv * hy, Math.abs(du * hy - dv * hx), len, w);
  };
  return (p) => {
    const { u, v, lam, x, y } = p;
    const du = (u - dx) / dr, dv = (v - dy) / (dr * squash);
    const pale = lam > 0.5 ? wax[4] : lam > 0.25 ? wax[3] : wax[2];
    // the hands lie over the seam; the seam splits everything else
    if (hand(du, dv, hour, 0.52, 0.13) || hand(du, dv, minute, 0.8, 0.09)) return pale;
    if (seam(u, v)) return O;
    // the ticks: short pale marks pointing in, a tapered tear of wax each
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const hx = tx * Math.cos(a) + rx * Math.sin(a), hy = ty * Math.cos(a) + ry * Math.sin(a);
      const big = k % 3 === 0;
      const along = 1 - (du * hx + dv * hy), across = Math.abs(du * hy - dv * hx);
      if (streak(along, across, big ? 0.34 : 0.24, big ? 0.12 : 0.085)) return pale;
    }
    // the minute hand's ghost, one tick back
    if (hand(du, dv, minute - 1.6, 0.76, 0.07) && (x + y) % 2) return wax[1];
    return lacquer(p);
  };
}

/** a jointed leg through its points: thick near the body, thinning, its last segment fading out */
function leg(b, pts, r = 2.2, fade = true) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const last = i === pts.length - 2;
    const tmp = new P.Buf(b.w, b.h);
    P.solid(tmp, [P.cap(ax, ay, bx, by, r * (1 - i * 0.22), r * (0.8 - i * 0.22))], blood, { k: 0.8, gloss: 0.4, dark: 0.8 });
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        const c = tmp.get(x, y);
        if (!(c >>> 24)) continue;
        if (last && fade) {
          const t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
          if (t > 0.45 && P.bt(x, y) < (t - 0.45) * 1.8) continue;
        }
        b.pset(x, y, c);
      }
    if (i > 0) b.pset(Math.round(ax), Math.round(ay), blood[0]);
  }
}

/** a saw-toothed antenna from (x, y) along its points, a tooth off every other step */
function antenna(b, pts, dir) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(ax + ((bx - ax) * k) / n), y = Math.round(ay + ((by - ay) * k) / n);
      b.pset(x, y, blood[2]);
      b.pset(x, y + 1, blood[1]);
      if ((k + i) % 3 === 0 && i > 0) {
        b.pset(x + dir, y + 1, blood[2]);
        b.pset(x + dir, y + 2, blood[0]);
      }
    }
  }
}

/** the hooded shield over the head: a cowl of lacquer, its front edge rolled, dark under it with two pale eyes */
function hood(b, cx, cy, rx, ry, eyes = true) {
  dome(b, { cx, cy, rx, ry, paint: (p) => {
    // a ridge down its crown and the rolled rim at its front
    if (Math.abs(p.u) < 0.06 && p.v < 0.2) return blood[p.u < 0 ? 3 : 1];
    if (p.v > 0.5 && (p.u / 0.55) ** 2 + ((p.v - 1.1) / 0.6) ** 2 < 1) return null;
    return lacquer(p, p.v > 0.45 ? 0.12 : 0, true);
  } });
  if (!eyes) return;
  // the dark under its brim and the face in it
  for (let y = Math.floor(cy + ry * 0.55); y <= cy + ry - 1; y++)
    for (let x = Math.floor(cx - rx * 0.7); x <= cx + rx * 0.7; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if ((u / 0.55) ** 2 + ((v - 1.1) / 0.6) ** 2 < 1 && v < 0.95 && !(b.get(x, y) >>> 24)) b.pset(x, y, O);
    }
  for (const s of [-1, 1]) {
    const ex = Math.round(cx + s * rx * 0.24), ey = Math.round(cy + ry * 0.74);
    b.pset(ex, ey, wax[4]);
    b.pset(ex - s, ey, wax[4]);
    b.pset(ex, ey + 1, wax[2]);
    b.pset(ex - s, ey + 1, wax[2]);
  }
}

/** the wing cases from the side: a long dome, its seam along the top through the middle of the clock */
function shell(b, cx, cy, rx, ry, clock) {
  const [dx, dy] = clock.dial;
  const seam = (u, v) => Math.abs(v - (dy + (u - dx) ** 2 * 0.3)) < 0.035;
  dome(b, { cx, cy, rx, ry, shine: 40, paint: clockPaint({ ...clock, seam }) });
}

function front() {
  const b = new P.Buf(S, S);
  // three-quarters on, facing left: the far legs first, peeking out from under the far side
  leg(b, [[52, 70], [56, 62], [66, 60], [70, 70]], 2.4);
  leg(b, [[66, 70], [74, 62], [84, 64], [90, 74]], 2.4);
  leg(b, [[36, 72], [34, 64], [24, 64], [20, 72]], 2.4);
  shell(b, 56, 60, 34, 23, { dial: [0.2, -0.3, 0.52], squash: 1.15, twelve: [0, -1], hour: 59.5, minute: 55 });
  // the near legs, splayed out under the rim
  leg(b, [[66, 76], [80, 80], [84, 92]], 3.2);
  leg(b, [[50, 78], [56, 86], [52, 92]], 3.2);
  leg(b, [[34, 76], [26, 84], [20, 92]], 3.2);
  // the hood over the head at the front, the antennae out from under it
  antenna(b, [[18, 80], [10, 76], [6, 68]], -1);
  hood(b, 25, 66, 15, 14);
  antenna(b, [[22, 81], [14, 84], [8, 82]], -1);
  return P.selout(b, blood[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the pattern whole and nearest, twelve towards its head, split 12 to 6 by
  // the seam, the hood's crown beyond it, the legs out to both sides
  leg(b, [[14, 30], [5, 26], [1, 38]], 2, false);
  leg(b, [[50, 30], [59, 26], [63, 38]], 2, false);
  leg(b, [[13, 44], [4, 48], [2, 60]], 2.2, false);
  leg(b, [[51, 44], [60, 48], [62, 60]], 2.2, false);
  antenna(b, [[25, 10], [18, 4], [11, 5]], -1);
  antenna(b, [[39, 10], [46, 4], [53, 5]], 1);
  hood(b, 32, 13, 11, 7, false);
  dome(b, { cx: 32, cy: 39, rx: 23, ry: 25, shine: 40, paint: clockPaint({ dial: [0, 0.04, 0.66], twelve: [0, -1], hour: 59.5, minute: 55, seam: (u) => Math.abs(u) < 0.025 }) });
  return P.selout(b, blood[2], O);
}

module.exports = { deathwatch: front(), deathwatchBack: back() };
