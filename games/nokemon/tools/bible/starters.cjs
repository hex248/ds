// starter concepts, stage 1, head-on, 96x96 frame like the fog-frog.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const S = 96, O = R.outline[0];

const wisp = (b, pts, cols) => {
  for (let t = 0; t <= 1; t += 0.02) {
    const i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), u = t * (pts.length - 1) - i;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
    const r = pts[i][2] + (pts[i + 1][2] - pts[i][2]) * u;
    for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++)
      if (Math.hypot(xx - x, yy - y) <= r) b.pset(xx, yy, cols(xx, yy, x, y, r));
  }
};

// --- the lantern-tailed newt (fire) --------------------------------------------------------------
// dark rust back, an ember belly, and a tail that curls up over its head to hang a lantern in front.
// subtraction: the lantern is a hollow cage of ribs; wrong detail: fingers far too long.
function newt() {
  const b = new P.Buf(S, S);
  const body = P.hueRamp(5, { hue: 14, shift: 25, sat: 0.32, satDrop: 0.25, light: [0.1, 0.48] }).map(snap);
  // tail behind everything: up from the rump, over the head, hanging the lantern in front
  const tail = [[56, 66, 5], [68, 56, 4.5], [68, 40, 4], [60, 28, 3.2], [50, 22, 2.6], [46, 24, 2.2]];
  wisp(b, tail, (x, y, cx, cy, r) => {
    const dx = (x - cx) / r, dy = (y - cy) / r;
    const v = 0.55 - dx * 0.35 - dy * 0.35;
    return body[P.band(Math.max(0, Math.min(1, v)), 4, x, y, 0.3) + 1];
  });
  P.solid(
    b,
    [
      P.ell(48, 66, 19, 11),
      P.ell(48, 56, 18, 10.5),
      P.ell(37, 49, 5.5, 5.5),
      P.ell(59, 49, 5.5, 5.5),
      P.cap(34, 64, 23, 73, 4, 3),
      P.cap(62, 64, 73, 73, 4, 3),
      P.cap(40, 71, 33, 78, 3.5, 2.8),
      P.cap(56, 71, 63, 78, 3.5, 2.8),
    ],
    body,
    { k: 1.3 },
  );
  // ember spots on the throat and belly
  for (const [x, y, r] of [[42, 62, 2], [50, 63, 2.5], [56, 61, 1.5], [46, 67, 1.5], [53, 68, 2], [39, 66, 1.2]])
    for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++)
      if (Math.hypot(xx - x, yy - y) <= r && b.get(xx, yy) >>> 24) b.pset(xx, yy, yy < y ? R.lantern[1] : R.lantern[0]);
  // the wrong detail: long, thin fingers splayed on the ground
  for (const s of [-1, 1]) {
    const fx = 48 + s * 26, fy = 75;
    for (const a of [-0.9, -0.35, 0.2, 0.75]) {
      const ang = (s < 0 ? Math.PI : 0) + s * a;
      for (let k = 0; k < 7; k++) b.pset(Math.round(fx + Math.cos(ang) * k), Math.round(fy + Math.abs(Math.sin(ang)) * k * 0.45), k === 6 ? body[3] : body[1]);
    }
  }
  // eyes: glossy black, a glint and a warm reflection of its own lantern
  for (const ex of [37, 59]) {
    for (let y = 45; y <= 53; y++) for (let x = ex - 4; x <= ex + 4; x++) if (Math.hypot(x - ex, y - 49) <= 3.6) b.pset(x, y, O);
    b.pset(ex - 1, 47, [255, 255, 255]); b.pset(ex - 2, 48, R.fog[1]);
    b.pset(ex + 1, 51, R.lantern[2]);
  }
  // a small, gentle mouth and nostrils
  for (let x = 40; x <= 56; x++) b.pset(x, Math.round(60 - Math.cos((x - 48) / 9) * 1.5), body[0]);
  b.pset(45, 54, body[0]); b.pset(51, 54, body[0]);
  // the lantern: a pale sac caged by dark ribs, an ember inside (the accent)
  const lx = 46, ly = 31;
  for (let y = ly - 7; y <= ly + 7; y++) for (let x = lx - 6; x <= lx + 6; x++) {
    const d = Math.hypot((x - lx) / 6, (y - ly) / 7);
    if (d > 1) continue;
    const rib = (x - lx + 7) % 4 === 0 && d > 0.25;
    const core = Math.hypot(x - lx, y - ly - 1);
    b.pset(x, y, rib ? body[0] : core < 2 ? R.lantern[4] : core < 3.2 ? R.lantern[3] : core < 4.4 ? R.lantern[2] : d > 0.82 ? R.lantern[0] : R.lantern[1]);
  }
  for (let x = lx - 2; x <= lx + 2; x++) b.pset(x, ly - 7, body[0]);
  return P.selout(b, body[1], O);
}

