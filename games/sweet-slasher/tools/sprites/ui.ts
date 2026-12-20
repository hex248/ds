// the interface's art: the upgrade icons (24 px, drawn like the sprites), and the big candy
// letters of the logo and the top screen's words.
import { pip, type Sprite } from "./candy";
import { type Buf, C, GLOW, OUTLINE_RED, P, R, type Ramp, WHITE, blank, blobs, box, finish, finishNightmare, glowEyes, shadeAt } from "./lib";

const inside = (b: Buf, x: number, y: number) => (b.get(x, y) >>> 24) !== 0;

/** recolours what's been drawn in one ramp into another, step for step, where `where` holds */
function recolour(b: Buf, from: Ramp, to: Ramp, where: (x: number, y: number) => boolean) {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const k = from.indexOf(b.get(x, y));
      if (k >= 0 && where(x, y)) b.pset(x, y, C(to, Math.round((k * (to.length - 1)) / (from.length - 1))));
    }
}

/** a four-point sparkle */
function sparkle(b: Buf, x: number, y: number, c = WHITE, big = false) {
  b.pset(x, y, c), b.pset(x - 1, y, c), b.pset(x + 1, y, c), b.pset(x, y - 1, c), b.pset(x, y + 1, c);
  if (big) b.pset(x - 2, y, c), b.pset(x + 2, y, c), b.pset(x, y - 2, c), b.pset(x, y + 2, c);
}

/** fills a polygon, shading each pixel with `shade(x, y)` */
function poly(b: Buf, pts: number[][], shade: (x: number, y: number) => number) {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (P.inPoly(x + 0.5, y + 0.5, pts)) b.pset(x, y, shade(x, y));
}

/** a ribbon of the swirl round (cx, cy): pink outside, cream inside, from angle a0 to a1 */
function ribbon(b: Buf, cx: number, cy: number, r: number, width: number, a0: number, a1: number, outer: Ramp = R.pink) {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      let a = Math.atan2(dy, dx);
      while (a < a0) a += Math.PI * 2;
      if (a > a1) continue;
      const head = (a - a0) / (a1 - a0), w = width * (0.45 + head * 0.55);
      if (Math.abs(d - r) > w / 2) continue;
      const inner = (d - r) / w + 0.5;
      b.pset(x, y, inner < 0.4 ? C(R.cream, 4) : shadeAt(outer, 0.35 + head * 0.5 - (dx + dy) * 0.012, x, y));
    }
}

// --- the upgrades ---------------------------------------------------------------------------

/** sharper candy: a candy cane, its end whittled to a point */
function damageIcon() {
  const b = blank(24);
  blobs(b, [P.cap(4.5, 19.5, 15, 9, 2.6, 2.6)], R.cream, { ambient: 0.4 });
  recolour(b, R.cream, R.cherry, (x, y) => ((x - y * 0.45 + 40) % 5) < 2.2);
  // the point, shaved bare to white sugar
  poly(b, [[13, 7.2], [17.2, 11.4], [20.5, 3.5]], (x, y) => shadeAt(R.cream, 0.95 - (x - 13) * 0.03 - (y - 4) * 0.03, x, y));
  b.line(14, 9, 19, 5, C(R.cream, 2));
  sparkle(b, 19, 8);
  return finish("icon_damage", b, R.cherry);
}

/** sugar rush: a bolt of lemon candy */
function speedIcon() {
  const b = blank(24);
  poly(b, [[14, 1.5], [5, 13.5], [11, 13.5], [8, 22.5], [19, 9.5], [13, 9.5], [17.5, 1.5]], (x, y) => shadeAt(R.lemon, 0.95 - x * 0.02 - y * 0.018, x, y));
  b.line(13, 3, 8, 11, C(R.cream, 4));
  sparkle(b, 19, 15, C(R.lemon, 5));
  b.pset(5, 4, C(R.lemon, 5)), b.pset(4, 18, C(R.lemon, 5));
  return finish("icon_speed", b, R.lemon);
}

