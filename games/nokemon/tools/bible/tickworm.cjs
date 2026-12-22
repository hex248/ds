// tickworm (#39), 96x96, side on: a fat woodworm grub curled in a c, its swollen front end and small
// oxblood head capsule tucked down at the left, the body thinning round over the top to a tail that
// curls back under. its skin is a pale waxy cream with mauve shadows, thin enough to see through: down
// its gut, dark against the cream, run the letters of the names it has eaten out of old desks.
// three pairs of tiny legs under its front, and a pair of chisel jaws stained dark.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const fixed = (hexes) => hexes.map((h) => {
  const n = parseInt(h.slice(1), 16);
  return snap(P.col([(n >> 16) & 255, (n >> 8) & 255, n & 255]));
});
// shared down the line: the waxy grub skin (the beetle's dial), the oxblood of its head (the beetle's
// shell) and the ink of the names it eats
const wax = fixed(["#5c3e5a", "#8a6680", "#bc9a9e", "#e2c8b4", "#f6ead6"]);
const blood = fixed(["#2e1624", "#52202e", "#7e3434", "#ac5a42", "#d08a5c"]);
const ink = blood[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a letter of the font, stamped only where there's already body under it */
function glyph(b, x, y, ch, c) {
  const g = P.FONT[ch];
  if (!g) return;
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 3; i++) if (g[j * 3 + i] === "1" && b.get(x + i, y + j) >>> 24) b.pset(x + i, y + j, c);
}

/** the segments along a curve: centre, radius, and the direction of travel at each */
function segments(n, at) {
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const [x, y, r] = at(t);
    const [x1, y1] = at(Math.min(1, t + 0.01));
    const [x0, y0] = at(Math.max(0, t - 0.01));
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    return { x, y, r, tx: (x1 - x0) / d, ty: (y1 - y0) / d };
  });
}

/** the grub's skin: each segment a soft bulge, notched and creased between, the gut showing through */
function grub(b, segs, { gut = [0, segs.length - 1, 0], k = 0.9 } = {}) {
  P.solid(b, segs.map((s) => P.ell(s.x, s.y, s.r, s.r)), wax, { k, ambient: 0.3 });
  // the gut: a dim band along the inside of the curl, seen through the wax
  const [i0, i1, off] = gut;
  const lane = [];
  for (let i = i0; i < i1; i++) {
    const s = segs[i], e = segs[i + 1];
    for (let u = 0; u < 1; u += 0.04) {
      const x = s.x + (e.x - s.x) * u, y = s.y + (e.y - s.y) * u, r = s.r + (e.r - s.r) * u;
      const nx = -(s.ty + (e.ty - s.ty) * u), ny = s.tx + (e.tx - s.tx) * u;
      lane.push([x + nx * off * r, y + ny * off * r]);
      for (let w = -r * 0.3; w <= r * 0.3; w += 0.4) {
        const px = Math.round(x + nx * (off * r + w)), py = Math.round(y + ny * (off * r + w));
        const j = wax.indexOf(b.get(px, py));
        if (j > 1 && (Math.abs(w) < r * 0.24 || (px + py) % 2)) b.pset(px, py, wax[j - 1]);
      }
    }
  }
  // the creases between segments, bowed round the body, notching its outline at each end
  for (let i = 0; i < segs.length - 1; i++) {
    const s = segs[i], e = segs[i + 1];
    const mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2, r = (s.r + e.r) / 2;
    const tx = (s.tx + e.tx) / 2, ty = (s.ty + e.ty) / 2;
    for (let w = -r * 1.2; w <= r * 1.2; w += 0.3) {
      const bow = Math.max(0, 1 - (w / r) ** 2) * 1.2;
      const px = Math.round(mx - ty * w + tx * bow), py = Math.round(my + tx * w + ty * bow);
      const c = b.get(px, py);
      if (!(c >>> 24)) continue;
      if (Math.abs(w) > r * 0.92) {
        b.pset(px, py, 0);
        continue;
      }
      const j = wax.indexOf(c);
      b.pset(px, py, wax[Math.max(0, j - 2)]);
    }
  }
  return lane;
}

