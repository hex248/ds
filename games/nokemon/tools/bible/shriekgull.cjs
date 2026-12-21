// shriekgull (#52, gullet's evolution), 96x96, three-quarters on: a big gull, its wings raised up in
// an arch over its back, the far one behind its head and the near one up and out to the right, so
// it's wide rather than tall. the chick's cool grey has become the mantle and wings, black at the
// tips with white mirrors, over a clean white head and breast; the same pink feet and yellow beak,
// grown long and hooked, open mid-shriek with the red spot near its tip. its head is turned flat side
// on to you, like a bird's, so only one pale yellow eye ringed in red shows, and it's on you. from
// behind: the grey back between the raised wings, a white tail, and the head turned over its
// shoulder, the one eye looking back.
const { P, RAMPS: R } = require("./palette.cjs");
const { grey, white, beak, red, pink, form, fill, eye, bill, foot } = require("./gullet.cjs");
const S = 96;
const O = R.outline[0];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** a tapering feather along [x, y, radius] points, coloured by how far along it (t) and across it (lat, +1 lit) */
function feather(b, pts, colour) {
  for (let t = 0; t <= 1; t += 0.01) {
    const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
    const u = t * (pts.length - 1) - i;
    const [ax, ay, ar] = pts[i], [bx, by, br] = pts[i + 1];
    const x = ax + (bx - ax) * u, y = ay + (by - ay) * u, r = ar + (br - ar) * u;
    const l = Math.hypot(bx - ax, by - ay) || 1;
    let nx = -(by - ay) / l, ny = (bx - ax) / l;
    if (nx + ny > 0) (nx = -nx), (ny = -ny);
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if (Math.hypot(xx - x, yy - y) > r) continue;
        b.pset(xx, yy, colour(t, ((xx - x) * nx + (yy - y) * ny) / Math.max(r, 0.8), xx, yy));
      }
  }
}

/**
 * a raised wing, built back to front as a real one is: the secondaries hanging off the arm (root to
 * wrist) with white tips, the primaries fanning off the hand (wrist to tip), black with white
 * mirrors near the ends of the outer ones, then the grey coverts over their roots. `side` says which
 * way the feathers trail, `light` how lit the whole wing is.
 */
function wing(b, { root, wrist, tip, len, plen = len, side = 1, light = 0.7, np = 5, ns = 6, spread = 0.5 }) {
  const lerp = (a, c, u) => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u];
  const ang = (a, c) => Math.atan2(c[1] - a[1], c[0] - a[0]);
  const arm = ang(root, wrist), hand = ang(wrist, tip);
  const trail = arm + side * (Math.PI / 2 + spread);
  const grey3 = (v, x, y) => grey[P.band(clamp(v), 4, x, y, 0.3)];
  // secondaries, from the body out to the wrist, each a little longer
  for (let i = 0; i < ns; i++) {
    const f = (i + 0.5) / ns;
    const [x, y] = lerp(root, wrist, f);
    const a = trail + side * (f - 0.5) * 0.25;
    const l = len * (0.85 + f * 0.15);
    feather(b, [[x, y, 2.6], [x + Math.cos(a) * l, y + Math.sin(a) * l, 2.2]], (t, lat, xx, yy) =>
      t > 0.82 ? white[lat > 0 ? 1 : 0] : grey3(light - 0.2 + lat * 0.25 - t * 0.2, xx, yy),
    );
  }
  // primaries, the innermost first so the outer ones lie over them: they fan from the trailing
  // direction round to the hand's
  for (let i = 0; i < np; i++) {
    const f = i / (np - 1);
    const [x, y] = lerp(wrist, tip, 0.15 + f * 0.35);
    const a0 = trail + side * -0.3, a1 = hand + side * 0.1;
    const a = a0 + (a1 - a0) * f;
    const l = plen * (0.8 + f * 0.45);
    const mirror = i >= np - 2;
    feather(b, [[x, y, 2.4], [x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, 2.2], [x + Math.cos(a) * l, y + Math.sin(a) * l, 0.8]], (t, lat, xx, yy) => {
      if (mirror && t > 0.7 && t < 0.84) return white[lat > 0 ? 2 : 1];
      if (t > 0.45) return lat > 0.3 ? grey[0] : O;
      return grey3(light - 0.15 + lat * 0.25 - t * 0.3, xx, yy);
    });
  }
  // the coverts: over the arm, and the hand's, smaller, out towards the tip
  const [hx, hy] = lerp(wrist, tip, 0.35);
  const off = (p, k) => [p[0] + Math.cos(trail) * k, p[1] + Math.sin(trail) * k];
  const [r0x, r0y] = off(root, 3), [w0x, w0y] = off(wrist, 2.5), [h0x, h0y] = off([hx, hy], 2);
  form(b, [P.cap(r0x, r0y, w0x, w0y, 6, 4.5), P.cap(w0x, w0y, h0x, h0y, 4.5, 3)], () => grey, { k: 1.2, bias: light - 0.75 });
  // a row of small covert tips along their trailing edge
  for (let f = 0.08; f < 1; f += 0.13) {
    const [x, y] = off(lerp([r0x, r0y], [w0x, w0y], f), 4.5 - f);
    b.pset(Math.round(x), Math.round(y), grey[1]);
  }
}