/** big swirl: the swirl's ribbon, swept wide, arrows pointing out */
function sizeIcon() {
  const b = blank(24);
  ribbon(b, 11.5, 11.5, 6.2, 4.6, -Math.PI * 0.75, Math.PI * 0.95);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = Math.round(11.5 + sx * 9) - (sx > 0 ? 1 : 0), y = Math.round(11.5 + sy * 9) - (sy > 0 ? 1 : 0);
    const c = C(R.grape, 4);
    b.pset(x, y, c), b.pset(x - sx, y, c), b.pset(x, y - sy, c), b.pset(x - sx * 2, y, c), b.pset(x, y - sy * 2, c);
  }
  return finish("icon_size", b, R.pink);
}

/** twin swirl: two ribbons chasing round */
function twinIcon() {
  const b = blank(24);
  ribbon(b, 11.5, 11.5, 7, 4.6, -Math.PI, -0.15);
  ribbon(b, 11.5, 11.5, 7, 4.6, 0, Math.PI - 0.15, R.blue);
  return finish("icon_twin", b, R.pink);
}

/** quick feet: a running shoe, with speed lines */
function feetIcon() {
  const b = blank(24);
  blobs(b, [P.ell(12, 12.5, 5, 4.6), P.ell(16.5, 15, 4.6, 3), P.ell(9, 15, 4, 3)], R.blue, { ambient: 0.32, gloss: 0.3 });
  box(b, 5, 17, 16, 2, C(R.cream, 4)), box(b, 5, 19, 16, 1, C(R.cream, 2));
  b.pset(20, 17, C(R.cream, 3));
  for (const [x, y] of [[11, 10], [13, 11], [15, 12]]) b.pset(x, y, WHITE), b.pset(x + 1, y, C(R.blue, 1));
  // the tongue and heel tab
  b.pset(9, 8, C(R.cherry, 3)), b.pset(9, 9, C(R.cherry, 3));
  for (const [x, y, l] of [[1, 11, 3], [2, 14, 2], [1, 17, 2]]) box(b, x, y, l, 1, C(R.blue, 4));
  return finish("icon_feet", b, R.blue);
}

/** extra sweet: the candy heart, and a plus; in the nightmare, a heart of blood, dripping */
function heartIcon(nightmare = false) {
  const b = blank(24);
  const ramp = nightmare ? R.blood : R.pink;
  blobs(b, [P.ell(8, 10, 4.6, 4.4), P.ell(14.5, 10, 4.6, 4.4), P.cap(8.3, 12.5, 11.2, 20, 4.6, 1), P.cap(14.1, 12.5, 11.2, 20, 4.6, 1)], ramp, { gloss: 0.5, ambient: nightmare ? 0.5 : 0.32 });
  box(b, 6, 7, 2, 1, nightmare ? C(R.flesh, 5) : WHITE), b.pset(5, 8, nightmare ? C(R.flesh, 5) : WHITE);
  const c = nightmare ? C(R.bone, 4) : C(R.lemon, 4);
  box(b, 18, 2, 2, 6, c), box(b, 16, 4, 6, 2, c);
  if (!nightmare) return finish("icon_heart", b, R.pink);
  // blood running off its point
  for (let i = 0; i < 2; i++) b.pset(11, 21 + i, C(R.blood, 2));
  b.pset(11, 22, C(R.blood, 3));
  return finishNightmare("icon_heart_dark", b, R.blood);
}

/** sugar magnet: the horseshoe, gems flying to it */
function magnetIcon() {
  const b = blank(24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const dx = x + 0.5 - 11.5, dy = y + 0.5 - 9;
      const d = Math.hypot(dx, dy);
      const arc = dy < 0 ? d >= 3 && d <= 7.5 : Math.abs(dx) >= 3 && Math.abs(dx) <= 7.5 && dy < 7;
      if (!arc) continue;
      const v = 0.75 - (dx + 8) * 0.03 - (dy < 0 ? 0 : dy * 0.01);
      b.pset(x, y, dy >= 3.5 ? shadeAt(R.cream, v + 0.1, x, y) : shadeAt(R.cherry, v, x, y));
    }
  for (const [x, y, r] of [[5, 19, R.blue], [11, 21, R.lime], [17, 19, R.pink]] as const) {
    b.pset(x, y - 1, C(r, 4)), b.pset(x - 1, y, C(r, 3)), b.pset(x, y, C(r, 2)), b.pset(x + 1, y, C(r, 1)), b.pset(x, y + 1, C(r, 1));
  }
  return finish("icon_magnet", b, R.cherry);
}