/** names in its gut, a letter to a segment from `from` on, seen through the wax as dark ink */
function names(b, segs, word, from = 1, off = 0) {
  [...word].forEach((ch, i) => {
    const s = segs[from + i];
    if (!s || ch === " ") return;
    glyph(b, Math.round(s.x - s.ty * off * s.r) - 1, Math.round(s.y + s.tx * off * s.r) - 2, ch, ink);
  });
}

/** the head capsule: a small glossy oxblood dome, a pale suture, chisel jaws, a dot of an eye */
function head(b, x, y, r, dir = -1, face = true) {
  P.solid(b, [P.ell(x, y, r, r * 0.92)], blood, { k: 1, gloss: 0.5, ambient: 0.25 });
  // the pale y of its suture over the crown
  const sx = x + (face ? dir * 0.8 : 0);
  for (let k = 0; k < r * 0.5; k++) b.pset(Math.round(sx), Math.round(y - r * 0.45 + k), wax[2]);
  for (let k = 1; k < r * 0.5; k++) {
    b.pset(Math.round(sx - k * 0.9), Math.round(y + k * 0.6), wax[2]);
    b.pset(Math.round(sx + k * 0.9), Math.round(y + k * 0.6), wax[2]);
  }
  if (!face) return;
  // the jaws: two dark chisels meeting under the front
  const jx = x + dir * r * 0.55, jy = y + r * 0.6;
  P.solid(b, [P.cap(jx - dir, jy - 1, jx + dir * 2.5, jy + 1.5, 1.6, 0.8)], blood, { k: 0.6, dark: 0.7 });
  b.pset(Math.round(jx + dir * 2.5), Math.round(jy + 1.5), O);
  // the eye: a tiny black dot with a glint, too small for a face
  const ex = Math.round(x + dir * r * 0.35), ey = Math.round(y - r * 0.05);
  b.pset(ex, ey, O);
  b.pset(ex + dir, ey, O);
  b.pset(ex, ey - 1, wax[4]);
}

/** a stubby leg: two pale joints and a dark claw */
function stub(b, x, y, dx, dy) {
  P.solid(b, [P.cap(x, y, x + dx, y + dy, 1.5, 1)], wax, { k: 0.7, dark: 0.85 });
  b.pset(Math.round(x + dx), Math.round(y + dy + 1), blood[1]);
}

// the curl, head to tail: a c over the top, the front end swollen
const curl = (cx, cy, R0, k = 1) => (t) => {
  const a = Math.PI * (1.08 - t * 1.5);
  const r = (12 - t * 7 + Math.sin(t * Math.PI) * 1.2 - (t < 0.1 ? (0.1 - t) * 16 : 0)) * k;
  const R1 = R0 * (1 - t * 0.38);
  return [cx + Math.cos(a) * R1, cy - Math.sin(a) * R1, r];
};

function front() {
  const b = new P.Buf(S, S);
  const segs = segments(10, curl(50, 70, 15));
  // the legs, out from under the swollen front, the far ones first
  stub(b, 40, 83, 0, 4);
  stub(b, 45, 82, 1, 4);
  grub(b, segs, { gut: [1, 8, -0.05] });
  names(b, segs, "JOHN+ANN", 1, -0.05);
  stub(b, 34, 84, -2, 4);
  stub(b, 40, 86, -1, 3);
  // the head, tucked down at the front of the curl
  head(b, 27, 80, 6.6, -1);
  return P.selout(b, wax[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and a bit above: the curl's broad back arched across the frame and nearest us, the
  // names down its spine, the tail tucked at the left and the head down at the right
  const segs = segments(9, (t) => {
    const a = Math.PI * (1.25 - t * 1.4);
    return [31 + Math.cos(a) * 18, 46 - Math.sin(a) * 22, 8 + Math.sin(t * Math.PI) * 4 + t * 3];
  });
  grub(b, segs, { gut: [1, 8, 0] });
  names(b, segs, "RUTH1907", 0);
  stub(b, 47, 58, 2, 4);
  head(b, 50, 57, 6.5, 1, false);
  return P.selout(b, wax[1], O);
}

module.exports = { tickworm: front(), tickwormBack: back(), wax, blood, ink, glyph, names, segments, grub, head, stub, clamp };
