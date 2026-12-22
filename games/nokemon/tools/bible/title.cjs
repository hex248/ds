// the title screen: greywash at night. `dark` is what's always there; `lit` is only what the lighthouse's
// beam shows as it passes (the game shows it through a window shaped like the beam, half see-through):
// haze, the name in full light, the wet sand, and whoever is standing on it. 256 wide, the screen 240x160.
const { P, RAMPS: R, snap, out } = require("./palette.cjs");
const { cloaked } = require("./scene.cjs");
const W = 256;
const SEA = 100;
const SHORE = 128;
const LAMP = { x: 33, y: 45 };
const NAME = { x: 66, y: 27 };
const clamp = (v) => Math.max(0, Math.min(1, v));
const hex = (h) => snap(P.col([1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16))));

// --- the name, lettered by hand: strokes with a broad pen, in units of a pixel, baseline at 34 --------

/** each letter's strokes: points along a curve, and the pen's half width at each end */
const arc = (cx, cy, rx, ry, a, b, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry];
  });
const LETTERS = [
  // N: two tall posts, the second dropping below the line like a root
  { w: 25, strokes: [[[[4, 35], [4, 5]], 2.5, 2.2], [[[3, 5], [19, 33]], 2.6, 2.8], [[[20, 38], [20, 3]], 1.1, 2.3], [[[0.5, 35], [7.5, 35]], 0.9, 0.9], [[[0, 4], [5, 5]], 0.8, 1.6]] },
  { w: 19, strokes: [[arc(9, 24, 7, 9.2, 0, 360, 40), 2.2, 2.2]] },
  { w: 18, strokes: [[[[4, 35], [4, 2]], 2.4, 2.1], [[[5, 25], [14, 14]], 1.5, 1.7], [[[7, 22], [15, 34]], 1.8, 2.3], [[[1, 35], [7, 35]], 0.9, 0.9]] },
  // é: its accent is a flame
  { w: 19, strokes: [[arc(9, 24, 6.8, 9.2, 22, 352, 36), 1.5, 2.4], [[[3, 23.5], [15, 22]], 1.3, 1.5]], flame: [11.5, 8] },
  { w: 29, strokes: [[[[4, 35], [4, 16]], 2.4, 2.2], [arc(9.2, 21, 5.2, 6, 180, 360), 1.6, 2.2], [[[14.4, 21], [14.4, 35]], 2.2, 2.3], [arc(19.6, 21, 5.2, 6, 180, 360), 1.6, 2.2], [[[24.8, 21], [24.8, 35]], 2.2, 2.4]] },
  // o: shut, like an eye
  { w: 19, strokes: [[arc(9, 24, 7, 9.2, 0, 360, 40), 2.2, 2.2]], shut: [9, 24] },
  { w: 20, strokes: [[[[4, 35], [4, 16]], 2.4, 2.2], [arc(10, 21.5, 6, 6.5, 180, 360), 1.6, 2.3], [[[16, 21.5], [16, 38]], 2.3, 1.2]] },
];
const NAME_W = LETTERS.reduce((w, l) => w + l.w, 0);

