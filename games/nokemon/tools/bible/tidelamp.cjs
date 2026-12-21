// tidelamp (#58, glowjel's evolution), 96x96, three-quarters on: a big jelly in glowjel's dusky glass,
// its four crown lobes now lit like a lamp's mantle and lighting the bell from inside. round its rim
// hang little bells of its own on short stalks, lamps: some lit, some dark, in the one pattern it
// blinks every calm night. long frilled arms and fine tentacles trail under it, sparking where they
// stir, and the same two small dark eyes look out from under the light.
const { P, RAMPS: R } = require("./palette.cjs");
const { lathe } = require("./shellmit.cjs");
const { glass, glow, bell, rimAt, tentacle, arm, sparkle, eyes, opaque } = require("./glowjel.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** the light inside: the glass round the crown's lobes lifted a step, dithered off towards the rim */
function inner(b, x0, y0, rx, ry) {
  for (let y = Math.floor(y0 - ry); y <= y0 + ry; y++)
    for (let x = Math.floor(x0 - rx); x <= x0 + rx; x++) {
      const d = Math.hypot((x - x0) / rx, (y - y0) / ry);
      const i = glass.indexOf(b.get(x, y));
      if (i < 0 || d > 1) continue;
      b.pset(x, y, glass[Math.min(4, i + P.band(clamp(1.3 - d * 1.2), 2, x, y, 0.6))]);
    }
}

/** a little hanging lamp-bell, its top at (x, y): lit, it glows, a sparse halo round it; dark, it's plain glass */
function lamp(b, x, y, r, on) {
  const len = r * 1.7;
  const cy = y + len * 0.95;
  if (on)
    for (let yy = Math.floor(y - 2); yy <= cy + 3; yy++)
      for (let xx = Math.floor(x - r - 3); xx <= x + r + 3; xx++) {
        const d = Math.hypot((xx - x) / (r + 2), (yy - (y + cy) / 2) / (len * 0.5 + 2.5));
        if (d <= 1 && (xx + yy) % 2 === 0 && !opaque(b, xx, yy)) b.pset(xx, yy, glow[0]);
      }
  lathe(b, {
    cx: x, cy, axis: [0, -1, 0.3], len,
    radius: (t) => r * Math.pow(Math.max(0, 1 - Math.pow(t / len, 2)), 0.5) * (1 - t / len * 0.25) + (t < 1 ? 0.5 : 0),
    paint: ({ t, lit: l, out }) => {
      if (on) {
        if (!out) return glow[2];
        if (t < 1) return glow[0];
        return l > 0.45 ? glow[2] : glow[1];
      }
      if (!out) return glass[0];
      if (t < 1) return glass[2];
      return l > 0.55 ? glass[2] : l > 0 ? glass[1] : glass[0];
    },
  });
}

/** a stalk from (x0, y0) on the rim down to a lamp's top: a slight curve */
function stalk(b, x0, y0, x1, y1) {
  for (let k = 0; k <= 1; k += 0.04) {
    const x = x0 + (x1 - x0) * k * k;
    b.pset(Math.round(x), Math.round(y0 + (y1 - y0) * k), glass[3]);
  }
}

/** a row of lamps hung along a rim: [dx from the middle, how far down, lit] each */
function lamps(b, cx, cy, axis, r0, row, size) {
  for (const [dx, drop, on] of row) {
    const th = Math.acos(Math.max(-1, Math.min(1, dx / r0)));
    const [rx, ry] = rimAt(cx, cy, axis, r0, th);
    const lx = cx + dx * 1.2;
    stalk(b, rx, ry, lx, ry + drop);
    lamp(b, lx, ry + drop, size, on);
  }
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 48, cy = 48, axis = [0, -1, 0.3], r0 = 22, len = 21;
  // the far tentacles and an arm, behind the bell
  for (const [dx, ph, ln, lean, sp] of [[-12, 1, 30, -0.3, 0], [12, 3, 30, 0.35, 0.4]])
    tentacle(b, cx + dx, cy - 3, ln, { amp: 2.4, phase: ph, lean, spark: sp, seed: 11 + dx });
  arm(b, cx + 5, cy + 2, 28, { phase: 2.4, lean: 0.1, spark: 0.3, seed: 2, w: 3 });
  bell(b, { cx, cy, axis, r0, len, flat: 2, lobes: 1, scallops: 22, lit: () => 0.5 });
  inner(b, cx, cy - len * 0.66, r0 * 0.5, len * 0.32);
  // the frilled arms, out from under the middle
  arm(b, cx - 5, cy + 5, 30, { phase: 0.5, lean: -0.06, spark: 0.25, seed: 4, w: 3.4 });
  arm(b, cx + 1, cy + 6, 30, { phase: 4, lean: 0.05, spark: 0.4, seed: 3, w: 3.2 });
  // the near tentacles
  for (const [dx, ph, ln, lean, sp] of [[-9, 1.6, 26, -0.15, 0.3], [9, 2.6, 26, 0.2, 0.35]]) {
    const y = Math.round(rimAt(cx, cy, axis, r0, Math.acos(dx / r0))[1]) + 1;
    tentacle(b, cx + dx, y, ln, { amp: 2, phase: ph, lean, spark: sp, seed: dx + 40 });
  }
  // the lamps hung round the near rim like a chandelier's, in their pattern
  lamps(b, cx, cy, axis, r0, [[-21, 5, 1], [-15, 9, 0], [-8, 12, 1], [8, 12, 1], [15, 9, 0], [21, 5, 1]], 3.4);
  eyes(b, [[cx - 7, cy - 7], [cx + 4, cy - 7]], 3, 4);
  sparkle(b, [[12, 70, 1], [84, 64, 0], [82, 80, 1], [16, 84, 0], [88, 74, 0]]);
  return P.selout(b, glass[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the lit crown big and near, the lamps hung round the rim in their
  // pattern, the arms trailing away under it
  const cx = 32, cy = 32, axis = [0, -0.84, 0.62], r0 = 21, len = 19;
  for (const [x, ph, lean, sp] of [[12, 0.5, -0.25, 0], [20, 2, -0.1, 0.3], [43, 1.2, 0.2, 0.3], [51, 2.8, 0.35, 0]])
    tentacle(b, x, 40, 24, { amp: 2, phase: ph, lean, spark: sp, seed: x });
  arm(b, 27, 44, 20, { phase: 1, lean: -0.06, w: 3.4, spark: 0.3, seed: 6 });
  arm(b, 37, 44, 20, { phase: 3, lean: 0.1, w: 3.4, spark: 0.3, seed: 5 });
  bell(b, { cx, cy, axis, r0, len, flat: 1.7, lobes: 1, scallops: 20, lit: () => 0.5 });
  inner(b, cx, cy - 13, r0 * 0.6, 9);
  lamps(b, cx, cy, axis, r0, [[-20, 4, 0], [-13, 6, 1], [-5, 7, 0], [4, 7, 1], [12, 6, 1], [19, 4, 0]], 2.8);
  return P.selout(b, glass[2], O);
}

module.exports = { tidelamp: front(), tidelampBack: back() };