/** hard candy: a round boiled sweet in its twisted wrapper */
function armorIcon() {
  const b = blank(24);
  for (const side of [-1, 1])
    poly(b, [[11.5 + side * 5, 11.5], [11.5 + side * 10.5, 6.5], [11.5 + side * 9, 11.5], [11.5 + side * 10.5, 16.5]], (x, y) => shadeAt(R.glass, 0.85 - (y - 6) * 0.04 - (side > 0 ? 0.15 : 0), x, y));
  blobs(b, [P.ell(11.5, 11.5, 6.4, 6)], R.blue, { gloss: 0.8, shine: 18, ambient: 0.3 });
  box(b, 8, 8, 2, 1, WHITE), b.pset(8, 9, WHITE);
  b.line(13, 7, 15, 9, C(R.blue, 4));
  return finish("icon_armor", b, R.blue);
}

/** hot cocoa: a mug with a marshmallow, steaming */
function cocoaIcon() {
  const b = blank(24);
  // the handle
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const d = Math.hypot((x + 0.5 - 17), (y + 0.5 - 15) * 1.1);
      if (d >= 2.2 && d <= 4.2 && x >= 16) b.pset(x, y, shadeAt(R.pink, 0.5 - (y - 12) * 0.03, x, y));
    }
  for (let y = 10; y < 22; y++)
    for (let x = 4; x < 17; x++) {
      const u = (x + 0.5 - 10.5) / 6.5, nz = Math.sqrt(Math.max(0, 1 - u * u));
      b.pset(x, y, shadeAt(R.pink, 0.55 + 0.4 * (-0.6 * u + 0.4 * nz) - (y > 19 ? 0.15 : 0), x, y));
    }
  box(b, 5, 10, 11, 2, C(R.choc, 2)), box(b, 6, 10, 6, 1, C(R.choc, 3));
  // the marshmallow, bobbing in it
  box(b, 8, 8, 4, 3, C(R.marsh, 5)), box(b, 8, 10, 4, 1, C(R.marsh, 3)), b.pset(11, 8, C(R.marsh, 4));
  for (const [x0, k] of [[7, 0], [12, 1]]) for (let i = 0; i < 4; i++) b.pset(x0 + ((i + k) % 2), 6 - i, C(R.glass, 4 - (i >> 1)));
  return finish("icon_cocoa", b, R.pink);
}

/** lolly orbit: a swirl lollipop, its path round */
function orbitIcon() {
  const b = blank(24);
  const ring = (front: boolean) => {
    for (let t = 0; t < Math.PI * 2; t += 0.02) {
      const s = Math.sin(t);
      if (s > 0 !== front) continue;
      const x = Math.round(11.5 + Math.cos(t) * 10 - 0.5), y = Math.round(12 + s * 3.6 - Math.cos(t) * 1.6 - 0.5);
      if (Math.floor(t * 4) % 2 === 0) b.pset(x, y, C(R.lemon, front ? 4 : 2));
    }
  };
  ring(false);
  for (let y = 13; y < 22; y++) box(b, 11, y, 2, 1, C(R.cream, y > 18 ? 2 : 4));
  blobs(b, [P.ell(11.5, 9, 5.6, 5.6)], R.pink, { gloss: 0.5, ambient: 0.35 });
  recolour(b, R.pink, R.cream, (x, y) => {
    const dx = x + 0.5 - 11.5, dy = y + 0.5 - 9, d = Math.hypot(dx, dy);
    return d < 5.2 && ((Math.atan2(dy, dx) + d * 0.9 + 20 * Math.PI) % (Math.PI * 2)) < 1.6;
  });
  ring(true);
  return finish("icon_orbit", b, R.pink);
}

