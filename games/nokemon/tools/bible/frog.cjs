// test monster: the fog-frog starter, stage 1. 96x96 frame, ~56px body.
// eerie recipe: subtraction = its hind half dissolves into mist; wrong detail = a mouth too wide;
// accent = pale lantern eyes.
const { P, RAMPS: R, snap, out } = require("./palette.cjs");

const S = 96;
const body = P.hueRamp(5, { hue: 200, shift: 30, sat: 0.3, satDrop: 0.25, light: [0.14, 0.62] }).map(snap);
const belly = [R.fog[0], R.fog[1], R.fog[2]];
const eye = [R.lantern[2], R.lantern[3], R.lantern[4]];
const O = R.outline[0];

// turn: 0 is the head-on design; a small value nudges the head and eyes to the viewer's left
function frog(breath = 0, turn = 0) {
  const b = new P.Buf(S, S);
  const cx = 48, by = breath, hx = cx - turn;
  const near = 1 + turn * 0.04, far = 1 - turn * 0.04;
  P.solid(
    b,
    [
      P.ell(cx, 64 - by, 23, 14),
      P.ell(hx, 52 - by, 20, 12),
      P.ell(hx - 11, 41 - by, 7 * near, 7 * near),
      P.ell(hx + 11, 41 - by + turn * 0.3, 7 * far, 7 * far),
      P.ell(cx - 21, 70, 8, 7),
      P.ell(cx + 21, 70, 8, 7),
      P.cap(cx - 10 - turn * 0.5, 66, cx - 15 - turn * 0.5, 78, 5, 4),
      P.cap(cx + 10 - turn * 0.5, 66, cx + 15 - turn * 0.5, 78, 5 * far, 4 * far),
      P.ell(cx - 16 - turn * 0.5, 80, 6, 2.5),
      P.ell(cx + 16 - turn * 0.5, 80, 6 * far, 2.5),
    ],
    body,
    { k: 1.4 },
  );
  // a soft grey throat sac
  for (let y = 56; y <= 72; y++) for (let x = hx - 11; x <= hx + 11; x++) {
    const dx = (x - hx) / 10, dy = (y - 64 + by) / 5.5;
    if (dx * dx + dy * dy > 1 || !(b.get(x, y) >>> 24)) continue;
    b.pset(x, y, dy < -0.55 && dx < 0.3 ? belly[1] : belly[0]);
  }
  // the subtraction: its haunches come apart into mist
  for (let y = 56; y < 86; y++) for (let x = 0; x < S; x++) {
    if (!(b.get(x, y) >>> 24)) continue;
    const d = Math.abs(x - cx);
    const t = (d - 21) / 9 + (P.noise(x * 0.35, y * 0.35, 4) - 0.5) * 0.6;
    if (t > 1) b.px[(y - b.oy) * S + (x - b.ox)] = 0;
    else if (t > 0.35) b.pset(x, y, P.bt(x, y) < (t - 0.35) * 1.6 ? belly[0] : body[2]);
  }
  // wisps rising softly from behind each haunch
  const wisps = [[cx - 23, 66, -3, 20, 0.9], [cx + 23, 66, 3, 20, -0.9], [cx - 26, 72, -5, 12, -0.6], [cx + 26, 72, 5, 12, 0.6]];
  for (const [sx, sy, dx, len, curl] of wisps)
    for (let t = 0; t <= 1; t += 0.02) {
      const x = sx + dx * t + Math.sin(t * 5) * 3 * curl, y = sy - len * t - by;
      const r = 2.6 * (1 - t) + 0.6;
      for (let yy = Math.floor(y - r); yy <= y + r; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if (Math.hypot(xx - x, yy - y) > r || P.bt(xx, yy) < t - 0.5) continue;
        const cur = b.get(xx, yy);
        if (cur >>> 24 && cur !== P.col(belly[0]) && cur !== P.col(belly[1])) continue;
        b.pset(xx, yy, t < 0.4 && Math.hypot(xx - x, yy - y) < r - 1 ? belly[1] : belly[0]);
      }
    }
  // eyes: pale lantern globes, small horizontal pupils, one glint each
  for (const [ex, ey, r] of [[hx - 11, 40, 4.2 * near], [hx + 11, 40 + Math.round(turn * 0.3), 4.2 * far]]) {
    for (let y = ey - 5; y <= ey + 5; y++) for (let x = ex - 5; x <= ex + 5; x++) {
      const d = Math.hypot(x - ex, y - ey);
      if (d <= r) b.pset(x, y - by, d > r - 0.9 ? eye[0] : y > ey + 1 ? eye[1] : eye[2]);
    }
    const px = ex - Math.round(turn * 0.4);
    for (let x = px - 1; x <= px + 1; x++) b.pset(x, ey - by, O);
    b.pset(ex - 2, ey - 2 - by, [255, 255, 255]);
  }
  // the wrong detail: a mouth that runs almost ear to ear
  for (let x = hx - 19; x <= hx + 19; x++) {
    const u = (x - hx) / 19;
    b.pset(x, Math.round(53.5 - 3 * u * u) - by, body[0]);
  }
  b.pset(hx - 3, 46 - by, body[0]); b.pset(hx + 3, 46 - by, body[0]);
  for (const s of [-1, 1]) for (const [x, y] of [[20, 80], [16, 81], [12, 81]]) b.pset(cx + s * x - turn * 0.5, y, body[1]);

  return P.selout(b, body[1], O);
}

