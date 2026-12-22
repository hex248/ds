// traces renders of our posed 3d figure (tools/figure, rendered into build/figure) into pixel art.
// each k x k block of a render becomes one pixel. its region comes from the flat id pass and its
// shade from the lit render, banded into that region's ramp (bands shared across a set of frames so
// they match) and smoothed. then a 1px outline, plus a line on the far side wherever one part passes
// in front of another, from per-pixel depth.
const { P, RAMPS: R } = require("./palette.cjs");
const O = R.outline[0];

// id colours as rendered (linear 0.5 comes out as 188 in srgb)
const IDS = {
  skin: [255, 0, 0], shirt: [0, 255, 0], jeans: [0, 0, 255], band: [255, 255, 0],
  hair: [255, 0, 255], jar: [0, 255, 255], strap: [255, 188, 0], eye: [255, 255, 255],
  // the costumes' own (figure/dress.js)
  hat: [188, 0, 255], gear: [0, 188, 255], beard: [255, 0, 188], coat: [188, 255, 0], boot: [0, 255, 188],
};
const RAMP = {
  skin: [R.skin[1], R.skin[2], R.skin[3]],
  shirt: R.shirt,
  hair: R.hair,
  jeans: R.denim,
  band: [R.shoe[0], R.shoe[1], R.shoe[1]],
  strap: [R.leather[0], R.leather[1], R.leather[1]],
  jar: [R.fog[0], R.fog[1], R.fog[2]],
  eye: [R.bone[3], R.bone[4], R.bone[4]],
  hat: R.shirt,
  gear: [R.outline[0], R.night[1], R.stone[3]],
  beard: R.hair,
  coat: R.shirt,
  boot: [R.wood[0], R.wood[1], R.wood[2]],
};
const NAMES = Object.keys(IDS);
const HAIR_PART = 4;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const classify = (c) => {
  const [r, g, b] = P.unpack(c);
  let best = null, bd = Infinity;
  for (const n of NAMES) {
    const [ir, ig, ib] = IDS[n], d = (r - ir) ** 2 + (g - ig) ** 2 + (b - ib) ** 2;
    if (d < bd) { bd = d; best = n; }
  }
  return best;
};
const luma = (c) => { const [r, g, b] = P.unpack(c); return 0.3 * r + 0.59 * g + 0.11 * b; };

function sample({ lit, id }, w, h, k) {
  const idImg = P.load(id), litImg = P.load(lit);
  const cells = [];
  for (let by = 0; by < h; by++) for (let bx = 0; bx < w; bx++) {
    const n = {}, sum = {};
    let solid = 0;
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
      const px = bx * k + x, py = by * k + y, c = idImg.get(px, py);
      if (c >>> 24 < 128) continue;
      solid++;
      const r = classify(c);
      n[r] = (n[r] ?? 0) + 1;
      sum[r] = (sum[r] ?? 0) + luma(litImg.get(px, py));
    }
    if (solid < k * k * 0.42) { cells.push(null); continue; }
    const r = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    cells.push({ k: r, l: sum[r] / n[r] });
  }
  // tidy the silhouette: drop 1px nubs, fill 1px notches
  for (let pass = 0; pass < 2; pass++) {
    const prev = cells.slice(), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : prev[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ns = N4.map(([dx, dy]) => at(x + dx, y + dy)).filter(Boolean);
      if (at(x, y) && ns.length <= 1 && y < h - 1) cells[y * w + x] = null;
      else if (!at(x, y) && ns.length >= 3) cells[y * w + x] = { ...ns[0] };
    }
  }
  straighten(cells, w, h, "strap", "shirt");
  return cells;
}

