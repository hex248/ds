// ghowl (#14, palowl's evolution), 96x96, head-on: a tall barn owl on long feathered legs, its wings
// half spread like a cape, their hems ragged and greying into tatters. the same cream down, buff cap and
// barred buff wings as palowl. its heart-shaped face disc is hollow like a mask, and through the hole
// there is no head, only a dark night sky with stars. the back: wings spread, the head turned over its
// shoulder, the night showing in the edge of its face.
const { P, RAMPS: R } = require("./palette.cjs");
const { down, buff, inHeart, turned } = require("./palowl.cjs");
const S = 96;
const O = R.outline[0];
const sky = [R.night[0], R.night[1], R.night[2]];
const tatter = [R.slate[2], R.slate[3]];
const clamp = (v) => Math.max(0, Math.min(1, v));

/**
 * a half-spread wing, s = -1 to the viewer's left: the leading edge rises from the shoulder to the wrist
 * and falls to the tip; the feathers hang from it to a ragged hem that greys into tatters
 */
function wing(b, { s, root, span, shoulder, wrist, tip, hem, seed, light }) {
  const edge = (a) =>
    a < 0.5 ? shoulder - (shoulder - wrist) * Math.sin((a / 0.5) * Math.PI * 0.5) : wrist + ((a - 0.5) / 0.5) ** 1.6 * (tip - wrist);
  for (let i = 0; i <= span; i++) {
    const a = i / span;
    const x = root + s * i;
    const top = edge(a);
    // the flight feathers: strips five wide, each with a pointed tip, some longer than others, and
    // ragged strands hanging off the hem
    const k = i % 5;
    const n = P.noise(Math.floor(i / 5) * 1.7, 1, seed);
    const strand = P.hash(i, 2, seed) < 0.3 ? Math.floor(P.hash(i, 3, seed) * 5) : 0;
    const bot = hem + a * 14 + Math.floor(n * 7) + (2 - Math.abs(k - 2)) * 1.5 + strand - (k === 4 ? 2 : 0);
    for (let y = Math.floor(top); y <= bot; y++) {
      const f = (y - top) / Math.max(1, bot - top);
      if (bot - y < 4 && y > top + 6) {
        b.pset(x, y, tatter[bot - y < 2 ? 0 : (x + y) % 2]);
        continue;
      }
      // the coverts near the leading edge lit, the flight feathers below darker, each feather lit on
      // its left and shaded on its right, faintly barred across
      let v = light - f * 0.4 - a * 0.15 + (P.noise(x * 0.3, y * 0.3, seed + 1) - 0.5) * 0.15;
      if (y - top < 2) v += 0.25;
      if (f > 0.35) v += (s < 0 ? 2 - k : k - 2) * 0.06;
      let c = buff[P.band(clamp(v), 3, x, y, 0.3) + 1];
      if (f > 0.45 && (y - Math.floor(a * 10)) % 8 === 0 && k > 0 && k < 4) c = buff[1];
      if (f > 0.55 && k === 4) c = buff[1];
      b.pset(x, y, c);
    }
  }
  // the scalloped edge of the coverts, and pale specks on them
  for (let i = 2; i < span - 2; i++) b.pset(root + s * i, Math.round(edge(i / span) + 8 + (i % 3 === 0 ? 1 : 0)), buff[1]);
  for (let i = 3; i < span - 4; i += 4) b.pset(root + s * i, Math.round(edge(i / span) + 3 + (i % 8 === 3 ? 1 : 0)), down[3]);
}

