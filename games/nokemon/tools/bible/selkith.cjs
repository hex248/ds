// selkith (#44, sealskin's evolution), 96x96, three-quarters on: a sleek seal, long and low and wet
// dark, its head raised to you with the same person's eyes, its body sweeping back to fanned rear
// flippers. out of its back stands what it shed: its own grey pelt, drained pale, in the shape of a
// person. thin as an empty coat, it sags: a slumped hood with two dark eye holes, a caved-in body,
// arms hanging as empty flipper-sleeves, its edges ragged and its base peeled open on the hollow
// inside. from behind, the skin's spine is split where the seal came out, and both turn to look.
const { P, RAMPS: R } = require("./palette.cjs");
const { FUR, IRIS, hexes, form, stamp, eye } = require("./selpup.cjs");
const { GREY, dapple, fold, arc } = require("./sealskin.cjs");
const S = 96;
const O = R.outline[0];

// the seal now: the coat's grey gone wet and dark, a cold shine along its lit curves
const SLEEK = hexes(["#1e2438", "#2c3652", "#40506e", "#617692", "#a4b8c2"]);

// the shed skin: the coat's grey pelt, drained pale; its darkest dapples sink to the seal's own grey
const PELT = [SLEEK[2], GREY[2], GREY[3], GREY[4], FUR[3]];
const pelt = (seed) => {
  const d = dapple(seed, 0.36, 0.24);
  return (x, y, i) => Math.max(0, Math.min(i, d(x, y, i) + 1));
};

/** a hollow: dark inside, its lower part catching a little of the seal's grey */
function hole(b, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) b.pset(x, y, y > cy + ry * 0.5 ? SLEEK[0] : O);
}

/**
 * the shed skin standing at (x, y) (its crown), `h` tall from crown to where it comes away from the
 * back: a sagging hood with two eye holes, a thin caved-in body, empty flipper-sleeves hanging, its
 * edges ragged and its base peeled open on the hollow inside. `front` shows its face, else its split
 * spine; `turn` slides the face round
 */
function figure(b, x, y, h, { front = true, turn = 0, seed = 3 } = {}) {
  const t = new P.Buf(b.w, b.h);
  const sk = { mod: pelt(seed), k: 1.4, bias: -0.02 };
  const sh = y + 13, base = y + h;
  // the sleeves first: thin and flat, hanging limp, ending in empty flipper tips
  for (const s of [-1, 1]) {
    const ay = sh + (s > 0 ? 2 : 1), ex = x + s * 8.5, ey = ay + 9, hx = x + s * 9.5, hy = ay + 18;
    form(t, [P.cap(x + s * 5.5, ay, ex, ey, 2.2, 1.8), P.cap(ex, ey, hx, hy, 1.8, 1.4), P.ell(hx + s * 0.4, hy + 1, 1.8, 3.4, -s * 0.15)], PELT, { ...sk, bias: s > 0 ? -0.16 : -0.04 });
  }
  // the body, thin and caved in, slumped shoulders, flaring where it peels off the seal
  form(t, [P.ell(x, sh + 1, 6.5, 3, 0.25), P.cap(x, sh + 2, x - 0.5, base - 6, 4.2, 4.6), P.ell(x, base - 2.5, 8.5, 4)], PELT, sk);
  // the hood: sagging forward and to one side, a fold where it slumps
  // no neck: the hood slumps straight into the shoulders, leaning off to one side
  form(t, [P.ell(x + 1.5 + turn * 0.5, y + 5.5, 4.4, 5.4, 0.35), P.ell(x + 1.5 + turn * 0.3, y + 10, 5, 3.6, 0.25), P.cap(x + 1, y + 11, x, sh + 1, 4.5, 5.5)], PELT, sk);
  fold(t, arc(x - 3, x + 5, y + 12, 1.5, 1), PELT);
  // caved-in creases down the body and the sleeves
  for (let yy = sh + 3; yy <= base - 7; yy++) if (t.get(x + 1, yy) >>> 24) t.pset(x + 1 + (yy % 6 < 3 ? 0 : 1), yy, PELT[0]);
  fold(t, arc(x - 4, x + 4, sh + 9, 1), PELT);
  // ragged where it came away: the base and the sleeve tips frayed
  for (let yy = 0; yy < t.h; yy++)
    for (let xx = 0; xx < t.w; xx++) {
      if (!(t.get(xx, yy) >>> 24)) continue;
      const edge = !(t.get(xx, yy + 1) >>> 24) || !(t.get(xx - 1, yy) >>> 24) || !(t.get(xx + 1, yy) >>> 24);
      if (edge && yy > sh + 12 && P.hash(xx, yy, seed + 11) < 0.35) t.pset(xx, yy, 0);
    }
  // the base peeled open on the hollow inside, its lip lit
  for (let xx = Math.round(x - 7); xx <= x + 8; xx++) {
    const u = (xx - x) / 8, top = Math.round(base - 1 + Math.abs(u) * 1.5 - Math.round(P.hash(xx, 1, seed) * 1.2));
    if (Math.abs(u) > 0.9 || !(t.get(xx, top - 1) >>> 24)) continue;
    t.pset(xx, top - 1, PELT[4]);
    for (let yy = top; yy <= base; yy++) t.pset(xx, yy, yy === base ? SLEEK[0] : O);
  }
  if (front) {
    // the face: just two dark eye holes, sagging with the hood
    hole(t, x + 0 + turn, y + 5.5, 1.2, 2.3);
    hole(t, x + 4 + turn, y + 7, 1.2, 2.1);
  } else {
    // its back: split open down the spine where the seal came out, ragged and dark
    for (let yy = sh - 1; yy <= base - 4; yy++) {
      const w = Math.sin(((yy - sh + 1) / (base - 3 - sh)) * Math.PI) * 0.9 + (P.hash(yy, 2, seed) < 0.4 ? 0.5 : 0);
      for (let xx = Math.round(x - w); xx <= x + w; xx++) t.pset(xx, yy, w > 0.8 ? O : SLEEK[0]);
      if (yy % 2) t.pset(Math.round(x + w) + 1, yy, PELT[3]);
    }
    if (turn) hole(t, x + turn * 1.6, y + 6, 1.1, 2);
  }
  for (let yy = 0; yy < t.h; yy++) for (let xx = 0; xx < t.w; xx++) if (t.get(xx, yy) >>> 24) b.pset(xx, yy, t.get(xx, yy));
}