/** pop rocks: crackling sugar bursting out */
function poprocksIcon() {
  const b = blank(24);
  const shards: [number, number, Ramp][] = [[-1.9, 8, R.pink], [-0.7, 8.5, R.blue], [0.5, 8, R.lemon], [1.6, 8.5, R.lime], [2.7, 8, R.grape], [3.9, 8.5, R.orange]];
  for (const [a, r, ramp] of shards) {
    const x = 11.5 + Math.cos(a) * r, y = 11.5 + Math.sin(a) * r;
    poly(b, [[x - 1.6, y], [x, y - 2.4], [x + 1.6, y], [x, y + 2.4]], (px, py) => C(ramp, px + 0.5 < x ? (py + 0.5 < y ? 5 : 3) : py + 0.5 < y ? 4 : 2));
  }
  poly(b, [[11.5, 4], [13, 10], [19, 11.5], [13, 13], [11.5, 19], [10, 13], [4, 11.5], [10, 10]], (x, y) => {
    const d = Math.hypot(x + 0.5 - 11.5, y + 0.5 - 11.5);
    return d < 2.5 ? WHITE : C(R.lemon, d < 4.5 ? 5 : 4);
  });
  return finish("icon_poprocks", b, R.lemon);
}

/** sugar high: a sugar cube, glittering */
function sugarIcon() {
  const b = blank(24);
  const top = [[11.5, 5], [19, 8.5], [11.5, 12], [4, 8.5]], left = [[4, 8.5], [11.5, 12], [11.5, 21], [4, 17.5]], right = [[11.5, 12], [19, 8.5], [19, 17.5], [11.5, 21]];
  const grain = (x: number, y: number) => (P.hash(x, y, 4) < 0.18 ? -0.25 : 0);
  poly(b, top, (x, y) => shadeAt(R.cream, 0.98 + grain(x, y), x, y));
  poly(b, left, (x, y) => shadeAt(R.cream, 0.68 + grain(x, y), x, y));
  poly(b, right, (x, y) => shadeAt(R.cream, 0.4 + grain(x, y), x, y));
  sparkle(b, 19, 4, C(R.gold, 5), true);
  sparkle(b, 3, 21, C(R.gold, 5));
  b.pset(21, 14, C(R.gold, 4));
  return finish("icon_sugar", b, R.cream);
}

/** candy crunch: a chunk of rock candy, split by a crack, with the bite's sparkle */
function crunchIcon() {
  const b = blank(24);
  // two halves of one crystal, the crack between them leaning right
  const halves: number[][][] = [
    [[4, 12], [8, 5], [12.5, 4], [11, 9.5], [13, 13], [10.5, 20], [6, 18]],
    [[13.5, 4.5], [17.5, 6], [20, 12.5], [17, 19], [11.8, 20], [14.2, 13], [12.2, 9.5]],
  ];
  for (const [i, half] of halves.entries())
    poly(b, half, (x, y) => shadeAt(R.mint, 0.92 - (x - 4) * 0.018 - (y - 4) * 0.022 - i * 0.12 + (P.hash(x, y, 9) < 0.12 ? 0.18 : 0), x, y));
  // facets
  b.line(8, 6, 7, 12, C(R.mint, 5)), b.line(16, 7, 18, 12, C(R.mint, 4));
  box(b, 6, 8, 1, 2, WHITE);
  sparkle(b, 19, 3, WHITE, true);
  b.pset(3, 4, C(R.lemon, 5)), b.pset(21, 21, C(R.lemon, 5));
  return finish("icon_crunch", b, R.mint);
}

/** sweet streak: a cherry drop streaking up, its trail burning lemon to orange */
function streakIcon() {
  const b = blank(24);
  poly(b, [[2, 21.5], [11.5, 9], [16, 13.5]], (x, y) => {
    const along = (x + (21.5 - y)) / 30;
    return along < 0.45 ? C(R.orange, 2 + along * 6) : C(R.lemon, 2 + along * 3);
  });
  b.line(4, 20, 12, 12, C(R.lemon, 5));
  blobs(b, [P.ell(15.5, 8.5, 5.4, 5.4)], R.cherry, { gloss: 0.7, shine: 16, ambient: 0.32 });
  box(b, 13, 5, 2, 1, WHITE), b.pset(13, 6, WHITE);
  sparkle(b, 21, 17, C(R.lemon, 5));
  b.pset(5, 13, C(R.orange, 4)), b.pset(9, 18, C(R.orange, 5));
  return finish("icon_streak", b, R.cherry);
}