/** which part of the name covers a pixel: 1 the letters, 2 the flame, 3 the shut eye's lash line */
const nameAt = (() => {
  const S = 4;
  const w = NAME_W + 4, h = 44;
  const hits = new Map();
  const count = (x, y, k) => {
    const key = `${Math.floor(x / S)},${Math.floor(y / S)},${k}`;
    hits.set(key, (hits.get(key) ?? 0) + 1);
  };
  let left = 0;
  for (const letter of LETTERS) {
    const segments = letter.strokes.flatMap(([pts, a, b]) =>
      pts.slice(1).map((p, i) => ({ p: pts[i], q: p, ra: a + ((b - a) * i) / (pts.length - 1), rb: a + ((b - a) * (i + 1)) / (pts.length - 1) })),
    );
    for (let y = 0; y < h * S; y++)
      for (let x = 0; x < (letter.w + 3) * S; x++) {
        const px = (x + 0.5) / S, py = (y + 0.5) / S;
        const on = segments.some(({ p, q, ra, rb }) => {
          const dx = q[0] - p[0], dy = q[1] - p[1];
          const t = clamp(((px - p[0]) * dx + (py - p[1]) * dy) / (dx * dx + dy * dy || 1));
          return Math.hypot(px - p[0] - dx * t, py - p[1] - dy * t) < ra + (rb - ra) * t;
        });
        if (on) count(x + left * S, y, 1);
        if (letter.flame) {
          const [fx, fy] = letter.flame;
          const u = (py - fy) / 5.5;
          if (Math.abs(u) < 1 && Math.abs(px - fx - u * -1.2) < 2.6 * Math.sqrt(1 - u * u) * (u < 0 ? 1 + u * 0.7 : 1)) count(x + left * S, y, 2);
        }
        if (letter.shut) {
          const [ex, ey] = letter.shut;
          const u = (px - ex) / 5;
          if (Math.abs(u) < 1 && Math.abs(py - ey - 2.2 * (1 - u * u)) < 0.75) count(x + left * S, y, 3);
        }
      }
    left += letter.w;
  }
  const map = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (const k of [1, 3, 2]) if ((hits.get(`${x},${y},${k}`) ?? 0) >= (S * S) / 2) map[y * w + x] = k;
  return (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : map[y * w + x]);
})();

/** the name onto a buffer: colours for its lit top, its body and its foot, and the flame's two */
function name(b, x0, y0, { top, body, foot, flame, heart, lash, edge }) {
  for (let y = -1; y < 45; y++)
    for (let x = -1; x < NAME_W + 5; x++) {
      const k = nameAt(x, y);
      if (!k) {
        if (edge && [[1, 0], [-1, 0], [0, 1], [0, -1], [-1, -1]].some(([a, c]) => nameAt(x + a, y + c))) b.pset(x0 + x, y0 + y, edge);
        continue;
      }
      let c = y < 16 ? top : y < 29 ? body : foot;
      if (k === 1 && nameAt(x, y - 1) !== 1) c = top;
      if (k === 2) c = nameAt(x - 1, y) === 2 && nameAt(x + 1, y) === 2 && y > 6 ? heart : flame;
      if (k === 3) c = lash;
      b.pset(x0 + x, y0 + y, c);
    }
}

// --- the place ------------------------------------------------------------------------------------------

const NIGHT = ["#0b0c18", "#10122a", "#181a38", "#212348", "#2c2c56"].map(hex);
const WATER = ["#0c1220", "#121c30", "#1a2a40", "#273c50", "#3a5464"].map(hex);
const SAND = ["#14141f", "#1c1c2a", "#262636", "#333242"].map(hex);
/** what's under the water */
const GLOW = [hex("#2c1020"), hex("#40101c")];
/** where it is: 128x32, its own sprites, so the game can bring it up and let it go again */
const UNDER = { x: 122, y: 98, w: 128, h: 32 };
const shoreline = (x) => SHORE + Math.round(Math.sin((x / W) * Math.PI * 4 + 1) * 2.4 + Math.sin((x / W) * Math.PI * 10) * 1.1);
const headland = (x) => SEA + 4 - Math.round(20 * clamp((86 - x) / 60) ** 0.8 + (P.noise(x * 0.13, 2, 721) - 0.3) * 3);
/** the lighthouse's half width at a row, or 0 */
const tower = (y) => {
  if (y >= 51 && y < 88) return 4 + (y - 51) / 13;
  if (y === 50) return 7;
  if (y >= 41 && y < 50) return 4;
  if (y >= 36 && y < 41) return (y - 35) * 0.9;
  return 0;
};

