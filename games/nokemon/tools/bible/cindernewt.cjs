// cindernewt (#5, ashling's evolution), 96x96, three-quarters on: longer and leaner, low to the
// ground, a flat wide head with the same glossy eyes. its tail has grown into a long thin stalk that rises behind it
// and arches over to dangle the lantern in front of its face like an angler's lure. the flame inside
// is warm, but its heart is a cold blue (it burns blue when nobody's looking). the fingers, longer.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const body = P.hueRamp(5, { hue: 14, shift: 25, sat: 0.32, satDrop: 0.25, light: [0.1, 0.48] }).map(snap);
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a tapering tube along a polyline of [x, y, radius], lit from the top left */
function stalk(b, pts) {
  for (let t = 0; t <= 1; t += 0.005) {
    const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
    const u = t * (pts.length - 1) - i;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u;
    const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
    const r = pts[i][2] + (pts[i + 1][2] - pts[i][2]) * u;
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const d = Math.hypot(xx - x, yy - y);
        if (d > r) continue;
        const v = 0.55 - ((xx - x) / Math.max(r, 1)) * 0.35 - ((yy - y) / Math.max(r, 1)) * 0.35;
        b.pset(xx, yy, body[P.band(clamp(v), 4, xx, yy, 0.3) + 1]);
      }
  }
}

/** the lantern: a pale sac caged by dark ribs, a warm flame round a cold blue heart */
function lantern(b, lx, ly, rx, ry) {
  for (let y = ly - ry; y <= ly + ry; y++)
    for (let x = lx - rx; x <= lx + rx; x++) {
      const d = Math.hypot((x - lx) / rx, (y - ly) / ry);
      if (d > 1) continue;
      const rib = (x - lx + rx + 1) % 4 === 0 && d > 0.3;
      const core = Math.hypot(x - lx, y - ly - 1);
      b.pset(
        x,
        y,
        rib
          ? body[0]
          : core < 1.6
            ? R.water[4]
            : core < 2.6
              ? R.lantern[4]
              : core < 3.8
                ? R.lantern[3]
                : d > 0.82
                  ? R.lantern[0]
                  : R.lantern[2],
      );
    }
  for (let x = lx - 2; x <= lx + 2; x++) b.pset(x, ly - ry, body[0]);
}

function front() {
  const b = new P.Buf(S, S);
  // three-quarters on, so its length shows: the head front left, the body sweeping back to the right,
  // smaller as it goes, the stalk rising off its hips and arching over to dangle the lure before it
  stalk(b, [
    [78, 62, 3.4],
    [86, 50, 2.8],
    [82, 37, 2.2],
    [70, 31, 1.8],
    [56, 32, 1.4],
    [46, 36, 1.1],
    [43, 39, 1],
  ]);
  // the far legs first, then the body, back to front
  P.solid(
    b,
    [P.cap(74, 66, 84, 72, 2.6, 2), P.cap(58, 74, 66, 82, 3, 2.4)],
    body,
    { k: 1.3 },
  );
  P.solid(
    b,
    [
      P.ell(76, 63, 7, 4.5),
      P.ell(66, 68, 10, 5.5),
      P.ell(54, 74, 12, 7),
      P.ell(40, 70, 17, 8),
      P.ell(30, 63, 4.5, 4.5),
      P.ell(49, 63, 4.5, 4.5),
      P.cap(30, 76, 18, 84, 3.5, 2.6),
      P.cap(48, 80, 50, 88, 3.4, 2.6),
    ],
    body,
    { k: 1.3 },
  );
  // ember spots down its throat and flank
  for (const [x, y, r] of [
    [36, 77, 1.5],
    [43, 78, 1.8],
    [52, 79, 1.5],
    [60, 74, 1.2],
    [68, 71, 1],
    [75, 66, 1],
  ])
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++)
        if (Math.hypot(xx - x, yy - y) <= r && b.get(xx, yy) >>> 24) b.pset(xx, yy, yy < y ? R.lantern[1] : R.lantern[0]);
  // the fingers: longer than ashling's, splayed out on the ground
  for (const [fx, fy, s] of [
    [17, 85, -1],
    [50, 89, 1],
  ])
    for (const a of [-0.9, -0.35, 0.2, 0.75]) {
      const ang = (s < 0 ? Math.PI : 0) + s * a;
      for (let k = 0; k < 10; k++)
        b.pset(Math.round(fx + Math.cos(ang) * k), Math.round(fy + Math.abs(Math.sin(ang)) * k * 0.4), k === 9 ? body[3] : body[1]);
    }
  // eyes: glossy black, a glint, and the lure's light in them
  for (const ex of [30, 49]) {
    for (let y = 59; y <= 67; y++) for (let x = ex - 4; x <= ex + 4; x++) if (Math.hypot(x - ex, (y - 63) * 1.15) <= 3.4) b.pset(x, y, O);
    b.pset(ex - 1, 61, [255, 255, 255]);
    b.pset(ex - 2, 62, R.fog[1]);
    b.pset(ex + 1, 65, R.lantern[2]);
  }
  // a wide thin mouth, and nostrils
  for (let x = 28; x <= 52; x++) b.pset(x, Math.round(73 - Math.cos((x - 40) / 13) * 1.5), body[0]);
  b.pset(37, 67, body[0]);
  b.pset(43, 67, body[0]);
  // the lure on its thread, hanging in front of it
  for (let y = 39; y <= 41; y++) b.pset(43, y, body[1]);
  lantern(b, 43, 48, 6, 6);
  return P.selout(b, body[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind: a long lean back down the middle, the stalk rising off its rump and arching forward
  // over its head, the lure's glow on the far side
  P.solid(
    b,
    [
      P.ell(32, 54, 14, 10),
      P.ell(32, 40, 10, 7),
      P.cap(19, 50, 6, 56, 3.5, 2.6),
      P.cap(45, 50, 58, 56, 3.5, 2.6),
      P.cap(21, 58, 10, 63, 3.5, 2.6),
      P.cap(43, 58, 54, 63, 3.5, 2.6),
    ],
    body,
    { k: 1.3 },
  );
  for (let x = 25; x <= 39; x++) for (const y of [46, 47]) if (b.get(x, y) >>> 24 && (y === 46 || (x + y) % 2)) b.pset(x, y, body[0]);
  for (const [x, y] of [
    [31, 50],
    [33, 54],
    [31, 58],
  ])
    b.pset(x, y, R.lantern[1]);
  stalk(b, [
    [34, 60, 3.4],
    [44, 48, 2.6],
    [48, 30, 2],
    [44, 14, 1.6],
    [36, 6, 1.2],
    [30, 8, 1],
  ]);
  for (let y = 9; y <= 11; y++) b.pset(30, y, body[1]);
  lantern(b, 30, 17, 5, 6);
  return P.selout(b, body[1], O);
}

module.exports = { cindernewt: front(), cindernewtBack: back() };