// the nightmare's, outlined in its red

/** bone scythe: a bone handle, a curved blade */
function scytheIcon() {
  const b = blank(24);
  blobs(b, [P.cap(9, 21, 16, 4, 1.4, 1.4), P.ell(9, 21, 2, 1.6), P.ell(16, 4, 1.9, 1.8)], R.bone, { ambient: 0.35 });
  // the blade: a crescent sweeping left and down from the top of the handle
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const outer = Math.hypot((x + 0.5 - 13) / 11, (y + 0.5 - 12) / 9.5), inner = Math.hypot((x + 0.5 - 13.5) / 10.5, (y + 0.5 - 14.5) / 9.5);
      if (outer > 1 || inner < 1 || x > 15 || y > 12) continue;
      b.pset(x, y, shadeAt(R.steel, 0.95 - (1 - outer) * 3 - (y - 2) * 0.02, x, y));
    }
  b.pset(11, 17, C(R.bone, 2)), b.pset(13, 12, C(R.bone, 2));
  return finishNightmare("icon_scythe", b, R.bone);
}

/** haunted teeth: three of them, glowing */
function teethIcon() {
  const b = blank(24);
  const tooth = (x: number, y: number) => {
    blobs(b, [P.ell(x, y, 3.2, 2.6)], R.bone.slice(2), { ambient: 0.6 });
    box(b, Math.round(x) - 2, Math.round(y) + 2, 1, 3, C(R.bone, 4)), box(b, Math.round(x) + 1, Math.round(y) + 2, 1, 3, C(R.bone, 4));
  };
  tooth(6.5, 6), tooth(17, 8), tooth(11, 15.5);
  const out = P.crop(P.selout(b, GLOW[1], OUTLINE_RED), 1, 1, 24, 24);
  for (const [x, y] of [[5, 4], [16, 6], [10, 14]]) out.pset(x, y, GLOW[0]);
  return out;
}

/** blood pool: pip's burning trail, hot pink, still bubbling */
function poolIcon() {
  const b = blank(24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const a = Math.atan2(y - 16, x - 11.5), d = Math.hypot(x + 0.5 - 11.5, (y + 0.5 - 16) * 1.9);
      if (d > 9 + Math.sin(a * 3 + 1) * 1.2) continue;
      b.pset(x, y, shadeAt(R.pink, 0.75 - (x - 4) * 0.02 - (y - 11) * 0.05, x, y));
    }
  for (const [x, y] of [[8, 15], [14, 17]]) box(b, x, y, 2, 1, C(R.cream, 4));
  // a drop falling into it
  blobs(b, [P.ell(11.5, 6.5, 2, 2.3), P.cap(11.5, 5.5, 11.5, 2.5, 1.3, 0.3)], R.pink, { ambient: 0.4, gloss: 0.5 });
  return finishNightmare("icon_pool", b, R.pink);
}

/** shadow pip: pip gone dark, eyes glowing */
function shadowIcon() {
  const src = pip().frames[0];
  const b = blank(24);
  const lum = (c: number) => { const [r, g, bl] = P.unpack(c); return (r * 0.3 + g * 0.55 + bl * 0.15) / 255; };
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const c = src.get(x, y);
      if (!(c >>> 24) || x === 0 || y === 0 || x === 23 || y === 23) continue;
      b.pset(x, y, shadeAt(R.void, lum(c) * 0.95, x, y));
    }
  // its eyes where pip's are
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (src.get(x, y) === C(R.ink, 0) && src.get(x + 1, y) === C(R.ink, 0) && src.get(x, y - 1) === WHITE) glowEyes(b, [x], y - 1);
  return P.crop(P.selout(b, C(R.violet, 2), OUTLINE_RED), 1, 1, 24, 24);
}