function front() {
  const b = new P.Buf(S, S);
  const wet = { mod: dapple(5, 0.3, 0.16), k: 2.4, gain: 1.1, bias: -0.1 };
  // the rear flippers and the far fore flipper, behind
  for (const [a, l] of [[-0.55, 14], [0.05, 15]]) {
    const ex = 78 + Math.cos(a) * l, ey = 82 + Math.sin(a) * l;
    form(b, [P.cap(78, 82, ex, ey, 3.4, 1.6), P.ell(78 + Math.cos(a) * l * 0.8, 82 + Math.sin(a) * l * 0.8, 4.4, 2.6, a + Math.PI / 2)], SLEEK, { k: 1 });
    for (let k = 0.6; k <= 0.95; k += 0.08) b.pset(Math.round(78 + Math.cos(a) * l * k), Math.round(82 + Math.sin(a) * l * k), SLEEK[0]);
  }
  form(b, [P.cap(44, 82, 52, 89, 3.2, 2.4)], SLEEK, { k: 1, bias: -0.15 });
  // the seal: long, low, sleek, its head raised at the front
  form(b, [P.ell(46, 80, 19, 8.5, -0.05), P.ell(68, 82, 12, 6, -0.1), P.ell(28, 75, 9, 9), P.cap(26, 70, 23, 64, 7, 7.5)], SLEEK, wet);
  form(b, [P.ell(22, 62, 8.5, 7.5), P.cap(20, 64, 11, 68, 5, 3.6)], SLEEK, { ...wet, bias: -0.05 });
  // the shine running down its wet back
  for (let x = 30; x <= 74; x++) {
    const y = Math.round(73 + (x - 30) * 0.12 + ((x - 52) / 22) ** 2 * 3);
    if (P.hash(x, y, 17) < 0.8 && b.get(x, y) >>> 24) b.pset(x, y, SLEEK[x > 40 && x < 62 ? 4 : 3]);
  }
  // what it shed, standing up out of its back
  figure(b, 55, 43, 34);
  // its shadow on the seal's back where it lifts away
  for (let x = 45; x <= 66; x++)
    for (const y of [78, 79]) if (SLEEK.indexOf(b.get(x, y)) > 0 && (y === 78 || P.hash(x, y, 5) < 0.5)) b.pset(x, y, SLEEK[Math.abs(x - 56) > 9 ? 1 : 0]);
  // the near fore flipper, flat on the rock
  form(b, [P.cap(28, 80, 22, 86, 3.6, 2.8), P.ell(21, 87, 5, 2, -0.15)], SLEEK, { k: 1.2 });
  for (const x of [17, 19, 21]) b.pset(x, 88, SLEEK[0]);
  // the face: the same person's eyes, wide open now; a dark nose
  eye(b, 12, 56, "small", { ring: SLEEK[0], crease: SLEEK[2] });
  eye(b, 22, 56, "small", { ring: SLEEK[0], crease: SLEEK[2] });
  stamp(b, 8, 65, [" OO", "OOO", " O "], { O });
  for (const [x, y] of [[13, 67], [15, 68], [17, 67]]) b.pset(x, y, SLEEK[3]);
  return P.selout(b, SLEEK[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  const wet = { mod: dapple(6, 0.34, 0.16), k: 2.6, gain: 1.1, bias: -0.1 };
  // from behind and above: the seal lying away from you up the frame, its rear flippers at you, its
  // head round the right of the figure turned back to look; the figure from behind, its spine split
  for (const [a, l] of [[1.95, 13], [2.6, 14]]) {
    const ex = 22 + Math.cos(a) * l, ey = 54 + Math.sin(a) * l;
    form(b, [P.cap(22, 54, ex, ey, 3.4, 1.8), P.ell(22 + Math.cos(a) * l * 0.8, 54 + Math.sin(a) * l * 0.8, 4.4, 2.6, a + Math.PI / 2)], SLEEK, { k: 1 });
  }
  form(b, [P.ell(58, 44, 6, 3, 0.4)], SLEEK, { k: 1, bias: -0.1 });
  form(b, [P.ell(30, 50, 19, 11, -0.2), P.ell(42, 36, 13, 9, -0.5)], SLEEK, wet);
  form(b, [P.ell(51, 24, 9, 8), P.cap(47, 27, 42, 30, 4.5, 3.4)], SLEEK, { ...wet, bias: -0.05 });
  eye(b, 43, 18, "small", { ring: SLEEK[0], crease: SLEEK[2] });
  stamp(b, 39, 28, ["OO", "O "], { O });
  figure(b, 27, 9, 36, { front: false, turn: -2 });
  return P.selout(b, SLEEK[1], O);
}

module.exports = { selkith: front(), selkithBack: back() };