// a strap follows the mesh's faces, so its edges step. refit it as a clean band: the best-fit line
// through its pixels, as thick as it was on average, painted only over the shirt.
function straighten(cells, w, h, band, under) {
  const pts = [];
  for (let i = 0; i < cells.length; i++) if (cells[i]?.k === band) pts.push([i % w, Math.floor(i / w), cells[i].l]);
  if (pts.length < 10) return;
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(ang), uy = Math.sin(ang);
  const along = pts.map(([x, y]) => (x - mx) * ux + (y - my) * uy);
  const lo = Math.min(...along), hi = Math.max(...along), len = hi - lo + 1;
  const half = Math.max(0.75, pts.length / len / 2);
  const l = pts.reduce((a, p) => a + p[2], 0) / pts.length;
  const fill = (x, y) => {
    for (let r = 1; r < 4; r++) for (const [dx, dy] of [[-uy * r, ux * r], [uy * r, -ux * r]]) {
      const c = cells[Math.round(y + dy) * w + Math.round(x + dx)];
      if (c && c.k === under) return { ...c };
    }
    return null;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = cells[i];
    if (!c || (c.k !== band && c.k !== under)) continue;
    const t = (x - mx) * ux + (y - my) * uy, d = Math.abs(-(x - mx) * uy + (y - my) * ux);
    const on = d <= half && t >= lo - 1 && t <= hi + 1;
    if (on && c.k === under) cells[i] = { k: band, l };
    else if (!on && c.k === band) cells[i] = fill(x, y) ?? { k: under, l: c.l };
  }
}

// frames: [{ lit, id, depth, part }] (png paths, and per-pixel arrays w*h long).
// opt.bands: [lo, hi] quantiles for the shade bands; opt.open: edges cut by the frame (no outline).
// opt.smooth: how many smoothing passes over the bands. opt.blur: { region: radius } blurs a region's
// shading first, for cloth that should drape over the body's forms rather than follow them.
// opt.lights: { region: quantile } keeps a region's lightest shade for less of it.
// opt.ramps: { region: [dark, mid, light] } recolours regions, for someone other than the player.
function trace(frames, { w, h, k = 8, bands: [qlo, qhi] = [0.35, 0.8], open = { bottom: true }, smooth: passes = 1, blur = {}, ramps = {}, lights = {} } = {}) {
  const ramp = { ...RAMP, ...ramps };
  const sampled = frames.map((f) => sample(f, w, h, k));
  for (const cells of sampled) for (const [region, r] of Object.entries(blur)) {
    const l = cells.map((c) => c?.l);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = cells[y * w + x];
      if (c?.k !== region) continue;
      let sum = 0, n = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || cells[ny * w + nx]?.k !== region) continue;
        sum += l[ny * w + nx]; n++;
      }
      c.l = sum / n;
    }
  }
  const bands = {};
  for (const r of NAMES) {
    const ls = sampled.flat().filter((c) => c && c.k === r).map((c) => c.l).sort((a, b) => a - b);
    if (!ls.length) continue;
    const q = (t) => ls[Math.min(ls.length - 1, Math.floor(t * ls.length))];
    bands[r] = [q(qlo), q(lights[r] ?? qhi)];
  }
  return sampled.map((cells, fi) => {
    const { depth, part } = frames[fi];
    const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const at = (x, y) => (inside(x, y) ? cells[y * w + x] : null);
    const idx = (x, y) => y * w + x;
    const band = new Int8Array(w * h).fill(-1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (!c) continue;
      const [lo, hi] = bands[c.k];
      band[idx(x, y)] = c.l < lo ? 0 : c.l > hi ? 2 : 1;
    }
    // a cell takes the most common band among its region's neighbours
    let smooth = band;
    for (let pass = 0; pass < passes; pass++) {
      const prev = smooth;
      smooth = prev.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = at(x, y);
        if (!c) continue;
        const votes = [0, 0, 0];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const n = at(x + dx, y + dy);
          if (n && n.k === c.k) votes[prev[idx(x + dx, y + dy)]] += dx === 0 && dy === 0 ? 1.5 : 1;
        }
        smooth[idx(x, y)] = votes.indexOf(Math.max(...votes));
      }
    }
    const out = new P.Buf(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = at(x, y);
      if (c) out.pset(x, y, ramp[c.k][smooth[idx(x, y)]]);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      const edge = N4.some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (!inside(nx, ny)) return !((ny >= h && open.bottom) || (nx >= w && open.right) || (nx < 0 && open.left) || (ny < 0 && open.top));
        return !at(nx, ny);
      });
      const i = idx(x, y), d = depth[i];
      const behind = d > 0 && N4.some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (!inside(nx, ny)) return false;
        const j = idx(nx, ny);
        return depth[j] > 0 && part[j] !== part[i] && part[j] !== HAIR_PART && part[i] !== HAIR_PART && d - depth[j] > 0.04;
      });
      if (edge || behind) out.pset(x, y, O);
    }
    return out;
  });
}

module.exports = { trace, RAMP, O };
