// lychhound (#31, grimpup's evolution), 96x96, side on: a long black hound lying across the frame as
// it lies across a gateway, far too thin, its ribs and spine showing through the soot-black coat. the
// same cold-sheened fur and lamp eyes as grimpup, the puppy's floppy ears grown long and its shag
// gone to a ragged ruff and tufts at the elbows; its legs still thin out into mist where they touch
// the ground. it has just turned its head to look at you, and its eyes haven't caught up: a second
// pair of lamps still hangs in the air where its head was a moment ago, looking down the road. the
// back: the long spine and ribs from above, the head raised, and the lingering eyes beside it.
const { P, RAMPS: R } = require("./palette.cjs");
const { fur, lamp, lock, fringe, coat, fade } = require("./grimpup.cjs");
const S = 96;
const O = R.outline[0];

/** a hound's almond eye: a pale lamp in a dark lid, narrowed, brightest at its front */
function almond(b, cx, cy, w, h, dir = -1) {
  for (let y = Math.floor(cy - h - 1); y <= cy + h + 1; y++)
    for (let x = Math.floor(cx - w - 1); x <= cx + w + 1; x++) {
      const u = (x - cx) / w, v = (y - cy) / h;
      const d = u * u + v * v;
      if (d > 1.6) continue;
      if (d > 1) {
        b.pset(x, y, O);
        continue;
      }
      b.pset(x, y, u * dir > 0.3 || v < -0.3 ? lamp[3] : v > 0.4 ? lamp[1] : lamp[2]);
    }
}

/** ribs down a flank: dark furrows between lit ridges, curving down and back */
function ribs(b, x0, n, gap, top, len, curve) {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * gap;
    for (let k = 0; k < len - i * 0.6; k++) {
      const px = Math.round(x + (k / len) ** 2 * curve);
      const py = top + k;
      if (!(b.get(px, py) >>> 24)) continue;
      b.pset(px, py, fur[0]);
      if (b.get(px - 1, py) >>> 24) b.pset(px - 1, py, k < len * 0.5 ? fur[3] : fur[2]);
    }
  }
}

/** the lingering eyes: a lamp pair with nothing round them, and a faint smear trailing after the head */
function lingering(b, eyes, to) {
  // a faint glow round each, thinning out towards where the head went
  for (const [ex, ey] of eyes)
    for (let y = ey - 4; y <= ey + 4; y++)
      for (let x = ex - 6; x <= ex + 6; x++) {
        const d = Math.hypot((x - ex) / 1.6, y - ey);
        const pull = (x - ex) * Math.sign(to[0] - ex) > 0 ? 0.6 : 1;
        if (d < 3.2 * (pull < 1 ? 1.4 : 1) && d > 1.8 && P.bt(x, y) < 0.3 * pull && !(b.get(x, y) >>> 24)) b.pset(x, y, lamp[0]);
      }
  for (const [x, y] of eyes) almond(b, x, y, 2.4, 1.3, Math.sign(x - (eyes[0][0] + eyes[1][0]) / 2));
}

function front() {
  const b = new P.Buf(S, S);
  // the tail first, long and thin, laid along the ground and curling back
  coat(b, [P.cap(78, 70, 86, 74, 2.6, 2.2), P.cap(86, 74, 90, 81, 2.2, 1.8), P.cap(90, 81, 86, 86, 1.8, 1.4), P.cap(86, 86, 80, 86, 1.4, 1), lock(80, 86, Math.PI, 3, 1.2)], { seed: 41, dark: 0.85 });
  // the far legs, in shade
  coat(b, [P.cap(46, 76, 30, 84, 2.4, 2), P.ell(28, 84.5, 3.6, 2.2)], { seed: 42, dark: 0.7 });
  // the long body: a deep narrow chest, a waist too thin, the haunch, the spine running over it
  coat(
    b,
    [
      P.ell(41, 71, 8, 8.5),
      P.cap(44, 68, 68, 69, 6, 4.6),
      P.cap(46, 73, 64, 73, 4, 2.6),
      P.ell(72, 72, 8.5, 8),
      ...fringe([[38, 64], [42, 63]], -Math.PI / 2 - 0.6, 3, 43, 1.8),
      ...fringe([[47, 75], [51, 75], [55, 75], [59, 74.5]], Math.PI / 2 + 0.5, 4, 49, 1.6),
      ...fringe([[79, 70], [80, 75]], 0.5, 4, 50, 2),
    ],
    { seed: 43, ambient: 0.2, k: 1.1 },
  );
  // the spine's knobs along its back, and the ribs showing through
  for (let x = 46; x <= 68; x += 3) {
    const y = Math.round(62.5 + ((x - 57) / 12) ** 2 * 0.8);
    b.pset(x, y, fur[4]);
    b.pset(x, y + 1, fur[3]);
  }
  ribs(b, 47, 5, 3.4, 65, 9, 2);
  // the folded hind leg and its long foot, along the ground
  coat(b, [P.cap(72, 76, 64, 83, 3.6, 2.6), P.cap(64, 83, 54, 86, 2.4, 2), P.ell(53, 86, 3.6, 2.2)], { seed: 44, ambient: 0.22 });
  // the near foreleg stretched out in front, a tuft at the elbow
  coat(b, [P.cap(42, 76, 26, 86, 2.8, 2.2), P.ell(23, 86.5, 4, 2.4), lock(41, 79, Math.PI / 2 + 0.6, 4, 1.8)], { seed: 45, ambient: 0.24 });
  // a ragged ruff at its throat, the neck rising to the head, turned to face you
  coat(
    b,
    [
      P.cap(39, 68, 32, 52, 4.8, 3.8),
      ...fringe([[34, 60], [36, 64], [38, 68], [41, 71]], Math.PI / 2 + 0.3, 6, 46, 2.2),
    ],
    { seed: 46, ambient: 0.22 },
  );
  // the head, held high: a domed skull, a long tapering muzzle, the jaw under it
  const h = -5;
  coat(b, [P.ell(30, 50.5 + h, 7, 6.5), P.cap(26, 53 + h, 14, 56.5 + h, 3.8, 2.2), P.cap(28, 57 + h, 17, 59.5 + h, 2.4, 1.4)], { seed: 47, k: 1.2, ambient: 0.28 });
  // the long ear hanging down the back of its head, ragged at the tip
  coat(b, [P.ell(35, 56 + h, 3.6, 7.5, -0.25), ...fringe([[36, 62 + h], [38, 62 + h]], Math.PI / 2 - 0.2, 5, 48, 1.8)], { seed: 48, dark: 0.8 });
  // nose, mouth, eye
  for (const [x, y] of [[11, 56], [12, 56], [11, 57], [12, 57], [13, 56]]) b.pset(x, y + h, O);
  b.pset(12, 55 + h, fur[3]);
  for (let x = 14; x <= 25; x++) b.pset(x, Math.round(58.5 + h + (x - 14) * 0.12), fur[0]);
  b.pset(25, 60 + h, fur[0]);
  almond(b, 27, 50 + h, 2.4, 1.3, -1);
  const o = P.selout(b, fur[1], O);
  // where its head was a moment ago, further back along the gate and facing you: its eyes, still there
  lingering(o, [[60, 46], [68, 46]], [33, 43]);
  fade(o, 10, 94, 86, 90);
  return o;
}