/** bone breaker: a bone snapping in two, splinters flying */
function bonebreakIcon() {
  const b = blank(24);
  // the two halves, knuckle ends out, broken ends parted at the middle
  blobs(b, [P.cap(3.5, 19.5, 8.5, 14.5, 1.8, 1.8), P.ell(3, 21, 2.2, 1.8), P.ell(5, 19, 1.9, 2.1)], R.bone, { ambient: 0.38 });
  blobs(b, [P.cap(15.5, 9.5, 20.5, 4.5, 1.8, 1.8), P.ell(21, 3, 1.8, 2.2), P.ell(19, 5, 2.1, 1.9)], R.bone, { ambient: 0.38 });
  // jagged broken ends, and splinters flying from the snap
  for (const [x, y] of [[9, 13], [10, 14], [14, 9], [15, 10]]) b.pset(x, y, C(R.bone, 5));
  for (const [x, y] of [[11, 9], [13, 14], [10, 10]]) b.pset(x, y, C(R.bone, 4));
  sparkle(b, 12, 12, GLOW[0], true);
  return finishNightmare("icon_bonebreak", b, R.bone);
}

/** lifeblood: a heart of blood, a drop falling from it */
function lifebloodIcon() {
  const b = blank(24);
  blobs(b, [P.ell(8.5, 9, 4.6, 4.4), P.ell(15.5, 9, 4.6, 4.4)], R.blood, { gloss: 0.6, shine: 14, ambient: 0.3 });
  poly(b, [[4.2, 10.5], [19.8, 10.5], [12, 19]], (x, y) => shadeAt(R.blood, 0.55 - (y - 10) * 0.03 - (x - 4) * 0.01, x, y));
  box(b, 6, 6, 2, 1, C(R.pink, 4));
  blobs(b, [P.ell(18, 19.5, 1.6, 1.9)], R.blood, { ambient: 0.4, gloss: 0.6 });
  return finishNightmare("icon_lifeblood", b, R.blood);
}

/** watching eyes: two eyeballs, looking out */
function eyesIcon() {
  const b = blank(24);
  for (const [x, y, r] of [[8, 9, 5], [16, 15, 4.4]] as const) {
    blobs(b, [P.ell(x, y, r, r)], R.bone.slice(2), { ambient: 0.62, gloss: 0.5 });
    blobs(b, [P.ell(x + 1.5, y - 0.5, r * 0.5, r * 0.5)], R.sac, { ambient: 0.6 });
    box(b, Math.round(x + 1), Math.round(y - 1), 2, 2, C(R.void, 0));
  }
  b.line(3, 11, 5, 10, C(R.blood, 3)), b.line(13, 18, 14, 16, C(R.blood, 3));
  return finishNightmare("icon_eyes", b, R.bone);
}

/** banshee wail: a howling mouth, the scream's rings spreading out */
function wailIcon() {
  const b = blank(24);
  // the scream's waves, either side of the mouth
  for (const r of [7, 10]) {
    for (let a = -0.75; a <= 0.75; a += 0.04)
      for (const side of [-1, 1]) {
        const x = Math.round(11.5 + side * Math.cos(a) * r), y = Math.round(11.5 + Math.sin(a) * r);
        b.pset(x, y, C(R.steel, r > 8 ? 2 : 4));
      }
  }
  blobs(b, [P.ell(11.5, 11.5, 3.6, 4.6)], R.void, { ambient: 0.5 });
  blobs(b, [P.ell(11.5, 12.5, 1.6, 2.4)], R.blood, { ambient: 0.4 });
  return finishNightmare("icon_wail", b, R.steel);
}

/** cold dread: a ghostly snowflake, frost spreading */
function dreadIcon() {
  const b = blank(24);
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    const dx = Math.cos(a) * 9, dy = Math.sin(a) * 9;
    b.line(Math.round(11.5 - dx), Math.round(11.5 - dy), Math.round(11.5 + dx), Math.round(11.5 + dy), C(R.violet, 4));
    for (const t of [-1, 1]) {
      const bx = 11.5 + t * dx * 0.6, by = 11.5 + t * dy * 0.6;
      const px = -Math.sin(a) * 2.5, py = Math.cos(a) * 2.5;
      b.line(Math.round(bx - px), Math.round(by - py), Math.round(bx + px), Math.round(by + py), C(R.violet, 5));
    }
  }
  blobs(b, [P.ell(11.5, 11.5, 2.4, 2.4)], R.violet, { ambient: 0.6 });
  sparkle(b, 11, 11, WHITE);
  return finishNightmare("icon_dread", b, R.violet);
}

