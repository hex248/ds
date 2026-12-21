// mistoad (#8, fogling's evolution), 96x96, head-on: low and flat, sprawled wide on the ground with
// its chin down, the same blue-grey skin, warts, lantern eyes and ear-to-ear mouth. the star is its
// throat sac, blown up under its chin into a great translucent bubble: a thin skin, a glint, fog
// swirling inside. the fog it lets out trails low along the ground from its lips, and its haunches
// still come apart into mist.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const body = P.hueRamp(5, { hue: 200, shift: 30, sat: 0.3, satDrop: 0.25, light: [0.14, 0.62] }).map(snap);
const mist = [R.fog[0], R.fog[1], R.fog[2]];
const eye = [R.lantern[2], R.lantern[3], R.lantern[4]];
const WHITE = [255, 255, 255];

const disc = (b, x, y, r, fn) => {
  for (let yy = Math.floor(y - r); yy <= y + r; yy++)
    for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      const d = Math.hypot(xx - x, yy - y);
      if (d <= r) fn(xx, yy, d);
    }
};

/** warts: a lit bump with a shadow under it */
function warts(b, pts) {
  for (const [x, y] of pts) {
    if (!(b.get(x, y) >>> 24)) continue;
    b.pset(x, y, body[4]);
    b.pset(x + 1, y, body[3]);
    b.pset(x, y + 1, body[3]);
    b.pset(x + 1, y + 1, body[1]);
  }
}

/** haunches coming apart into mist past `reach` from the middle */
function dissolve(b, { cx, y0, y1, reach, soft = 9 }) {
  for (let y = y0; y < y1; y++)
    for (let x = 0; x < b.w; x++) {
      if (!(b.get(x, y) >>> 24)) continue;
      const t = (Math.abs(x - cx) - reach) / soft + (P.noise(x * 0.35, y * 0.35, 4) - 0.5) * 0.6;
      if (t > 1) b.px[y * b.w + x] = 0;
      else if (t > 0.35) b.pset(x, y, P.bt(x, y) < (t - 0.35) * 1.6 ? mist[0] : body[2]);
    }
}

