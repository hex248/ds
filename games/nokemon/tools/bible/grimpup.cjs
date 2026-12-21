// grimpup (#30), 96x96, head-on: a shaggy black churchyard puppy sitting up, all head and paws, its
// soot-black coat hanging in ragged locks with a cold grey sheen, ears flopped down and two big lamp
// eyes, pale corpse-candle green. it has no shadow: its paws fade into a wisp of grave mist where they
// should meet the ground, so it never quite touches it. the back: the shaggy crown and ears, the tail
// up and wagging, the lamp light spilling past its cheeks, and the same misty paws.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

// shared with lychhound and barghest
const fur = P.hueRamp(5, { hue: 210, shift: 30, sat: 0.14, satDrop: 0.3, light: [0.11, 0.45] }).map(snap);
const lamp = P.hueRamp(4, { hue: 72, shift: 20, sat: 0.62, satDrop: 0.2, light: [0.3, 0.88] }).map(snap);
const mist = [R.fog[0], R.fog[1]];
const tongue = P.hueRamp(2, { hue: 350, shift: 10, sat: 0.4, satDrop: 0.1, light: [0.42, 0.6] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a lock of fur: a cap tapering from its root to a point, for P.solid's prim lists */
const lock = (x, y, a, l, r = 2.4) => P.cap(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, r, 0.5);

/** a row of locks along a polyline, each hanging off it at angle a, a little uneven */
function fringe(pts, a, l, seed, r = 2.4) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    const j = P.hash(i, 1, seed);
    out.push(lock(x, y, a + (j - 0.5) * 0.5, l * (0.7 + j * 0.5), r));
  }
  return out;
}

/** the coat: shaded on the fur ramp, then combed with dark strands so it reads as shaggy, not smooth */
function coat(b, prims, { seed, k = 1.2, ambient = 0.22, dark = 1, light } = {}) {
  const t = new P.Buf(b.w, b.h);
  P.solid(t, prims, fur, { k, ambient, dark, light });
  for (let y = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++) {
      const c = t.get(x, y);
      if (!(c >>> 24)) continue;
      let i = fur.indexOf(c);
      // strands: thin streaks running down the locks, a dark one in the lit fur, a sheen in the shade
      const n = P.noise(x * 1.4, y * 0.16, seed);
      if (i > 1 && n > 0.78) i--;
      else if (i > 0 && i < 3 && n < 0.1) i++;
      b.pset(x, y, fur[i]);
    }
}

/** a lamp eye: a pale glowing disc, brightest high on the left, its light haloed onto the fur round it */
function eye(b, cx, cy, r, { halo = true, pupil = true } = {}) {
  if (halo)
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++)
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > r && d <= r + 1.6 && b.get(x, y) >>> 24 && (x + y) % 2 === 0) b.pset(x, y, lamp[0]);
      }
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r) continue;
      const g = Math.hypot(x - cx + r * 0.3, y - cy + r * 0.3) / r;
      b.pset(x, y, d > r - 0.9 ? lamp[1] : g < 0.45 ? lamp[3] : lamp[2]);
    }
  // a slit of dark, like a wick
  if (pupil) for (let y = Math.round(cy - r * 0.5); y <= Math.round(cy + r * 0.5); y++) b.pset(Math.round(cx), y, lamp[0]);
}

function clear(b, x, y) {
  if (x >= 0 && y >= 0 && x < b.w && y < b.h) b.px[y * b.w + x] = 0;
}

/** where its legs should meet the ground: the last rows thin out into dithered mist and stop */
function fade(b, x0, x1, y0, y1) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (!(b.get(x, y) >>> 24)) continue;
      // run after the outline, so the dissolve has no outline round its holes
      const f = (y - y0 + 1) / (y1 - y0 + 1);
      if (P.bt(x, y) < f * 1.05) clear(b, x, y);
      else if (f > 0.2 && P.bt(x + 2, y + 1) < 0.35) b.pset(x, y, mist[0]);
    }
}

/** a black nose, glossy on top */
function nose(b, cx, cy, w = 3) {
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = cx - w; x <= cx + w; x++) if (Math.abs(x - cx) <= w - (y === cy + 1 ? 1 : 0)) b.pset(x, y, O);
  b.pset(cx - 1, cy - 1, fur[3]);
  b.pset(cx, cy - 1, fur[2]);
}