export function icons(): Sprite[] {
  const all: Record<string, () => Buf> = {
    damage: damageIcon, speed: speedIcon, size: sizeIcon, twin: twinIcon, feet: feetIcon, heart: heartIcon,
    magnet: magnetIcon, armor: armorIcon, cocoa: cocoaIcon, orbit: orbitIcon, poprocks: poprocksIcon, sugar: sugarIcon,
    crunch: crunchIcon, streak: streakIcon,
    scythe: scytheIcon, teeth: teethIcon, pool: poolIcon, shadow: shadowIcon,
    bonebreak: bonebreakIcon, lifeblood: lifebloodIcon, eyes: eyesIcon, wail: wailIcon, dread: dreadIcon,
  };
  return [...Object.entries(all).map(([name, draw]) => ({ name: `icon_${name}`, frames: [draw()] })), { name: "icon_heart_dark", frames: [heartIcon(true)] }];
}

// --- candy letters ------------------------------------------------------------------------

type Stroke = number[][];
/** points round an ellipse from angle a0 to a1 in degrees (0 right, 90 down) */
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Stroke => {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 15));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
};

/** each letter: its width in units, and its strokes; letters are 6 units tall */
const LETTERS: Record<string, [number, Stroke[]]> = {
  A: [4, [[[0, 6], [0, 2], ...arc(2, 2, 2, 2, 180, 360), [4, 6]], [[0, 3.8], [4, 3.8]]]],
  B: [4, [[[0, 0], [0, 6]], [[0, 0], [2.4, 0], ...arc(2.4, 1.5, 1.4, 1.5, -90, 90), [0, 3]], [[0, 3], [2.5, 3], ...arc(2.5, 4.5, 1.5, 1.5, -90, 90), [0, 6]]]],
  C: [4, [arc(2.1, 3, 2.1, 3, -40, -320)]],
  D: [4, [[[0, 0], [0, 6]], [[0, 0], [1.4, 0], ...arc(1.4, 3, 2.6, 3, -90, 90), [0, 6]]]],
  E: [3.6, [[[3.6, 0], [0, 0], [0, 6], [3.6, 6]], [[0, 3], [3, 3]]]],
  G: [4.2, [arc(2.1, 3, 2.1, 3, -40, -320), [[2.4, 3.6], [4.1, 3.6], [4.1, 5]]]],
  H: [4, [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]]],
  I: [0, [[[0, 0], [0, 6]]]],
  L: [3.4, [[[0, 0], [0, 6], [3.4, 6]]]],
  M: [5, [[[0, 6], [0, 0], [2.5, 3.6], [5, 0], [5, 6]]]],
  N: [4, [[[0, 6], [0, 0], [4, 6], [4, 0]]]],
  O: [4.2, [arc(2.1, 3, 2.1, 3, 0, 360)]],
  P: [4, [[[0, 6], [0, 0], [2.4, 0], ...arc(2.4, 1.6, 1.6, 1.6, -90, 90), [0, 3.2]]]],
  R: [4, [[[0, 6], [0, 0], [2.4, 0], ...arc(2.4, 1.6, 1.6, 1.6, -90, 90), [0, 3.2]], [[2.2, 3.2], [4, 6]]]],
  S: [4, [[...arc(2, 1.5, 2, 1.5, -20, -270), ...arc(2, 4.5, 2, 1.5, -90, 160)]]],
  T: [4, [[[0, 0], [4, 0]], [[2, 0], [2, 6]]]],
  U: [4, [[[0, 0], [0, 4], ...arc(2, 4, 2, 2, 180, 0), [4, 0]]]],
  V: [4, [[[0, 0], [2, 6], [4, 0]]]],
  W: [5.4, [[[0, 0], [1.3, 6], [2.7, 2.2], [4.1, 6], [5.4, 0]]]],
  Y: [4, [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]]],
  "!": [0, [[[0, 0], [0, 3.6]], [[0, 5.9], [0, 6]]]],
  " ": [1.6, []],
};

