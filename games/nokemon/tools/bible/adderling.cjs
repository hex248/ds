// adderling (#47), 96x96, three-quarters on and from above: a small adder curled in a loose coil on
// the heath path, basking, its neck up out of the coil and its head turned to you. straw-gold scales
// with the dark zigzag down its back, but the zigzag isn't even: its strokes are long and short,
// steep and shallow, like letters in a hand nobody can quite read. a dark v on its crown, a copper
// eye with a slit pupil under a stern brow, a flick of red tongue. from behind and above, its coils
// spread out and the word along its back is the whole picture.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { sd, render, tone } = require("./ringcap.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

const straw = P.hueRamp(5, { hue: 46, shift: 26, sat: 0.4, satDrop: 0.3, light: [0.16, 0.7] }).map(snap);
const peat = P.hueRamp(4, { hue: 165, shift: 20, sat: 0.16, satDrop: 0.2, light: [0.07, 0.3] }).map(snap);
const ember = P.hueRamp(3, { hue: 12, shift: 14, sat: 0.62, satDrop: 0.2, light: [0.3, 0.58] }).map(snap);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crossv = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * a snake's body along points [x, y, z, r], tail first: its distance, and for a point on it how far
 * along the body it is (s, from the tail) and its angle round the body (a: 0 on the spine, +-pi on
 * the belly, positive on its right)
 */
function body(pts, flip = 1) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1]).slice(0, 3)));
  const near = (p) => {
    let best = { d: 1e9 };
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const d = sd.cone(p, a, b, a[3], b[3]);
      if (d < best.d) best = { d, i };
    }
    return best;
  };
  return {
    length: cum[cum.length - 1],
    sdf: (p) => near(p).d,
    at: (p) => {
      const { i } = near(p);
      const a = pts[i], b = pts[i + 1];
      const ab = sub(b, a);
      const t = clamp(dot(sub(p, a), ab) / dot(ab, ab));
      const c = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
      const T = unit(ab);
      // the spine faces up, or on a rearing neck, back away from where it faces
      const ref = [0, -1, -flip * Math.max(0, Math.abs(T[1]) - 0.3) * 3];
      const up = unit(sub(ref, T.map((v) => v * dot(ref, T))));
      const side = crossv(T, up);
      const rad = sub(p, c);
      return { s: cum[i] + (cum[i + 1] - cum[i]) * t, a: Math.atan2(dot(rad, side), dot(rad, up)), r: a[3] + (b[3] - a[3]) * t };
    },
  };
}