/** the hollow face: a pale ruff round a hole, and in the hole the night sky and its stars */
function hollow(b, cx, cy, w, h, stars) {
  for (let y = cy - h - 4; y <= cy + h + 4; y++)
    for (let x = cx - w - 4; x <= cx + w + 4; x++) {
      if (!inHeart(x, y, cx, cy, w + 3, h + 3)) continue;
      if (!inHeart(x, y, cx, cy, w, h)) {
        const edge = !inHeart(x, y, cx, cy, w + 1.8, h + 1.8);
        const lit = 0.8 - ((x - cx) / w) * 0.35 - ((y - cy) / h) * 0.3;
        b.pset(x, y, edge ? buff[2] : down[P.band(clamp(lit), 2, x, y, 0.3) + 2]);
        continue;
      }
      // the sky: darkest at the top, a faint glow low down, and the ruff's shadow on its upper left
      const inner = !inHeart(x + 1, y + 1, cx, cy, w, h);
      const g = (y - cy) / h;
      b.pset(x, y, inner ? O : sky[g > 0.35 ? 2 : g > -0.25 && P.bt(x, y) < (g + 0.25) / 0.6 ? 1 : g > -0.25 ? 0 : 0]);
    }
  for (const [x, y, big] of stars) {
    if (!inHeart(x, y, cx, cy, w - 1, h - 1)) continue;
    b.pset(x, y, down[3]);
    if (big) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.pset(x + dx, y + dy, down[2]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  // wings behind everything else, half spread like a cape
  wing(b, { s: -1, root: 42, span: 38, shoulder: 46, wrist: 32, tip: 62, hem: 60, seed: 81, light: 0.85 });
  wing(b, { s: 1, root: 54, span: 38, shoulder: 46, wrist: 32, tip: 62, hem: 60, seed: 83, light: 0.62 });
  // long feathered legs, knock-kneed, and talons
  P.solid(b, [P.cap(43, 74, 45, 84, 3, 2.2), P.cap(53, 74, 51, 84, 3, 2.2)], down, { k: 1.4, ambient: 0.4 });
  for (const s of [-1, 1])
    for (const c of [-1, 0, 1]) {
      const x = 48 + s * 4 + c * 2;
      b.pset(x, 85, down[1]);
      b.pset(x + c, 86, O);
    }
  // the body: a pale breast, a buff mantle over its shoulders
  P.solid(b, [P.ell(48, 61, 12, 16), P.ell(48, 38, 14, 13)], down, { k: 2, ambient: 0.4 });
  for (let y = 24; y <= 52; y++)
    for (let x = 30; x <= 66; x++) {
      if (!(b.get(x, y) >>> 24)) continue;
      const edge = 28 + ((x - 48) / 14) ** 2 * 14 + (P.noise(x * 0.5, 3, 84) - 0.5) * 2;
      if (y > edge) continue;
      b.pset(x, y, buff[y < 29 && x < 50 ? 3 : x > 58 || y > edge - 1 ? 1 : 2]);
    }
  for (const [x, y] of [
    [43, 55],
    [49, 57],
    [54, 54],
    [45, 61],
    [52, 63],
    [47, 67],
    [42, 66],
    [55, 68],
  ])
    b.pset(x, y, buff[2]);
  // the face: hollow, and the night through it
  hollow(b, 48, 38, 11, 10, [
    [44, 33, 1],
    [52, 35],
    [47, 39],
    [43, 42],
    [51, 42],
    [55, 32],
    [48, 45],
  ]);
  return P.selout(b, down[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the wings spread wide off its shoulders, its back between them, and the
  // head turned over its shoulder, three-quarters, so the night shows through its face
  P.solid(b, [P.ell(32, 44, 9, 14)], buff.slice(1), { k: 2, ambient: 0.4 });
  for (let y = 36; y <= 62; y += 6) for (let x = 24; x <= 40; x++) if (b.get(x, y) >>> 24 && x % 4 < 2) b.pset(x, y + (x % 8 < 4 ? 0 : 1), buff[1]);
  wing(b, { s: -1, root: 29, span: 28, shoulder: 32, wrist: 21, tip: 40, hem: 44, seed: 85, light: 0.85 });
  wing(b, { s: 1, root: 35, span: 28, shoulder: 32, wrist: 21, tip: 40, hem: 44, seed: 86, light: 0.6 });
  P.solid(b, [P.ell(32, 18, 13, 12)], buff.slice(1), { k: 2, ambient: 0.4 });
  for (const [x, y] of [
    [28, 34],
    [35, 37],
    [30, 43],
    [37, 49],
    [27, 51],
    [33, 56],
    [36, 12],
    [40, 18],
  ])
    b.pset(x, y, down[3]);
  const t = new P.Buf(64, 64);
  hollow(t, 32, 19, 10, 9, [
    [28, 15, 1],
    [35, 18],
    [30, 22],
    [37, 14],
    [33, 25],
  ]);
  turned(b, t, 25, 7, 10);
  return P.selout(b, buff[2], O);
}

module.exports = { ghowl: front(), ghowlBack: back() };
