// statikit (#19), 96x96, head-on: a young hare sitting up in the dune grass, a big round head, sandy
// dune-grey fur standing on end in soft tufts at its cheeks and crown, a cream muzzle and chest. its
// ears start as short furry leaves with pale insides, then carry on as thin steel aerials, jointed
// like telescopic rods, with a light at each tip. the twist: its eyes look at you, but both ears are
// swung hard over to one side, towards a voice that isn't there.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96;
const O = R.outline[0];

const fur = P.hueRamp(5, { hue: 36, shift: 34, sat: 0.17, satDrop: 0.2, light: [0.16, 0.68] }).map(snap);
const pale = [R.bone[3], R.bone[4]];
const steel = [R.stone[1], R.stone[3], R.stone[5]];
const lamp = [R.lantern[2], R.lantern[4]];
const spark = R.water[5];
const clamp = (v) => Math.max(0, Math.min(1, v));

/** fur on end: a soft tuft sticking out from a point, as a shape for P.solid */
const tuft = (x, y, ang, len, r = 2.2) => P.cap(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, r, 0.6);

/** a leaf-shaped ear from base to tip, as shapes for P.solid: widest a third of the way up */
function leafShapes(x0, y0, x1, y1, w) {
  const mx = x0 + (x1 - x0) * 0.35;
  const my = y0 + (y1 - y0) * 0.35;
  return [P.cap(x0, y0, mx, my, w * 0.75, w), P.cap(mx, my, x1, y1, w, w * 0.3)];
}

/** the pale inside of a leaf ear, painted over it: a narrower leaf, lighter to the top left */
function leafInner(b, x0, y0, x1, y1, w) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l2 = dx * dx + dy * dy;
  for (let y = Math.floor(Math.min(y0, y1) - w); y <= Math.max(y0, y1) + w; y++)
    for (let x = Math.floor(Math.min(x0, x1) - w); x <= Math.max(x0, x1) + w; x++) {
      if (!(b.get(x, y) >>> 24)) continue;
      const u = ((x - x0) * dx + (y - y0) * dy) / l2;
      if (u < 0.15 || u > 0.8) continue;
      const d = Math.abs((x - x0) * dy - (y - y0) * dx) / Math.sqrt(l2);
      const width = u < 0.35 ? w * (0.75 + (u / 0.35) * 0.25) : w * (1 - ((u - 0.35) / 0.65) * 0.7);
      if (d > width * 0.45) continue;
      b.pset(x, y, pale[P.band(clamp(0.9 - u * 0.6 - (x - x0 > 0 ? 0.1 : 0)), 2, x, y, 0.3)]);
    }
}

/** a steel rod section from a to b, two pixels thick (lit above, shaded below) or one */
function rodLine(b, x0, y0, x1, y1, thick) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) {
    const x = Math.round(x0 + ((x1 - x0) * k) / n);
    const y = Math.round(y0 + ((y1 - y0) * k) / n);
    b.pset(x, y, steel[thick ? 2 : 1]);
    if (thick) b.pset(x, y + 1, steel[1]);
  }
}

/** a knuckle between aerial sections */
function knuckle(b, x, y) {
  b.pset(x, y, steel[2]);
  b.pset(x + 1, y, steel[1]);
  b.pset(x, y + 1, steel[1]);
  b.pset(x + 1, y + 1, steel[0]);
}

/** the light at an aerial's tip: a bright bead with a hot centre */
function bead(b, x, y, r = 1.6) {
  for (let yy = Math.floor(y - r); yy <= y + r; yy++)
    for (let xx = Math.floor(x - r); xx <= x + r; xx++)
      if (Math.hypot(xx - x, yy - y) <= r) b.pset(xx, yy, Math.hypot(xx - x + 0.5, yy - y + 0.5) < r * 0.6 ? lamp[1] : lamp[0]);
}

/** a crackle: a short zigzag of static */
function crackle(b, pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) b.pset(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), spark);
  }
}

/** a pale patch (muzzle, chest, belly) over what's already drawn, lighter to the top left */
function palePatch(b, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (!(b.get(x, y) >>> 24) || Math.hypot((x - cx) / rx, (y - cy) / ry) > 1) continue;
      b.pset(x, y, pale[P.band(clamp(0.75 - (y - cy) / ry / 1.6 - (x - cx) / rx / 4), 2, x, y, 0.3)]);
    }
}