function dark() {
  const b = new P.Buf(W, W);
  for (let y = 0; y < SEA; y++)
    for (let x = 0; x < W; x++) {
      const cloud = P.fbm(x * 0.017, y * 0.06, 3, 722);
      const v = (y / SEA) * 0.62 + (cloud - 0.5) * 0.7;
      b.pset(x, y, NIGHT[P.band(clamp(v), 5, x, y, 0.3)]);
      if (cloud < 0.47 && y < 84 && P.hash(x, y, 723) < 0.0045) b.pset(x, y, P.hash(y, x, 724) < 0.35 ? R.bone[2] : R.stone[3]);
    }
  for (let y = SEA; y < 160; y++)
    for (let x = 0; x < W; x++) {
      const edge = shoreline(x);
      if (y < edge) {
        const near = (y - SEA) / (SHORE - SEA);
        const wave = Math.sin(x * (0.19 - near * 0.09) + y * 1.8 + P.fbm(x * 0.03, y * 0.13, 2, 725) * 9);
        b.pset(x, y, WATER[wave > 0.86 ? 3 : wave > 0.45 ? 2 : wave > -0.3 ? 1 : 0]);
        continue;
      }
      const down = y - edge;
      const v = 0.5 - down / 60 + (P.fbm(x * 0.05, y * 0.14, 2, 726) - 0.5) * 0.7;
      b.pset(x, y, down < 1 ? WATER[4] : down < 2 ? WATER[3] : down < 4 ? SAND[1] : SAND[P.band(clamp(v), 4, x, y, 0.28)]);
    }
  // the headland and the tower on it
  for (let x = 0; x < 88; x++)
    for (let y = headland(x); y < SEA + 3 + Math.round(P.noise(x * 0.2, 3, 727) * 2); y++) b.pset(x, y, y === headland(x) ? NIGHT[2] : NIGHT[0]);
  for (let y = 34; y < 88; y++) {
    const half = tower(y);
    if (!half) continue;
    for (let x = Math.ceil(-half); x <= half; x++) {
      const glass = y >= 42 && y < 49 && Math.abs(x) < 3.5;
      const band = y >= 51 && Math.floor((y - 51) / 9) % 2 === 0;
      b.pset(LAMP.x + x, y, glass ? R.lantern[Math.abs(x) < 2 ? 4 : 3] : x < -half * 0.3 ? (band ? NIGHT[4] : NIGHT[3]) : band ? NIGHT[3] : NIGHT[1]);
    }
  }
  // marram on the near dunes
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(P.hash(i, 1, 728) * W);
    const side = x < 74 || x > 206;
    const y = 160 - Math.floor(P.hash(i, 2, 729) * (side ? 16 : 5));
    const tall = (side ? 9 : 4) + P.hash(i, 3, 730) * 6;
    const lean = (P.hash(i, 4, 731) - 0.2) * 5;
    for (let k = 0; k < tall; k++) b.pset(Math.round(x + lean * (k / tall) ** 2), y - k, k > tall - 3 ? SAND[3] : NIGHT[k % 3 ? 0 : 1]);
  }
  name(b, NAME.x, NAME.y, { top: R.bone[1], body: R.bone[0], foot: R.stone[1], flame: R.lantern[1], heart: R.lantern[2], lash: R.bone[0], edge: NIGHT[0] });
  return b;
}

/** something under the sea, well out: only the troughs of the waves show it */
function under() {
  const b = new P.Buf(UNDER.w, UNDER.h);
  for (let y = Math.max(UNDER.y, SEA); y < UNDER.y + UNDER.h; y++)
    for (let x = UNDER.x; x < UNDER.x + UNDER.w; x++) {
      if (y >= shoreline(x)) continue;
      const near = (y - SEA) / (SHORE - SEA);
      const wave = Math.sin(x * (0.19 - near * 0.09) + y * 1.8 + P.fbm(x * 0.03, y * 0.13, 2, 725) * 9);
      const d = Math.hypot((x - 186) / 46, (y - 114) / 9);
      if (wave <= 0.45 && d < 1 && P.bt(x, y) < (1 - d) * 1.5) b.pset(x - UNDER.x, y - UNDER.y, GLOW[d < 0.55 && wave > -0.3 ? 1 : 0]);
    }
  return b;
}

/** where the watchers stand on the sand, by their feet */
const WATCHERS = [[104, 141], [121, 138], [140, 143], [163, 139], [197, 142]];