function back() {
  const b = new P.Buf(64, 64);
  // drawn facing left and flipped, so it faces the foe; lit from the top right so it ends up lit from the top left
  const c = (prims, o) => coat(b, prims, { ...o, light: [0.55, -0.65, 0.52] });
  // the tail laid out along the ground to the right, curling up at the end
  c([P.cap(50, 56, 58, 58, 2.4, 2), P.cap(58, 58, 62, 52, 2, 1.6), lock(62, 52, -1.9, 4, 1.4)], { seed: 51, dark: 0.85 });
  // from behind and above, three-quarters: the haunch nearest on the right, the thin back running
  // away up to the shoulders, the head raised at the far end, looking ahead at the foe; its eyes
  // still hang behind it
  c([P.cap(28, 54, 14, 58, 2.4, 2), P.ell(12, 58, 3.4, 2.2)], { seed: 57, dark: 0.7 });
  c(
    [
      P.ell(44, 50, 12, 10),
      P.cap(40, 46, 22, 34, 6.5, 7),
      P.ell(21, 34, 8, 7.5),
      ...fringe([[28, 47], [33, 49], [38, 52]], Math.PI / 2 + 0.3, 4, 52, 1.6),
      ...fringe([[55, 50], [56, 55]], 0.4, 4, 53, 2),
    ],
    { seed: 52, ambient: 0.2, k: 1.1 },
  );
  // the folded hind leg along its side
  c([P.cap(46, 56, 34, 60, 3.6, 2.6), P.ell(31, 60.5, 3.6, 2.2)], { seed: 58, ambient: 0.22 });
  // the spine along the top of its back, knobbed, and the ribs down its flank below it
  for (let k = 0; k <= 1; k += 0.02) {
    const x = Math.round(21 + 24 * k), y = Math.round(28 + 13 * k - Math.sin(k * Math.PI) * 1.5);
    b.pset(x, y, fur[0]);
    if (Math.round(k * 50) % 6 === 0) b.pset(x, y - 1, fur[4]);
  }
  for (let i = 0; i < 4; i++) {
    const x0 = 26 + i * 4, y0 = 32 + i * 2.2;
    for (let j = 2; j <= 9 - i * 0.5; j++) {
      const x = Math.round(x0 - j * 0.3 + (j / 8) ** 2 * 1.5), y = Math.round(y0 + j);
      if (!(b.get(x, y) >>> 24)) continue;
      b.pset(x, y, fur[0]);
      if (j < 6) b.pset(x + 1, y, fur[3]);
    }
  }
  // the head raised on its long neck: the muzzle in profile, the ear hanging
  c([P.cap(22, 34, 18, 22, 4.4, 4), ...fringe([[15, 30], [17, 34]], Math.PI / 2 + 0.3, 5, 54, 2)], { seed: 54, ambient: 0.22 });
  c([P.ell(19, 17, 6.5, 5.5), P.cap(16, 19, 4, 22, 3.8, 2.2), P.cap(17, 22, 7, 24, 2.4, 1.4)], { seed: 55, k: 1.2, ambient: 0.28 });
  c([P.ell(24, 21, 3.4, 6.5, -0.25), lock(26, 26, Math.PI / 2 - 0.2, 4, 2)], { seed: 56, dark: 0.8 });
  for (const [x, y] of [[2, 21], [3, 21], [2, 22], [3, 22]]) b.pset(x, y, O);
  almond(b, 16, 16, 2.2, 1.2, -1);
  const f = new P.Buf(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) f.px[y * 64 + 63 - x] = b.px[y * 64 + x];
  const o = P.selout(f, fur[1], O);
  lingering(o, [[16, 18], [23, 18]], [41, 14]);
  fade(o, 0, 65, 60, 65);
  return o;
}

module.exports = { lychhound: front(), lychhoundBack: back(), almond, lingering };