const f0 = frog(0), f1 = frog(1);
module.exports = { f0, f1 };

// the gallery: the frog in battle, its silhouette and its idle loop
if (require.main === module) {
  const bb = P.bounds(f0);
  const flat = new P.Buf(f0.w, f0.h);
  for (let i = 0; i < f0.px.length; i++) if (f0.px[i] >>> 24) flat.px[i] = P.col(R.night[1]);

  // battle strip: a dim marsh backdrop, the frog on its platform
  const scene = new P.Buf(240, 112);
  for (let y = 0; y < 112; y++) for (let x = 0; x < 240; x++) {
    const v = 0.15 + (y / 112) * 0.35 + (P.fbm(x * 0.02, y * 0.05, 2, 3) - 0.5) * 0.2;
    scene.pset(x, y, [R.night[1], R.night[2], R.water[1], R.marsh[1], R.marsh[2]][P.band(Math.max(0, Math.min(1, v)), 5, x, y, 0.3)]);
  }
  for (let y = 0; y < 12; y++) for (let x = 0; x < 80; x++) {
    const d = Math.hypot((x - 40) / 40, (y - 6) / 6);
    if (d <= 1) scene.pset(130 + x, 92 + y, d > 0.82 ? R.marsh[0] : y < 5 ? R.marsh[3] : R.marsh[2]);
  }
  for (let y = 0; y < f0.h; y++) for (let x = 0; x < f0.w; x++) {
    const p = f0.get(x, y);
    if (p >>> 24) scene.pset(122 + x, 8 + y, p);
  }

  P.save(
    P.sheet(
      [
        { buf: f0, label: "FOG-FROG", scale: 3 },
        { buf: f1, label: "BREATH", scale: 3 },
        { buf: flat, label: "SILHOUETTE", scale: 1 },
        { buf: f0, label: "1X", scale: 1 },
        { buf: scene, label: "IN BATTLE 2X", scale: 2 },
      ],
      { cols: 5, gap: 10 },
    ),
    out("fogfrog.png"),
  );
  require("node:fs").writeFileSync(out("fogfrog.gif"), P.gif([f0, f1], { delay: 500, scale: 3 }));
  console.log("bounds", bb, "colours", P.colorCount(f0).length, "edges", Object.fromEntries(Object.entries(P.edgeCheck(f0)).map(([k, v]) => [k, v.length])));
}