/** a smooth path through control points [x, y, z, r], sampled every `step` (catmull-rom) */
function path(ctrl, step = 1.2) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push(p1.map((_, j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

/**
 * the zigzag: strokes of `widths` along the body, each swinging to `amps` (radians off the spine,
 * alternating sides), so it's uneven like handwriting. returns how far a point at (s, a) is inside
 * the dark band (> 0 is in it)
 */
function zigzag(strokes, { from = 0, w = 0.42 } = {}) {
  const marks = [];
  let s = from, side = 1, prev = 0;
  for (const [len, amp] of strokes) {
    marks.push({ s0: s, s1: s + len, a0: prev, a1: amp * side });
    prev = amp * side;
    side = -side;
    s += len;
  }
  return (s, a, r) => {
    const m = marks.find((m) => s >= m.s0 && s < m.s1);
    if (!m) return -1;
    const k = (s - m.s0) / (m.s1 - m.s0);
    const centre = m.a0 + (m.a1 - m.a0) * k;
    // the band's width measured across the stroke, so steep strokes don't thin out
    const steep = Math.abs(m.a1 - m.a0) * r / (m.s1 - m.s0);
    return w * Math.sqrt(1 + steep * steep) - Math.abs(a - centre);
  };
}

/** where a world point lands on screen, for a render with this tilt and pivot */
const project = (p, tilt, pivot) => [p[0], pivot[1] + Math.cos(tilt) * (p[1] - pivot[1]) + Math.sin(tilt) * p[2]];

/** lay `top` over `b`, with a dark line round it wherever it crosses what's already drawn */
function over(b, top) {
  const lined = P.selout(top, O, O);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const p = top.get(x, y);
      if (p >>> 24) b.pset(x, y, p);
      else if (lined.get(x + 1, y + 1) >>> 24 && b.get(x, y) >>> 24) b.pset(x, y, O);
    }
}

const line = (b, x0, y0, x1, y1, c) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) b.pset(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
};

/**
 * the head, face on and from a little above: a broad flat viper's head, wide across the cheeks, a
 * short round snout, the v on its crown pointing down to it, the eyes out on the sides under stern
 * brows, the dark stripe back from each, a forked tongue. s scales it; `eye` is [iris, lit iris],
 * `mark` the colour of the v and the stripes; `hooded` drops the brows low over the eyes.
 * from behind (back): the crown and its v, the arms of it towards you, and the cheeks
 */
function drawHead(b, hx, hy, { s = 1, scale = straw, dark = peat, mark = dark[0], eye = [ember[1], ember[2]], hooded = false, back = false, tongue = true } = {}) {
  const t = new P.Buf(b.w, b.h);
  const Y = (dy) => hy + dy * s;
  const X = (dx) => hx + dx * s;
  if (back) {
    // seen from above and behind it's an arrowhead pointing away: the jaw wide, the snout up the screen
    P.solid(t, [P.ell(hx, Y(1), 5.6 * s, 3.8 * s), P.ell(X(-3.4), Y(1.6), 3.4 * s, 2.8 * s), P.ell(X(3.4), Y(1.6), 3.4 * s, 2.8 * s), P.ell(hx, Y(-3.4), 3.4 * s, 3.6 * s)], scale, { k: 1.2, ambient: 0.42 });
    for (const d of [-1, 1]) {
      line(t, X(d * 0.4), Y(-2.8), X(d * 3.8), Y(3), mark);
      line(t, X(d * 5.4), Y(-0.4), X(d * 6.4), Y(2.4), mark);
      // the brow's edge, out past the eye
      t.pset(Math.round(X(d * 3.4)), Math.round(Y(-1.6)), scale[scale.length - 1]);
    }
    over(b, t);
    return;
  }
  P.solid(t, [P.ell(hx, Y(-1), 7.4 * s, 4.6 * s), P.ell(X(-4), Y(0.6), 4 * s, 3.4 * s, 0.5), P.ell(X(4), Y(0.6), 4 * s, 3.4 * s, -0.5), P.ell(hx, Y(2.6), 4.4 * s, 3.4 * s)], scale, { k: 1.4, ambient: 0.42 });
  for (const d of [-1, 1]) {
    // the v on its crown, its point down towards the snout
    line(t, X(d * 0.4), Y(0.4), X(d * 4.6), Y(-4.4), mark);
    line(t, X(d * 1.2), Y(0.4), X(d * 5.2), Y(-3.8), mark);
    // the stripe back from the eye, down the cheek
    line(t, X(d * 6.2), Y(1.6), X(d * 6.6), Y(3.2), mark);
    // the eye, out on the side: copper, a slit pupil, a glint
    const ex = X(d * 4.9), ey = Y(0.4), er = 2.1 * s, sx = Math.round(ex - 0.5);
    for (let y = Math.floor(ey - er - 1); y <= ey + er + 1; y++)
      for (let x = Math.floor(ex - er - 1); x <= ex + er + 1; x++) {
        const dd = Math.hypot(x + 0.5 - ex, (y + 0.5 - ey) * 0.9);
        if (dd > er + 0.3) continue;
        t.pset(x, y, dd > er - 0.6 ? O : x === sx && dd < er - 0.7 ? O : y + 0.5 < ey + 0.6 ? eye[1] : eye[0]);
      }
    t.pset(Math.round(ex - 1 * s), Math.round(ey - 1 * s), R.fog[2]);
    // the brow, low over it and angled in: stern
    line(t, X(d * 7.2), Y(-2.2), X(d * 3.2), Y(-0.9), dark[0]);
    if (hooded)
      for (let x = Math.floor(ex - er - 1); x <= ex + er + 1; x++) {
        const y0 = Math.round(Y(-0.9) + ((x - X(d * 3.2)) / (X(d * 7.2) - X(d * 3.2))) * (Y(-2.2) - Y(-0.9)));
        for (let y = y0; y <= y0 + 1.6 * s; y++) if (t.get(x, y) >>> 24) t.pset(x, y, y === y0 ? dark[0] : scale[1]);
      }
    line(t, X(d * 7), Y(-3), X(d * 3.4), Y(-1.8), scale[scale.length - 1]);
    // nostrils
    t.pset(Math.round(X(d * 1.6)), Math.round(Y(3.2)), dark[0]);
  }
  // the mouth along the bottom of the snout
  for (let x = Math.round(X(-3)); x <= X(3); x++) t.pset(x, Math.round(Y(4.9) - Math.cos(((x - hx) / (3 * s)) * 1.4) * 0.8), dark[0]);
  if (tongue) {
    const tx = Math.round(hx), ty = Y(5.6);
    line(t, tx, ty, tx, ty + 3 * s, ember[1]);
    line(t, tx, ty + 3 * s, tx - 1.5 * s, ty + 4.6 * s, ember[1]);
    line(t, tx, ty + 3 * s, tx + 1.5 * s, ty + 4.6 * s, ember[0]);
  }
  over(b, t);
}

/**
 * colours a snake's body: straw scales with the zigzag in peat, and a paler belly ruled across;
 * `edge`, if given, rims the zigzag
 */
function paintSnake({ B, zig, scale = straw, dark = peat, edge = null }) {
  return (q) => {
    const v = tone(q);
    const { s, a, r } = B.at(q.p);
    const aa = Math.abs(a);
    // the belly: paler scales, ruled across in dark
    if (aa > 2.1) return s % 2.2 < 0.7 ? dark[1] : scale[Math.min(4, 1 + P.band(v, 4, q.x, q.y, 0.3))];
    const z = zig(s, a, r);
    if (z > 0) return dark[P.band(v, 3, q.x, q.y, 0.3)];
    if (edge && z > -0.2) return edge[P.band(v, edge.length, q.x, q.y, 0.3)];
    // the spots down its flanks, between the zigzag's points
    return scale[P.band(v, 5, q.x, q.y, 0.3)];
  };
}

/** the strokes of its zigzag: long and short, steep and shallow, the same every time */
const WORD = [[3, 0.5], [5, 0.95], [3.5, 0.45], [6, 1], [3.5, 0.4], [4.5, 0.9], [3, 0.95], [6, 0.55], [3.5, 1], [5, 0.6], [3, 0.95], [5.5, 0.5], [3.5, 0.9], [5, 0.6], [3.5, 0.85], [4, 0.5], [4, 0.8], [4, 0.45], [4, 0.7], [4, 0.4]];

/**
 * the adder basking: its body laid along the ground in an s through `ground` points [x, z, r], then
 * the neck lifted up off it through `neck` points [x, y up off the ground, z, r]. flip mirrors it
 * front to back, for the view from behind. `fit` stretches the word along its whole length
 */
function basking({ gy, ground, neck, flip = 1, from = 2, word = WORD, fit = false, w = 0.3 }) {
  const ctrl = [...ground.map(([x, z, r]) => [x, gy - r, z * flip, r]), ...neck.map(([x, h, z, r]) => [x, gy - h, z * flip, r])];
  const pts = path(ctrl, 1);
  const B = body(pts, flip);
  // fitted, the word runs from `from` to the end of the neck exactly
  const total = word.reduce((a, [l]) => a + l, 0);
  const k = fit ? (B.length - from - 2) / total : 1;
  return { B, end: pts[pts.length - 1], zig: zigzag(word.map(([l, amp]) => [l * k, amp]), { from, w }) };
}

const GROUND = [[84, -8, 0.8], [78, -15, 2.2], [67, -15, 3.6], [59, -7, 4.4], [59, 4, 4.8], [52, 12, 4.9], [41, 13, 4.8], [32, 8, 4.6]];
const NECK = [[28, 9, 5, 4.3], [31, 18, 5, 4], [31, 26, 6, 3.8]];

function front() {
  const { B, end, zig } = basking({ gy: 88, ground: GROUND, neck: NECK });
  const view = { tilt: 0.7, pivot: [48, 88] };
  const b = render(S, S, { scene: B.sdf, ...view, paint: paintSnake({ B, zig }) });
  const [hx, hy] = project(end, view.tilt, view.pivot);
  drawHead(b, hx, hy - 3, { s: 1.35 });
  return P.selout(b, straw[1], O);
}

function back() {
  // from behind and above: the s of its back laid out under you with the word along it, the neck up
  // at the far end and the head looking away
  const g = [[56, -6, 0.8], [58, 0, 2.4], [52, 6, 4], [40, 6, 4.8], [30, 1, 5.2], [22, 6, 5.2], [26, 14, 5]];
  const n = [[30, 8, 17, 4.6], [32, 15, 18, 4.2]];
  const { B, end, zig } = basking({ gy: 62, ground: g, neck: n, flip: -1, from: 1 });
  const view = { tilt: 0.95, pivot: [32, 62] };
  const b = render(64, 64, { scene: B.sdf, ...view, paint: paintSnake({ B, zig }) });
  const [hx, hy] = project(end, view.tilt, view.pivot);
  drawHead(b, hx, hy - 4, { s: 1.3, back: true });
  return P.selout(b, straw[1], O);
}

module.exports = { adderling: front(), adderlingBack: back(), straw, peat, ember, WORD, basking, project, drawHead, paintSnake };