function front() {
  const b = new P.Buf(S, S);
  const cx = 48;
  // the tail first, up and wagging behind it on the right, a tuft at its tip
  coat(b, [P.cap(58, 80, 66, 74, 3, 2.4), P.cap(66, 74, 70, 64, 2.4, 2.2), P.ell(70, 62, 3.4, 4), ...fringe([[69, 60], [72, 61]], -1.2, 3, 9, 1.4)], { seed: 5, dark: 0.85 });
  // the haunches and body, sitting up
  coat(b, [P.ell(cx, 75, 13, 10), P.ell(cx - 11, 80, 7, 6), P.ell(cx + 11, 80, 7, 6)], { seed: 2, dark: 0.8 });
  // the front legs: stubby, the paws too big for it
  coat(b, [P.cap(cx - 6, 72, cx - 7, 82, 3.6, 3.6), P.ell(cx - 7, 84, 5, 3.4), P.cap(cx + 6, 72, cx + 7, 82, 3.6, 3.6), P.ell(cx + 7, 84, 5, 3.4)], { seed: 4 });
  for (const px of [cx - 7, cx + 7]) for (const d of [-2, 1]) for (const y of [83, 84]) b.pset(px + d, y, fur[0]);
  // a ragged ruff hanging off its chest
  coat(b, fringe([[cx - 9, 64], [cx - 5, 66], [cx - 1, 67], [cx + 3, 67], [cx + 7, 66], [cx + 10, 64]], Math.PI / 2, 8, 3, 2.6), { seed: 6, dark: 0.85 });
  // the head's shadow on its chest
  for (let y = 62; y <= 72; y++)
    for (let x = cx - 16; x <= cx + 16; x++) {
      const d = ((x - cx - 1) / 14) ** 2 + ((y - 64) / 6) ** 2;
      if (b.get(x, y) >>> 24 && d < 1) b.pset(x, y, d > 0.75 && (x + y) % 2 ? fur[1] : fur[0]);
    }
  // the big round head, a tousled crown, a short soft muzzle
  coat(
    b,
    [
      P.ell(cx, 55, 16, 12),
      ...fringe([[cx - 8, 45], [cx - 3, 44], [cx + 2, 44], [cx + 7, 45]], -Math.PI / 2 - 0.3, 2.6, 11, 2),
      ...fringe([[cx - 13, 60], [cx - 11, 63]], Math.PI / 2 + 0.6, 4, 13, 2.2),
      ...fringe([[cx + 13, 60], [cx + 11, 63]], Math.PI / 2 - 0.6, 4, 14, 2.2),
    ],
    { seed: 7, k: 1.4, ambient: 0.28 },
  );
  coat(b, [P.ell(cx, 61.5, 7.5, 5)], { seed: 8, k: 1.6, ambient: 0.5, dark: 1.25 });
  // eyes: big lamps, set wide, peering out from under the fringe
  eye(b, cx - 6.5, 55, 3.6);
  eye(b, cx + 6.5, 55, 3.6);
  // the fringe falling forward over its brow, down to the tops of the lamps
  coat(b, fringe([[cx - 11, 46], [cx - 7, 45], [cx - 3, 44.5], [cx + 1, 44.5], [cx + 5, 45], [cx + 9, 46], [cx + 12, 48]], Math.PI / 2, 6.5, 12, 2.4), {
    seed: 15,
    k: 1,
    ambient: 0.3,
  });
  // the ears, flopped down beside its face, the far one in shade
  coat(b, [P.ell(cx - 15, 55, 5, 9, 0.3), lock(cx - 17, 61, Math.PI / 2 + 0.25, 7, 3.4)], { seed: 17, dark: 0.9 });
  coat(b, [P.ell(cx + 15, 55, 5, 9, -0.3), lock(cx + 17, 61, Math.PI / 2 - 0.25, 7, 3.4)], { seed: 18, dark: 0.72 });
  nose(b, cx, 60, 2.5);
  for (let x = cx - 3; x <= cx + 3; x++) if (x !== cx) b.pset(x, 65 - (Math.abs(x - cx) === 3 ? 1 : 0), fur[0]);
  b.pset(cx, 63, fur[0]);
  b.pset(cx, 64, fur[0]);
  // a bit of tongue, it's still a puppy
  for (const [x, y, c] of [[cx + 1, 65, 1], [cx + 2, 65, 1], [cx + 1, 66, 0], [cx + 2, 66, 1], [cx + 2, 67, 0]]) b.pset(x, y, tongue[c]);
  // no shadow, and no ground under it: the paws trail off into mist
  const o = P.selout(b, fur[1], O);
  fade(o, 28, 70, 85, 90);
  return o;
}