/** a big round dark eye with a glint */
function eye(b, ex, ey, rx = 3, ry = 3.6) {
  for (let y = Math.floor(ey - ry); y <= ey + ry; y++)
    for (let x = Math.floor(ex - rx); x <= ex + rx; x++) if (Math.hypot((x - ex) / rx, (y - ey) / ry) <= 1) b.pset(x, y, O);
  b.pset(Math.round(ex - 1), Math.round(ey - 1), pale[1]);
  b.pset(Math.round(ex - 1), Math.round(ey), fur[1]);
  b.pset(Math.round(ex + 1), Math.round(ey + 2), fur[0]);
}

/** an ear: a furry leaf, then two aerial sections with knuckles, then the light */
function ear(b, base, leafTip, mid, tip, w) {
  P.solid(b, leafShapes(base[0], base[1], leafTip[0], leafTip[1], w), fur, { k: 1.2 });
  leafInner(b, base[0], base[1], leafTip[0], leafTip[1], w);
  rodLine(b, leafTip[0], leafTip[1], mid[0], mid[1], true);
  rodLine(b, mid[0], mid[1], tip[0], tip[1], false);
  knuckle(b, leafTip[0], leafTip[1]);
  knuckle(b, mid[0], mid[1]);
  bead(b, tip[0] + 1, tip[1] - 1);
}

function front() {
  const b = new P.Buf(S, S);
  // the ears first, so the head covers their roots: both swung hard over to the right, listening
  ear(b, [44, 58], [53, 50], [58, 48], [63, 47], 3.2);
  ear(b, [53, 59], [63, 53], [68, 52], [73, 51], 3.2);
  // sitting up: a big round head on a small body, haunches, long hind feet, soft tufts at the cheeks
  P.solid(
    b,
    [
      P.ell(48, 77, 11, 9),
      P.ell(38, 80, 7, 6.5),
      P.ell(58, 80, 7, 6.5),
      P.ell(48, 66, 12.5, 9.5),
      tuft(37, 67, Math.PI * 0.95, 3.5),
      tuft(38, 71, Math.PI * 0.8, 3),
      tuft(59, 67, Math.PI * 0.05, 3.5),
      tuft(58, 71, Math.PI * 0.2, 3),
      tuft(47, 57, -Math.PI * 0.6, 2.5, 1.8),
      P.ell(35, 87, 7.5, 2.3),
      P.ell(61, 87, 7.5, 2.3),
    ],
    fur,
    { k: 1.2 },
  );
  palePatch(b, 48, 69, 6, 3.6);
  palePatch(b, 48, 77, 4.5, 4.5);
  // small forepaws held at the chest
  P.solid(b, [P.ell(44, 81, 2.6, 2.2), P.ell(52, 81, 2.6, 2.2)], fur, { k: 1.2 });
  eye(b, 42.5, 63, 3, 3.6);
  eye(b, 53.5, 63, 3, 3.6);
  // a small nose and a split lip
  b.pset(47, 67, fur[0]);
  b.pset(48, 67, fur[0]);
  b.pset(48, 68, fur[1]);
  b.pset(47, 69, fur[1]);
  b.pset(49, 69, fur[1]);
  crackle(b, [[76, 50], [78, 51], [77, 48], [80, 47]]);
  return P.selout(b, fur[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the round back, a pale puff of a tail, the big head, and both ears swung
  // over to the right, their aerials and lights
  ear(b, [27, 27], [36, 15], [42, 11], [48, 8], 3.6);
  ear(b, [37, 28], [48, 19], [54, 16], [60, 14], 3.6);
  P.solid(
    b,
    [
      P.ell(32, 52, 17, 12),
      P.ell(17, 56, 7, 6),
      P.ell(47, 56, 7, 6),
      P.ell(32, 37, 14, 10.5),
      tuft(19, 37, Math.PI * 0.95, 4),
      tuft(20, 42, Math.PI * 0.8, 3.5),
      tuft(45, 37, Math.PI * 0.05, 4),
      tuft(44, 42, Math.PI * 0.2, 3.5),
      tuft(31, 27, -Math.PI * 0.6, 2.5, 2),
    ],
    fur,
    { k: 1.2 },
  );
  palePatch(b, 32, 57, 4, 3.5);
  crackle(b, [[62, 12], [63, 10], [61, 9], [63, 6]]);
  return P.selout(b, fur[1], O);
}

module.exports = {
  statikit: front(),
  statikitBack: back(),
  fur,
  pale,
  steel,
  tuft,
  leafShapes,
  leafInner,
  bead,
  crackle,
  palePatch,
  eye,
};