function lit() {
  const b = new P.Buf(W, W);
  const HAZE = ["#5a5670", "#7c7484", "#a89a90", "#d8c49c"].map(hex);
  for (let y = 0; y < 160; y++)
    for (let x = 0; x < W; x++) {
      const far = Math.hypot(x - LAMP.x, (y - LAMP.y) * 1.3);
      const grain = P.fbm(x * 0.03, y * 0.09, 3, 732);
      // brightest by the lamp, thinning out, in drifts
      const v = clamp(1.05 - far / 250 + (grain - 0.5) * 0.7);
      if (y < SEA) {
        b.pset(x, y, HAZE[P.band(v, 4, x, y, 0.35)]);
        continue;
      }
      const edge = shoreline(x);
      if (y < edge) {
        const near = (y - SEA) / (SHORE - SEA);
        const wave = Math.sin(x * (0.19 - near * 0.09) + y * 1.8 + P.fbm(x * 0.03, y * 0.13, 2, 725) * 9);
        b.pset(x, y, wave > 0.7 ? HAZE[3] : wave > 0.2 ? R.water[4] : R.water[2]);
      } else b.pset(x, y, y - edge < 2 ? R.surf[2] : HAZE[P.band(clamp(v * 0.75 + (P.fbm(x * 0.05, y * 0.14, 2, 726) - 0.5) * 0.5), 4, x, y, 0.28)]);
    }
  // the tower and its hill stay dark against it
  for (let x = 0; x < 88; x++) for (let y = headland(x); y < SEA + 3; y++) b.pset(x, y, NIGHT[1]);
  for (let y = 34; y < 88; y++) for (let x = Math.ceil(-tower(y)); x <= tower(y) && tower(y); x++) b.pset(LAMP.x + x, y, y >= 42 && y < 49 && Math.abs(x) < 3.5 ? R.bone[4] : NIGHT[2]);
  // the watchers, and their long shadows away from the lamp
  const figure = cloaked(false);
  for (const [fx, fy] of WATCHERS) {
    for (let k = 0; k < 15; k++) for (let w = 0; w < 7 - k * 0.3; w++) b.pset(fx + 4 + k + w, fy - 1 + Math.round(k * 0.35), NIGHT[1]);
    for (let y = 0; y < figure.h; y++) for (let x = 0; x < figure.w; x++) if (figure.get(x, y) >>> 24) b.pset(fx - (figure.w >> 1) + x, fy - figure.h + 2 + y, NIGHT[x < figure.w * 0.45 ? 1 : 0]);
  }
  name(b, NAME.x, NAME.y, { top: hex("#fffbe8"), body: hex("#fff0c4"), foot: hex("#f4d48c"), flame: R.lantern[3], heart: hex("#fffbe8"), lash: hex("#fff0c4"), edge: NIGHT[0] });
  return b;
}

/** how far across each row the beam reaches: from the lamp out, `spread` pixels wider a pixel */
const inBeam = (x, y, spread, reach) => x >= LAMP.x && x < LAMP.x + reach && Math.abs(y - LAMP.y) < 2 + (x - LAMP.x) * spread;

module.exports = { dark, lit, under, UNDER, LAMP };

if (require.main === module) {
  const mix = (a, c, k) => {
    const p = P.unpack(a), q = P.unpack(c);
    return P.col(p.map((v, i) => Math.round(v * (1 - k) + q[i] * k)).slice(0, 3));
  };
  const d = dark(), l = lit(), u = under();
  for (let y = 0; y < u.h; y++) for (let x = 0; x < u.w; x++) if (u.get(x, y) >>> 24) d.pset(UNDER.x + x, UNDER.y + y, u.get(x, y));
  const frame = (spread, reach, k) => {
    const b = new P.Buf(240, 160);
    for (let y = 0; y < 160; y++) for (let x = 0; x < 240; x++) b.pset(x, y, k && inBeam(x, y, spread, reach) ? mix(d.get(x, y), l.get(x, y), k) : d.get(x, y));
    return b;
  };
  P.save(
    P.sheet(
      [
        { buf: frame(0, 0, 0), label: "DARK", scale: 3 },
        { buf: frame(1.6, 240, 0.45), label: "THE BEAM COMING ROUND", scale: 3 },
        { buf: frame(0.34, 240, 0.55), label: "ACROSS THE NAME", scale: 3 },
        { buf: P.crop(l, 0, 0, 240, 160), label: "WHAT IT SHOWS", scale: 3 },
      ],
      { cols: 2, gap: 8 },
    ),
    out("title.png"),
  );
  console.log("dark", P.colorCount(d).length, "lit", P.colorCount(l).length);
}