// --- the moss-backed mole (grass) ----------------------------------------------------------------
// velvet slate fur, a cushion of moss across its back with a tiny glowing toadstool, a pink snout.
// subtraction: no eyes at all; wrong detail: spade hands with bone claws far too long.
function mole() {
  const b = new P.Buf(S, S);
  const fur = P.hueRamp(4, { hue: 255, shift: 20, sat: 0.12, satDrop: 0.2, light: [0.1, 0.46] }).map(snap);
  const moss = [R.marsh[1], R.marsh[2], R.marsh[3]];
  const pink = P.hueRamp(3, { hue: 355, shift: 15, sat: 0.32, satDrop: 0.2, light: [0.36, 0.7] }).map(snap);
  P.solid(b, [P.ell(48, 62, 22, 17), P.ell(48, 52, 18, 13), P.cap(30, 66, 24, 74, 5, 4), P.cap(66, 66, 72, 74, 5, 4), P.ell(38, 79, 5, 2.5), P.ell(58, 79, 5, 2.5)], fur, { k: 1.5 });
  // the moss cushion over the crown and back: lumpy, lit from the top left
  for (let y = 30; y < 62; y++) for (let x = 20; x < 78; x++) {
    if (!(b.get(x, y) >>> 24) && y > 44) continue;
    const top = 44 - Math.cos((x - 48) / 16) * 12 + (P.noise(x * 0.4, 1, 5) - 0.5) * 4;
    const bottom = 50 - Math.cos((x - 48) / 22) * 6 + (P.noise(x * 0.5, 3, 6) - 0.5) * 3;
    if (y < top || y > bottom || Math.abs(x - 48) > 24) continue;
    const lump = P.noise(x * 0.35, y * 0.35, 7);
    const v = 0.5 - (x - 48) / 50 - (y - top) / 26 + (lump - 0.5) * 0.5;
    b.pset(x, y, moss[P.band(Math.max(0, Math.min(1, v)), 3, x, y, 0.3)]);
  }
  // sprouts, and one tiny glowing toadstool (the accent)
  for (const [x, y] of [[36, 33], [37, 32], [56, 31], [57, 30], [62, 35], [30, 38]]) b.pset(x, y, R.marsh[3]);
  for (const [x, y] of [[36, 34], [56, 32], [62, 36]]) b.pset(x, y, R.marsh[2]);
  for (let y = 0; y < 3; y++) b.pset(44, 30 + y, R.bone[3]);
  for (let x = 42; x <= 46; x++) b.pset(x, 29, R.lantern[2]);
  for (let x = 43; x <= 45; x++) b.pset(x, 28, R.lantern[3]);
  // the snout: a pink star-ish nose pointing at the viewer, the face with no eyes at all
  for (let y = 54; y <= 64; y++) for (let x = 42; x <= 54; x++) {
    const d = Math.hypot((x - 48) / 5.5, (y - 59) / 4.5);
    if (d <= 1) b.pset(x, y, d < 0.45 && y < 59 ? pink[2] : d < 0.8 ? pink[1] : pink[0]);
  }
  b.pset(46, 60, pink[0]); b.pset(50, 60, pink[0]);
  for (let x = 44; x <= 52; x++) b.pset(x, 65, fur[0]);
  // where eyes should be: only fur, with a faint crease
  for (const ex of [39, 57]) for (let x = ex - 2; x <= ex + 2; x++) b.pset(x, 52, fur[1]);
  // the wrong detail: spade hands with bone claws far too long, splayed on the ground
  for (const s of [-1, 1]) {
    const hx = 48 + s * 25, hy = 75;
    for (let y = hy - 4; y <= hy + 4; y++) for (let x = hx - 7; x <= hx + 7; x++) {
      const d = Math.hypot((x - hx) / 7, (y - hy) / 4);
      if (d <= 1) b.pset(x, y, y < hy - 1 ? pink[2] : d > 0.8 ? pink[0] : pink[1]);
    }
    for (let c = 0; c < 4; c++) {
      const sx = hx - 5 + c * 3.3;
      for (let k = 0; k < 8; k++) b.pset(Math.round(sx + s * k * 0.35), hy + 3 + k, k < 6 ? R.bone[3] : R.bone[1]);
    }
  }
  return P.selout(b, fur[1], O);
}

module.exports = { newt: newt(), mole: mole() };
