// the ending: the morning after at greywash. the sky (behind the credits), the sun on its own, and the
// calm sea and beach in front, which the sun and the credits come up from behind. all 256 wide.
const { P, RAMPS: R, snap, out } = require("./palette.cjs");
const W = 256;
const HORIZON = 86;
const SHORE = 116;
const SUN = { x: 150 };
const clamp = (v) => Math.max(0, Math.min(1, v));
const hex = (h) => snap(P.col([1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16))));

// the dawn: the night's own purples, warming down to the lanterns' gold
const DAWN = ["#2a2648", "#3c3060", "#5a3c70", "#80486f", "#a85a6a", "#cf7560", "#e89a62", "#f4c47c"].map(hex);
const SEA = ["#2e2c50", "#4a3a62", "#7c4c6c", "#b86c66", "#e8a468", "#f8dc9c"].map(hex);
const SAND = ["#4a3a4e", "#6a4e58", "#8c6660", "#ac8068", "#c89a74"].map(hex);
const LAND = ["#2c2444", "#3a2c50"].map(hex);

function sky() {
  const b = new P.Buf(W, W);
  for (let y = 0; y < HORIZON + 4; y++)
    for (let x = 0; x < W; x++) {
      // the credits go over the top two thirds, so the light keeps to the horizon
      const glow = Math.exp(-(((x - SUN.x) / 90) ** 2)) * 0.1;
      const v = (y / HORIZON) ** 1.9 * 0.92 + glow * (y / HORIZON);
      b.pset(x, y, DAWN[P.band(clamp(v), 8, x, y, 0.3)]);
    }
  // long thin clouds, lit from underneath
  for (const [cx, cy, len, thick] of [[52, 60, 46, 2.4], [96, 68, 30, 1.6], [206, 57, 40, 2.2], [232, 70, 34, 1.8], [24, 74, 30, 1.6], [150, 47, 34, 1.6]])
    for (let x = -len; x <= len; x++) {
      const t = 1 - (x / len) ** 2;
      const h = thick * t * (0.6 + P.noise((cx + x) * 0.09, cy, 701));
      for (let y = -Math.round(h); y <= Math.round(h * 0.5); y++) {
        const px = (cx + x + W) % W, py = cy + y;
        const i = P.band(clamp((py / HORIZON) ** 1.9), 8, px, py, 0);
        b.pset(px, py, y >= Math.round(h * 0.5) ? DAWN[Math.min(7, i + 2)] : DAWN[Math.max(1, i - 1)]);
      }
    }
  return b;
}

/** 64x64 */
function sun() {
  const b = new P.Buf(64, 64);
  const gold = [R.lantern[3], R.lantern[4], hex("#fff4d0")];
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x - 31.5, y - 31.5);
      if (d < 21) b.pset(x, y, gold[d < 15 ? 2 : d < 18.5 ? 1 : 0]);
      else if (d < 31 && P.bt(x, y) < (31 - d) / 13) b.pset(x, y, d < 25 ? R.lantern[3] : DAWN[6]);
    }
  return b;
}

function shore() {
  const b = new P.Buf(W, W);
  const edge = (x) => SHORE + Math.round(Math.sin((x / W) * Math.PI * 4) * 2 + Math.sin((x / W) * Math.PI * 10 + 1) * 1.2);
  for (let y = HORIZON; y < 160; y++)
    for (let x = 0; x < W; x++) {
      if (y < edge(x)) {
        const near = (y - HORIZON) / (SHORE - HORIZON);
        const wave = Math.sin(x * (0.2 - near * 0.1) + y * 1.9 + P.fbm(x * 0.03, y * 0.14, 2, 702) * 8);
        // the sun's road, widening towards the beach
        const road = Math.abs(x - SUN.x + wave * 4) < 7 + near * 16;
        const v = 0.62 - near * 0.34 + wave * 0.13;
        b.pset(x, y, road && wave > -0.35 ? SEA[wave > 0.45 ? 5 : 4] : SEA[P.band(clamp(v), 4, x, y, 0.25)]);
        continue;
      }
      const down = y - edge(x);
      if (down < 2) b.pset(x, y, down ? SEA[4] : SEA[5]);
      else {
        // wet sand first, holding the light, then dry
        const v = down < 7 ? 0.72 - down * 0.05 + Math.exp(-(((x - SUN.x) / 60) ** 2)) * 0.25 : 0.62 - (down - 7) / 62 + (P.fbm(x * 0.05, y * 0.13, 2, 703) - 0.5) * 0.4;
        b.pset(x, y, SAND[P.band(clamp(v), 5, x, y, 0.25)]);
        if (down > 8 && P.hash(x, y, 704) < 0.012) b.pset(x, y, SAND[P.hash(y, x, 705) < 0.5 ? 0 : 4]);
      }
    }
  // the headland, with the dead lighthouse on it
  for (let x = 0; x < 74; x++) {
    const h = Math.round(13 * (1 - x / 74) ** 0.7 + P.noise(x * 0.12, 1, 706) * 3);
    for (let y = HORIZON - h; y < HORIZON + 2; y++) b.pset(x, y, LAND[y === HORIZON - h ? 1 : 0]);
  }
  for (let y = 0; y < 34; y++) {
    const half = 3 + Math.round(y / 13);
    for (let x = -half; x <= half; x++) b.pset(30 + x, HORIZON - 42 + y, x === half ? SEA[3] : LAND[0]);
  }
  for (let x = -5; x <= 5; x++) b.pset(30 + x, HORIZON - 43, LAND[0]);
  for (let y = 0; y < 5; y++) for (let x = -3; x <= 3; x++) b.pset(30 + x, HORIZON - 48 + y, Math.abs(x) === 3 || !y ? LAND[0] : SEA[4]);
  for (let x = -2; x <= 2; x++) b.pset(30 + x, HORIZON - 49, LAND[0]);
  b.pset(30, HORIZON - 50, LAND[0]);
  return b;
}

module.exports = { sky, sun, shore, HORIZON, SHORE, SUN };

if (require.main === module) {
  const { DANCE } = require("./trainers.cjs");
  const b = new P.Buf(240, 160);
  const put = (s, x0, y0) => {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.get(x, y) >>> 24) b.pset(x0 + x, y0 + y, s.get(x, y));
  };
  put(sky(), 0, 0);
  put(sun(), SUN.x - 32, 44);
  put(shore(), 0, 0);
  put(DANCE.up, 36, 62);
  put(require("./ghowl.cjs").ghowl, 116, 62);
  P.save(b.scaled(3), out("sunrise.png"));
}