function front() {
  const b = new P.Buf(S, S);
  // the far wing, raised behind its head, the near one up and out to the right
  wing(b, { root: [47, 56], wrist: [34, 41], tip: [25, 38], len: 14, plen: 15, side: -1, light: 0.55 });
  wing(b, { root: [58, 57], wrist: [71, 41], tip: [80, 38], len: 16, plen: 15, side: 1, light: 0.85 });
  // the legs and feet
  form(b, [P.cap(46, 78, 44, 86, 1.8, 1.5), P.cap(55, 78, 57, 86, 1.8, 1.5)], () => pink, { k: 0.8 });
  foot(b, 43, 87, -1, 4);
  foot(b, 58, 87, 1, 4);
  // the body: a white breast and belly, the grey mantle over its back, a white tail out behind
  form(b, [P.ell(77, 71, 9, 3.4, 0.25)], (x) => (x > 82 ? [O, grey[0], grey[1]] : white), { k: 1 });
  form(b, [P.ell(54, 69, 17, 10.5, 0.15), P.ell(42, 66, 10, 11), P.cap(40, 60, 34, 47, 6.5, 5.5), P.ell(32, 45, 8, 7)], (x, y) => {
    const mantle = y < 62 + (x - 50) * 0.28 && x > 48 + (y - 56) * 0.4;
    return mantle ? grey : white;
  }, { k: 1.8 });
  // the folded edge of the mantle where the wings leave it
  for (let x = 50; x <= 70; x++) {
    const y = Math.round(62 + (x - 50) * 0.28);
    if (b.get(x, y) >>> 24) b.pset(x, y, white[0]);
  }
  // the head flat side on, the one eye on you; the long hooked beak open mid-shriek
  bill(b, 27, 47, Math.PI + 0.05, 14, 3, 0.55);
  eye(b, 32, 44, 2.2);
  // a faint grey streak behind the eye, as an adult's winter head has
  for (const [x, y] of [[35, 46], [36, 45], [37, 47], [35, 48]]) b.pset(x, y, white[0]);
  return P.selout(b, grey[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the wings raised and spread off its shoulders, the grey saddle of its back
  // between them, the white tail at the bottom, and the head turned flat over its shoulder so one eye
  // looks back
  wing(b, { root: [25, 36], wrist: [17, 20], tip: [11, 15], len: 11, plen: 11, side: -1, light: 0.85 });
  wing(b, { root: [39, 36], wrist: [47, 20], tip: [53, 15], len: 11, plen: 11, side: 1, light: 0.65 });
  form(b, [P.ell(32, 60, 6, 4.5)], () => white, { k: 1 });
  form(b, [P.ell(32, 46, 16, 13), P.ell(32, 54, 10, 5)], (x, y) => (y > 57 ? white : grey), { k: 2.2 });
  // the white tertial crescent across the bottom of the saddle
  for (let x = 22; x <= 42; x++) {
    const y = Math.round(54 - Math.cos((x - 32) / 7) * 2);
    if (b.get(x, y) >>> 24) b.pset(x, y, white[x < 32 ? 1 : 0]);
  }
  // the back of its head, turned over its left shoulder: the beak just past its cheek, one eye on you
  bill(b, 26, 30, Math.PI + 0.3, 10, 2.4, 0.3);
  form(b, [P.ell(33, 28, 8.5, 7.5), P.cap(33, 32, 32, 38, 6, 7.5)], () => white, { k: 1.8 });
  eye(b, 28, 27, 1.9);
  return P.selout(b, grey[1], O);
}

module.exports = { shriekgull: front(), shriekgullBack: back() };
