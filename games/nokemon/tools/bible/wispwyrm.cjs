// wispwyrm (#6, cindernewt's evolution), 96x96, three-quarters on: a long wingless salamander-dragon
// prowling low, its flat head front left with the same glossy eyes, two swept-back gill frills like horns,
// a low ridge of spines and ember spots down its length. its body runs back to the right and rises into
// the old arching stalk, but at the crown the stalk billows into smoke, greying as it goes, and gives
// out. the lantern still hangs before its face where the lure always was, on nothing: it floats on its
// own in a faint haze of light. the fingers, longer again.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const body = P.hueRamp(5, { hue: 14, shift: 25, sat: 0.32, satDrop: 0.25, light: [0.1, 0.48] }).map(snap);
const smoke = [R.fog[0], R.fog[1]];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a tapering tube along a polyline of [x, y, radius], lit from the top left */
function stalk(b, pts) {
  for (let t = 0; t <= 1; t += 0.005) {
    const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
    const u = t * (pts.length - 1) - i;
    const [x, y, r] = [0, 1, 2].map((k) => pts[i][k] + (pts[i + 1][k] - pts[i][k]) * u);
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if (Math.hypot(xx - x, yy - y) > r) continue;
        const v = 0.55 - ((xx - x) / Math.max(r, 1)) * 0.35 - ((yy - y) / Math.max(r, 1)) * 0.35;
        b.pset(xx, yy, body[P.band(clamp(v), 4, xx, yy, 0.3) + 1]);
      }
  }
}

/** smoke along a polyline of [x, y, radius]: a run of overlapping puffs, each lit on its own so the
 * billows show, the body's colour greying as it goes and the last few breaking away. own layer */