function back() {
  const b = new P.Buf(64, 64);
  const cx = 32;
  // from behind and above: the shaggy rump and back, the tail up and wagging, the big head over it
  // with its ears flopped, and the lamp light spilling past its cheeks
  coat(
    b,
    [
      P.ell(cx, 47, 11, 11),
      P.ell(cx, 55, 15, 8),
      P.ell(cx - 13, 58, 6, 5),
      P.ell(cx + 13, 58, 6, 5),
      ...fringe([[cx - 11, 44], [cx - 14, 50], [cx - 16, 55]], Math.PI / 2 + 0.5, 5, 21, 2.2),
      ...fringe([[cx + 11, 44], [cx + 14, 50], [cx + 16, 55]], Math.PI / 2 - 0.5, 5, 22, 2.2),
    ],
    { seed: 22, ambient: 0.16 },
  );
  // the spine, a parting down its back
  for (let y = 40; y <= 58; y++) b.pset(cx + Math.round(Math.sin(y * 0.5) * 0.6), y, fur[(y & 1) && y > 50 ? 1 : 0]);
  // the tail up and wagging from the base of its back, out to the right past its ear
  coat(b, [P.cap(cx + 4, 56, cx + 14, 50, 3, 2.6), P.cap(cx + 14, 50, cx + 20, 43, 2.6, 2.2), P.ell(cx + 22, 41, 3.6, 4, 0.5), ...fringe([[cx + 22, 38], [cx + 25, 40]], -0.9, 3, 23, 1.4)], {
    seed: 24,
    ambient: 0.3,
  });
  // the head turned a little to the left, over its shoulder: the muzzle and one lamp past its cheek
  coat(b, [P.ell(cx - 14, 31, 6, 4.5, -0.2)], { seed: 30, k: 1.4, ambient: 0.4, dark: 1.15 });
  b.pset(cx - 19, 30, O);
  b.pset(cx - 19, 31, O);
  b.pset(cx - 18, 30, fur[3]);
  coat(
    b,
    [
      P.ell(cx + 1, 26, 15, 12),
      ...fringe([[cx - 4, 15], [cx + 2, 14.5], [cx + 8, 16]], -0.5, 3, 25, 2),
      ...fringe([[cx - 8, 33], [cx - 3, 35], [cx + 2, 36], [cx + 7, 35], [cx + 11, 33]], Math.PI / 2, 6, 26, 2.4),
    ],
    { seed: 27, k: 1.4, ambient: 0.22 },
  );
  eye(b, cx - 12, 25, 2.6, { pupil: false });
  for (let y = 21; y <= 30; y++) for (let x = cx - 10; x <= cx - 7; x++) if (b.get(x, y) === lamp[1] || b.get(x, y) === lamp[2] || b.get(x, y) === lamp[3]) b.pset(x, y, fur[2]);
  coat(b, [P.ell(cx - 6, 27, 4.5, 9, 0.5), lock(cx - 9, 32, Math.PI / 2 + 0.5, 7, 3.4)], { seed: 28 });
  coat(b, [P.ell(cx + 15, 27, 5, 9, -0.3), lock(cx + 17, 33, Math.PI / 2 - 0.25, 7, 3.4)], { seed: 29, dark: 0.75 });
  const o = P.selout(b, fur[1], O);
  fade(o, 10, 56, 59, 64);
  return o;
}

module.exports = { grimpup: front(), grimpupBack: back(), fur, lamp, mist, lock, fringe, coat, eye, fade, nose, clear };