/**
 * a word in glossy candy letters: `u` pixels to a unit, strokes `r` thick. `ramp` fills it;
 * `stripe` paints a candy cane's twist across it in a second ramp.
 */
export function candyWord(text: string, o: { u: number; r: number; ramp: Ramp; stripe?: Ramp; gap?: number }): Buf {
  const gap = o.gap ?? Math.max(2, Math.round(o.u * 0.6));
  const chars = [...text.toUpperCase()];
  const widths = chars.map((ch) => LETTERS[ch][0] * o.u + 2 * o.r);
  const pad = 4;
  const w = Math.ceil(widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1) + pad * 2), h = Math.ceil(6 * o.u + 2 * o.r + pad * 2);
  const b = blank(w, h);
  let x0 = pad;
  chars.forEach((ch, i) => {
    const [, strokes] = LETTERS[ch];
    const parts = strokes.flatMap((s) => s.slice(0, -1).map((p, k) => P.cap(x0 + o.r + p[0] * o.u, pad + o.r + p[1] * o.u, x0 + o.r + s[k + 1][0] * o.u, pad + o.r + s[k + 1][1] * o.u, o.r, o.r)));
    if (parts.length) blobs(b, parts, o.ramp, { k: 0.35, ambient: 0.42, gloss: 0.45, shine: 14 });
    x0 += widths[i] + gap;
  });
  if (o.stripe) recolour(b, o.ramp, o.stripe, (x, y) => ((x + y * 0.8 + 400) % (o.u * 2.4)) < o.u * 1.1);
  // outline b, then a second, darker ring and a drop shadow, so it holds over the busy floor
  const lined = P.selout(b, C(o.ramp, 1), C(R.ink, 1));
  const out = blank(w, h);
  const ring = (x: number, y: number) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => inside(lined, x + dx, y + dy));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (inside(lined, x, y)) continue;
      if (ring(x, y)) out.pset(x, y, C(R.ink, 0));
      else if (inside(lined, x - 2, y - 2) || inside(lined, x - 1, y - 2) || inside(lined, x - 2, y - 1)) out.pset(x, y, C(R.ink, 2));
    }
  out.sprite(lined, 0, 0);
  return P.trim(out, 0);
}

/** the logo: SWEET in strawberry, SLASHER striped like a candy cane, at `u` pixels a unit */
export function logo(u: number, r: number): Buf {
  const sweet = candyWord("sweet", { u, r, ramp: R.pink });
  const slasher = candyWord("slasher", { u, r, ramp: R.cream, stripe: R.cherry });
  const w = Math.max(sweet.w, slasher.w), lift = Math.round(u * 0.6);
  const out = blank(w, sweet.h + slasher.h - lift);
  out.sprite(slasher, (w - slasher.w) >> 1, sweet.h - lift);
  out.sprite(sweet, (w - sweet.w) >> 1, 0);
  return out;
}

/** the top screen's words, by name */
export function words(): Record<string, Buf> {
  const stack = (a: Buf, b: Buf) => {
    const w = Math.max(a.w, b.w), out = blank(w, a.h + b.h - 2);
    out.sprite(a, (w - a.w) >> 1, 0), out.sprite(b, (w - b.w) >> 1, a.h - 2);
    return out;
  };
  const word = (t: string, ramp: Ramp, stripe?: Ramp) => candyWord(t, { u: 3.6, r: 2.2, ramp, stripe });
  return {
    logo: logo(5.6, 3.3),
    crash: stack(word("sugar", R.cherry), word("crash!", R.cherry)),
    paused: word("paused", R.grape),
    levelup: word("level up!", R.lemon),
    boss: word("boss!", R.orange),
    youwin: word("you win!!", R.gold),
    dreams: stack(word("sweet", R.blue), word("dreams", R.blue)),
  };
}