function smokeTrail(b, pts, n, seed) {
  for (let j = 0; j < n; j++) {
    const t = j / (n - 1);
    const f = t * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const u = f - i;
    let [x, y, r] = [0, 1, 2].map((k) => pts[i][k] + (pts[i + 1][k] - pts[i][k]) * u);
    // jostled off the line, and the last ones drift apart and shrink
    x += (P.hash(j, 1, seed) - 0.5) * 2;
    y += (P.hash(j, 2, seed) - 0.5) * 3 - t * t * 2;
    r *= 0.8 + P.hash(j, 3, seed) * 0.4;
    if (t > 0.75) r *= 1.3 - t;
    const ramp = t < 0.12 ? [body[1], body[2], body[3]] : t < 0.3 ? [body[2], body[3], smoke[0]] : [body[3], smoke[0], smoke[1]];
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if (Math.hypot(xx - x, yy - y) > r) continue;
        const v = 0.5 - ((xx - x) / r) * 0.35 - ((yy - y) / r) * 0.5;
        b.pset(xx, yy, ramp[P.band(clamp(v), 3, xx, yy, 0.3)]);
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

/** a faint will-o'-the-wisp glow round the lantern, drawn after the outline */
function glow(b, lx, ly, r) {
  for (let y = ly - r; y <= ly + r; y++)
    for (let x = lx - r; x <= lx + r; x++) {
      if (b.get(x, y) >>> 24) continue;
      const d = Math.hypot(x - lx, (y - ly) * 1.1) / r;
      if (d <= 1 && d > 0.55 && P.bt(x, y) < 0.13) b.pset(x, y, R.lantern[0]);
    }
}

function spots(b, list) {
  for (const [x, y, r] of list)
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++)
        if (Math.hypot(xx - x, yy - y) <= r && b.get(xx, yy) >>> 24) b.pset(xx, yy, yy < y ? R.lantern[1] : R.lantern[0]);
}

function fingers(b, list, len) {
  for (const [fx, fy, s] of list)
    for (const a of [-0.9, -0.35, 0.2, 0.75]) {
      const ang = (s < 0 ? Math.PI : 0) + s * a;
      for (let k = 0; k < len; k++)
        b.pset(Math.round(fx + Math.cos(ang) * k), Math.round(fy + Math.abs(Math.sin(ang)) * k * 0.4), k === len - 1 ? body[3] : body[1]);
    }
}

/** src over dst, both the same size */
function over(dst, src) {
  for (let i = 0; i < src.px.length; i++) if (src.px[i] >>> 24) dst.px[i] = src.px[i];
  return dst;
}

function front() {
  const b = new P.Buf(S, S);
  // the tail off the hips, solid only as far as its crown
  stalk(b, [
    [82, 68, 4.4],
    [90, 57, 3.6],
    [89, 48, 3],
  ]);
  // the far frill, its root hidden behind the head
  stalk(b, [
    [30, 62, 2],
    [39, 55, 1.5],
    [46, 50, 0.9],
  ]);
  // far legs, then the long body back to front: hips, belly, shoulders, head
  P.solid(b, [P.cap(82, 72, 92, 78, 3, 2.4), P.cap(52, 78, 60, 83, 3, 2.4)], body, { k: 1.3 });
  P.solid(
    b,
    [
      P.ell(83, 68, 7, 5.5),
      P.ell(73, 73, 10, 6.5),
      P.ell(60, 76, 11, 7),
      P.ell(46, 74, 9, 7),
      P.ell(27, 71, 17, 8),
      P.ell(18, 64, 4.8, 4.8),
      P.ell(36, 64, 4.8, 4.8),
      P.cap(76, 77, 71, 84, 3.8, 2.8),
      P.cap(47, 78, 41, 86, 4, 3),
    ],
    body,
    { k: 1.3 },
  );
  // the gill frills, swept back off the head like horns, ember-tipped
  stalk(b, [
    [38, 64, 2.4],
    [46, 58, 1.7],
    [53, 55, 1],
  ]);
  for (const [x, y] of [
    [52, 55],
    [53, 55],
    [46, 50],
  ])
    b.pset(x, y, R.lantern[2]);
  // a low ridge of spines down its back
  for (const [x, y] of [
    [58, 69],
    [64, 68],
    [70, 66],
    [76, 64],
  ])
    for (let k = 0; k < 3; k++) for (let w = -2 + k; w <= 1 - k; w++) b.pset(x + w + k, y - k, k === 2 ? body[3] : body[2]);
  spots(b, [
    [26, 79, 1.5],
    [34, 79, 1.7],
    [44, 80, 1.6],
    [54, 82, 1.6],
    [64, 81, 1.4],
    [72, 78, 1.2],
    [80, 73, 1.1],
    [88, 62, 0.8],
  ]);
  fingers(
    b,
    [
      [39, 87, -1],
      [69, 85, 1],
    ],
    12,
  );
  // eyes: glossy black, a glint, and the lure's light in them
  for (const ex of [18, 36]) {
    for (let y = 60; y <= 68; y++) for (let x = ex - 4; x <= ex + 4; x++) if (Math.hypot(x - ex, (y - 64) * 1.15) <= 3.4) b.pset(x, y, O);
    b.pset(ex - 1, 62, [255, 255, 255]);
    b.pset(ex - 2, 63, R.fog[1]);
    b.pset(ex + 1, 66, R.lantern[2]);
  }
  for (let x = 13; x <= 43; x++) b.pset(x, Math.round(75 - Math.cos((x - 28) / 15) * 1.5), body[0]);
  b.pset(25, 69, body[0]);
  b.pset(31, 69, body[0]);
  lantern(b, 24, 45, 7, 7);
  // and past its crown the tail goes on as smoke, breaking up well short of the lantern
  const s = new P.Buf(S, S);
  smokeTrail(
    s,
    [
      [89, 49, 3],
      [87, 43, 3.6],
      [80, 39, 4.2],
      [70, 38, 4.6],
      [60, 39, 4.6],
      [51, 41, 4.4],
      [42, 44, 3.6],
    ],
    10,
    31,
  );
  const out = over(P.selout(s, smoke[0], O), P.selout(b, body[1], O));
  glow(out, 25, 46, 12);
  return out;
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind: a long lean back, the frills flaring off its head, the tail rising off its rump and
  // giving out to smoke overhead; the lantern floats on, out in front, held by nothing
  stalk(b, [
    [38, 60, 3.8],
    [49, 48, 3],
    [52, 34, 2.4],
  ]);
  P.solid(
    b,
    [
      P.ell(32, 54, 15, 10),
      P.ell(32, 40, 10, 7),
      P.cap(19, 50, 6, 56, 3.6, 2.6),
      P.cap(45, 50, 58, 56, 3.6, 2.6),
      P.cap(21, 58, 10, 63, 3.6, 2.6),
      P.cap(43, 58, 54, 63, 3.6, 2.6),
    ],
    body,
    { k: 1.3 },
  );
  for (const s of [-1, 1])
    stalk(b, [
      [32 + s * 7, 38, 2],
      [32 + s * 13, 33, 1.4],
      [32 + s * 17, 31, 0.8],
    ]);
  b.pset(15, 31, R.lantern[2]);
  b.pset(49, 31, R.lantern[2]);
  for (let x = 25; x <= 39; x++) for (const y of [46, 47]) if (b.get(x, y) >>> 24 && (y === 46 || (x + y) % 2)) b.pset(x, y, body[0]);
  for (const [x, y] of [
    [31, 51],
    [33, 55],
    [31, 59],
  ])
    b.pset(x, y, R.lantern[1]);
  lantern(b, 18, 14, 5, 6);
  const s = new P.Buf(64, 64);
  smokeTrail(
    s,
    [
      [52, 34, 2.4],
      [51, 26, 3],
      [47, 18, 3.4],
      [40, 13, 3.4],
      [31, 12, 2.6],
    ],
    8,
    37,
  );
  const out = over(P.selout(s, smoke[0], O), P.selout(b, body[1], O));
  glow(out, 19, 15, 9);
  return out;
}

module.exports = { wispwyrm: front(), wispwyrmBack: back() };