/** the sac: a translucent bubble, a thin darker skin at its edge, fog swirling inside, a hard glint */
function bubble(b, cx, cy, rx, ry, { swirl = true } = {}) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (d > 1) continue;
      const behind = b.get(x, y) >>> 24;
      const skin = d > 1 - 1.3 / Math.min(rx, ry);
      // lit from the top left, and lit through from behind at the bottom right
      const lit = -(x - cx) / rx - (y - cy) / ry;
      let c = lit > 0.55 ? mist[2] : mist[1];
      if (d > 0.72 && lit < -0.4) c = behind && P.bt(x, y) < 0.5 ? body[3] : mist[1];
      b.pset(x, y, skin ? mist[0] : c);
    }
  if (swirl)
    for (let t = 0; t <= 1; t += 0.012) {
      const a = 0.4 + t * 5.2, rr = 0.15 + t * 0.6;
      const x = Math.round(cx + Math.cos(a) * rr * rx), y = Math.round(cy + 1 + Math.sin(a) * rr * ry * 0.8);
      b.pset(x, y, mist[0]);
      if (t > 0.3 && t < 0.75) b.pset(x, y + 1, mist[0]);
    }
  const gx = Math.round(cx - rx * 0.5), gy = Math.round(cy - ry * 0.55);
  b.pset(gx, gy, WHITE);
  b.pset(gx + 1, gy, WHITE);
  b.pset(gx, gy + 1, WHITE);
  b.pset(gx + 2, gy - 1, mist[2]);
  b.pset(Math.round(cx + rx * 0.55), Math.round(cy + ry * 0.5), mist[2]);
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 48;
  // sprawled flat: a wide low body, the head pressed down in front, the legs splayed out to the sides
  P.solid(
    b,
    [
      P.ell(cx, 72, 34, 9),
      P.ell(cx, 63, 25, 8),
      P.ell(cx - 13, 55, 6.5, 6),
      P.ell(cx + 13, 55, 6.5, 6),
      P.ell(cx - 33, 74, 11, 7),
      P.ell(cx + 33, 74, 11, 7),
      P.cap(cx - 18, 74, cx - 29, 82, 4.5, 3.5),
      P.cap(cx + 18, 74, cx + 29, 82, 4.5, 3.5),
      P.ell(cx - 31, 83, 6.5, 2.5),
      P.ell(cx + 31, 83, 6.5, 2.5),
    ],
    body,
    { k: 1.4 },
  );
  warts(b, [[cx - 22, 61], [cx - 6, 58], [cx + 6, 58], [cx + 22, 61], [cx - 27, 68], [cx + 27, 68], [cx - 36, 71], [cx + 36, 71], [cx - 16, 66], [cx + 16, 66]]);
  dissolve(b, { cx, y0: 66, y1: 84, reach: 34 });
  for (const s of [-1, 1]) for (const x of [26, 31, 36]) b.pset(cx + s * x, 85, body[1]);
  // eyes: pale lantern globes, small horizontal pupils, one glint each
  for (const ex of [cx - 13, cx + 13]) {
    disc(b, ex, 54, 4.2, (x, y, d) => b.pset(x, y, d > 3.3 ? eye[0] : y > 55 ? eye[1] : eye[2]));
    for (let x = ex - 1; x <= ex + 1; x++) b.pset(x, 54, O);
    b.pset(ex - 2, 52, WHITE);
  }
  // the mouth, ear to ear, pressed to the ground
  for (let x = cx - 23; x <= cx + 23; x++) {
    const u = (x - cx) / 23;
    b.pset(x, Math.round(65.5 - 3 * u * u), body[0]);
  }
  b.pset(cx - 3, 60, body[0]);
  b.pset(cx + 3, 60, body[0]);
  // the sac, blown up under its chin and resting on the ground
  bubble(b, cx, 74, 18, 13);
  // fog trailing low along the ground from the corners of its mouth
  for (const [s, y, x0, len] of [[-1, 87, 14, 32], [1, 87, 14, 32]])
    for (let t = 0; t <= 1; t += 0.01) {
      const x = cx + s * (x0 + len * t), yy = y + 1 - Math.sin(t * Math.PI) * 1.5;
      const r = 1.6 * (1 - t * 0.7);
      disc(b, x, yy, r, (px, py) => {
        if (b.get(px, py) >>> 24 && !mist.some((m) => b.get(px, py) === P.col(m))) return;
        if (P.bt(px, py) < t - 0.6) return;
        b.pset(px, py, py < yy && t < 0.5 ? mist[2] : t > 0.6 ? mist[0] : mist[1]);
      });
    }
  return P.selout(b, body[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: a low wide back, the eye domes, the sac bulging out past its jowls on both
  // sides, its haunches coming apart into mist
  P.solid(
    b,
    [P.ell(32, 48, 30, 12), P.ell(32, 34, 21, 10), P.ell(21, 25, 7, 6.5), P.ell(43, 25, 7, 6.5), P.ell(6, 54, 10, 7), P.ell(58, 54, 10, 7)],
    body,
    { k: 1.4 },
  );
  // the tops of its eyes, glowing over the domes
  for (const ex of [21, 43]) for (let x = ex - 3; x <= ex + 3; x++) b.pset(x, 20 + (Math.abs(x - ex) > 2 ? 1 : 0), Math.abs(x - ex) < 2 ? eye[1] : eye[0]);
  warts(b, [[32, 30], [26, 35], [37, 35], [32, 41], [22, 44], [41, 44], [32, 50], [15, 40], [48, 40], [12, 49], [51, 49], [27, 47], [37, 47]]);
  dissolve(b, { cx: 32, y0: 46, y1: 64, reach: 24 });
  // the sac shows on both sides, round and taut, under the jowls
  const sac = new P.Buf(64, 64);
  for (const s of [-1, 1]) bubble(sac, 32 + s * 23, 40, 9, 8, { swirl: false });
  for (const s of [-1, 1])
    for (let t = 0; t <= 1; t += 0.05) {
      const a = (s < 0 ? 3.6 : -0.5) + s * t * 3.5, rr = 1 + t * 3.5;
      sac.pset(Math.round(32 + s * 25 + Math.cos(a) * rr), Math.round(41 + Math.sin(a) * rr * 0.8), mist[0]);
    }
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (sac.get(x, y) >>> 24 && !(b.get(x, y) >>> 24)) b.pset(x, y, sac.get(x, y));
  return P.selout(b, body[1], O);
}

module.exports = { mistoad: front(), mistoadBack: back(), body, mist, eye, disc, warts, dissolve };
