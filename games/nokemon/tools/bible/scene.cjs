// hollowmere test screen: 240x160, 15x10 metatiles of 16x16. day and night.
const { P, RAMPS: R, out } = require("./palette.cjs");
const { all: player, toBuf, mirror } = require("./player.cjs");

const MAP = [
  "TTTTTTT==TTTTTT",
  "TT......==...TT",
  "T........=....T",
  "T........=..rr~",
  "..........=.r~~",
  "..f..=====..~~~",
  "..f..=.......bb",
  "TT...=...r~~~~~",
  "TT...=..r~~~~~~",
  "TTT..=.r~~~~~~~",
];
const W = 240, H = 160;
const tileAt = (x, y) => {
  const tx = Math.max(0, Math.min(14, Math.floor(x / 16))), ty = Math.max(0, Math.min(9, Math.floor(y / 16)));
  return MAP[ty][tx];
};
// organic borders: look the tile up a little off from the pixel, by smooth noise
const jit = (x, y, s) => (P.fbm(x * 0.09, y * 0.09, 3, s) - 0.5) * 9;
const ground = (x, y) => {
  const t = tileAt(x + jit(x, y, 1), y + jit(x, y, 2));
  return t === "T" || t === "f" || t === "r" || t === "b" ? (t === "b" ? "~" : ".") : t;
};

const pick = (ramp, v, x, y) => ramp[P.band(Math.max(0, Math.min(1, v)), ramp.length, x, y, 0.25)];

function paintGround(b) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const g = ground(x, y);
      const n = P.fbm(x * 0.07, y * 0.07, 3, 7);
      if (g === "~") {
        // depth from the distance to land, sampled coarsely
        let d = 0;
        for (const [a, c] of [[0, -3], [0, -6], [-4, 0], [4, 0], [0, -10], [-8, 0], [8, 0]]) if (ground(x + a, y + c) !== "~") d++;
        const shore = ground(x, y - 1) !== "~" || ground(x, y - 2) !== "~";
        const m = P.fbm(x * 0.012, y * 0.07, 2, 9);
        const lvl = m + (d ? 0.08 : 0) > 0.56 ? 2 : m > 0.42 ? 1 : 0;
        const rip = P.noise(x * 0.25, y * 1.6, 11) > 0.8 && P.noise(x * 0.05, y * 0.4, 13) > 0.45;
        const under = ground(x, y - 1) !== "~" || ground(x, y - 2) !== "~" ? 1 : 0;
        b.pset(x, y, shore && under ? R.water[4] : rip ? R.water[Math.min(4, lvl + 2)] : R.water[1 + lvl]);
      } else if (g === "=") {
        const pebble = P.noise(x * 0.9, y * 0.9, 5) > 0.82;
        const v = 0.45 + (n - 0.5) * 0.6;
        b.pset(x, y, pebble ? R.earth[1] : pick(R.earth.slice(2, 5), v, x, y));
        if (pebble && ground(x - 1, y - 1) === "=" && P.noise((x - 1) * 0.9, (y - 1) * 0.9, 5) <= 0.82) b.pset(x - 1, y - 1, R.earth[4]);
      } else {
        // grass, with mud where it meets the water
        const nearWater = ground(x, y + 2) === "~" || ground(x + 2, y) === "~" || ground(x - 2, y) === "~";
        const v = 0.45 + (P.fbm(x * 0.04, y * 0.04, 2, 17) - 0.5) * 0.8;
        b.pset(x, y, nearWater ? R.earth[1] : pick(R.marsh.slice(1, 4), v, x, y));
      }
    }
  // tufts on grass: a lit blade over a dark root
  const rnd = P.rng(3);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H);
    if (ground(x, y) !== "." || ground(x, y + 2) !== "." || tileAt(x, y) !== ".") continue;
    b.pset(x, y + 1, R.marsh[1]);
    b.pset(x, y, R.marsh[4]);
    if (rnd() < 0.5) b.pset(x + 1, y, R.marsh[3]);
  }
}

// a lit blob shape: shade by the normal against a top-left light
function lump(b, cx, cy, rx, ry, ramp, seed, rough = 0.18) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      const r = Math.sqrt(dx * dx + dy * dy) - (P.noise(x * 0.45, y * 0.45, seed) - 0.5) * rough * 2;
      if (r > 1) continue;
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, dx * dx + dy * dy)));
      let v = 0.5 + (-dx * 0.55 - dy * 0.75 + nz * 0.4) * 0.5;
      v += (P.noise(x * 0.6, y * 0.6, seed + 3) - 0.5) * 0.3;
      if (r > 0.86) v -= 0.25;
      b.pset(x, y, pick(ramp, v, x, y));
    }
}

const objects = [];
const obj = (y, fn, actor = false) => objects.push({ y, fn, actor });

// treeline: crowded dark willows and alders, overlapping
function tree(cx, base, size, seed) {
  obj(base, (b) => {
    for (let y = base - size * 0.6; y <= base; y++) {
      b.pset(cx, y, R.wood[1]);
      b.pset(cx + 1, y, R.wood[0]);
      b.pset(cx - 1, y, R.wood[2]);
    }
    const ramp = [R.night[1], R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3]];
    lump(b, cx, base - size * 1.05, size * 0.75, size * 0.55, ramp, seed);
    lump(b, cx - size * 0.45, base - size * 0.75, size * 0.5, size * 0.4, ramp, seed + 1);
    lump(b, cx + size * 0.5, base - size * 0.7, size * 0.5, size * 0.42, ramp, seed + 2);
    // hanging strands: a willow's tell
    const rnd = P.rng(seed);
    for (let i = 0; i < size; i++) {
      const x = Math.round(cx - size * 0.9 + rnd() * size * 1.8), y0 = Math.round(base - size * 0.6 + rnd() * 4);
      const len = 3 + Math.floor(rnd() * 5);
      for (let k = 0; k < len; k++) b.pset(x, y0 + k, k === len - 1 ? R.marsh[3] : R.marsh[1]);
    }
  });
}
{
  const rnd = P.rng(9);
  for (let ty = 0; ty < 10; ty++)
    for (let tx = 0; tx < 15; tx++)
      if (MAP[ty][tx] === "T") tree(tx * 16 + 8 + Math.round((rnd() - 0.5) * 6), ty * 16 + 15, 10 + Math.round(rnd() * 3), 20 + tx * 7 + ty * 31);
}

// the player's house: slate roof, weathered boards, one warm window
const HOUSE = { x: 40, y: 26, w: 72, h: 54 };
obj(HOUSE.y + HOUSE.h, (b) => {
  const { x, y, w, h } = HOUSE;
  const wallTop = y + 24;
  // walls: vertical boards
  for (let yy = wallTop; yy < y + h; yy++)
    for (let xx = x + 3; xx < x + w - 3; xx++) {
      const seam = (xx - x) % 5 === 0;
      const v = 0.5 + (P.noise(xx * 0.3, yy * 0.08, 4) - 0.5) * 0.5 - (yy - wallTop) * 0.004 + (xx < x + 12 ? 0.08 : 0);
      b.pset(xx, yy, seam ? R.stone[1] : pick(R.stone.slice(2, 5), v, xx, yy));
    }
  // stone footing
  for (let xx = x + 3; xx < x + w - 3; xx++) {
    b.pset(xx, y + h - 3, R.stone[1]);
    b.pset(xx, y + h - 2, (xx >> 2) % 2 ? R.slate[2] : R.slate[1]);
    b.pset(xx, y + h - 1, R.slate[0]);
  }
  // roof: overhanging slate rows, darker at the eaves
  for (let yy = y; yy < wallTop + 3; yy++) {
    const inset = Math.max(0, 6 - (yy - y));
    for (let xx = x + inset; xx < x + w - inset; xx++) {
      const row = Math.floor((yy - y) / 4), off = row % 2 ? 3 : 0;
      const edge = (yy - y) % 4 === 3 || (xx + off) % 7 === 0;
      const v = 0.75 - (yy - y) / 34 + (P.noise(xx * 0.5, yy * 0.5, 8) - 0.5) * 0.3;
      b.pset(xx, yy, edge ? R.slate[0] : pick(R.slate.slice(1, 5), v, xx, yy));
    }
  }
  for (let xx = x + 6; xx < x + w - 6; xx++) b.pset(xx, y, R.slate[4]);
  // eave shadow on the wall
  for (let xx = x + 3; xx < x + w - 3; xx++) { b.pset(xx, wallTop + 3, R.night[1]); b.pset(xx, wallTop + 4, R.stone[1]); }
  // chimney
  for (let yy = y - 8; yy < y + 6; yy++) for (let xx = x + w - 20; xx < x + w - 13; xx++)
    b.pset(xx, yy, xx === x + w - 20 ? R.stone[4] : yy < y - 6 ? R.stone[1] : pick(R.stone.slice(1, 4), 0.5 - (xx - (x + w - 20)) * 0.05, xx, yy));
  // door
  const dx = x + 22, dy = y + h - 20;
  for (let yy = dy; yy < y + h - 3; yy++) for (let xx = dx; xx < dx + 12; xx++) {
    const edge = xx === dx || xx === dx + 11 || yy === dy;
    b.pset(xx, yy, edge ? R.wood[0] : (xx - dx) % 4 === 0 ? R.wood[1] : R.wood[2]);
  }
  b.pset(dx + 9, dy + 9, R.lantern[2]);
  // window, lit from inside
  const wx = x + 44, wy = y + h - 22;
  for (let yy = wy; yy < wy + 11; yy++) for (let xx = wx; xx < wx + 14; xx++) {
    const frame = xx === wx || xx === wx + 13 || yy === wy || yy === wy + 10 || xx === wx + 7 || yy === wy + 5;
    b.pset(xx, yy, frame ? R.wood[0] : pick(R.lantern.slice(1, 4), 0.75 - (yy - wy) * 0.05, xx, yy));
  }
  for (let xx = wx - 1; xx < wx + 15; xx++) b.pset(xx, wy + 11, R.wood[2]);
});
const glowSpots = [];
glowSpots.push({ x: HOUSE.x + 51, y: HOUSE.y + HOUSE.h - 16, r: 22, k: 0.7 });

// fence: weathered posts with caps, two thick rails, a run along the yard meeting a run down the side
function post(b, x, y) {
  for (let yy = y; yy < y + 9; yy++) for (let xx = x; xx < x + 4; xx++)
    b.pset(xx, yy, yy === y ? R.wood[4] : yy === y + 1 ? R.wood[3] : xx === x ? R.wood[3] : xx === x + 3 ? R.wood[0] : (yy + xx) % 4 === 0 ? R.wood[1] : R.wood[2]);
  for (let xx = x; xx < x + 4; xx++) b.pset(xx, y + 9, R.night[1]);
  b.pset(x - 1, y + 8, R.marsh[3]); b.pset(x + 4, y + 7, R.marsh[3]); b.pset(x + 4, y + 8, R.marsh[1]);
}
obj(5 * 16 + 14, (b) => {
  // the horizontal run: rails drawn first, posts over them
  const y0 = 5 * 16 + 4;
  for (let x = 0; x < 38; x++) {
    if (x > 14 && x < 21) continue; // a broken rail
    for (const ry of [y0 + 2, y0 + 6]) {
      b.pset(x, ry, R.wood[3]);
      b.pset(x, ry + 1, x % 7 === 0 ? R.wood[0] : R.wood[1]);
    }
  }
  b.pset(15, y0 + 3, R.wood[2]); b.pset(16, y0 + 4, R.wood[1]); b.pset(20, y0 + 6, R.wood[2]);
  for (const x of [2, 18]) post(b, x, y0);
});
obj(6 * 16 + 15, (b) => {
  // the vertical run, seen from above: a rail down the middle between posts
  const x = 2 * 16 + 4;
  for (let yy = 5 * 16 + 12; yy < 7 * 16 + 4; yy++) { b.pset(x + 1, yy, R.wood[3]); b.pset(x + 2, yy, R.wood[1]); }
  for (const y of [5 * 16 + 4, 6 * 16 + 2, 6 * 16 + 14]) post(b, x, y);
});

// reeds along the water
{
  const rnd = P.rng(41);
  for (let ty = 0; ty < 10; ty++) for (let tx = 0; tx < 15; tx++) {
    if (MAP[ty][tx] !== "r") continue;
    for (let i = 0; i < 9; i++) {
      const x = tx * 16 + 1 + Math.floor(rnd() * 14), base = ty * 16 + 8 + Math.floor(rnd() * 8), h = 6 + Math.floor(rnd() * 7);
      const lean = rnd() < 0.5 ? -1 : 1;
      obj(base, (b) => {
        for (let k = 0; k < h; k++) {
          const xx = x + (k > h * 0.6 ? lean : 0);
          b.pset(xx, base - k, k < 2 ? R.reed[0] : k < h - 3 ? R.reed[1 + (x % 2)] : R.reed[3]);
        }
        if (h > 9) { b.pset(x + lean, base - h, R.wood[2]); b.pset(x + lean, base - h - 1, R.wood[1]); } // a bulrush head
      });
    }
  }
}

// boardwalk east to edith's
obj(6 * 16 + 14, (b) => {
  const y0 = 6 * 16 + 3;
  for (let x = 13 * 16 - 6; x < W; x++) {
    for (let y = y0; y < y0 + 10; y++) {
      const gap = (x - 3) % 6 === 0;
      const v = 0.55 + (P.noise(x * 0.2, y * 0.7, 12) - 0.5) * 0.5 - (y - y0) * 0.03;
      b.pset(x, y, gap ? R.wood[0] : pick(R.wood.slice(1, 5), v, x, y));
    }
    b.pset(x, y0 + 10, R.wood[0]);
    b.pset(x, y0 + 11, R.night[1]);
    if ((x - 3) % 18 === 0) for (let y = y0 + 10; y < y0 + 15; y++) { b.pset(x, y, R.wood[0]); b.pset(x + 1, y, R.wood[1]); }
  }
});

// the magic lantern: an iron post with a warm glass head
const LAN = { x: 9 * 16 + 4, y: 5 * 16 + 14 };
obj(LAN.y, (b) => {
  const { x, y } = LAN;
  for (let yy = y - 22; yy <= y; yy++) { b.pset(x, yy, R.stone[2]); b.pset(x + 1, yy, R.stone[0]); }
  for (let xx = x - 2; xx <= x + 3; xx++) b.pset(xx, y, R.stone[0]);
  for (let xx = x - 3; xx <= x + 4; xx++) b.pset(xx, y - 23, R.stone[0]);
  for (let yy = y - 33; yy < y - 23; yy++) for (let xx = x - 3; xx <= x + 4; xx++) {
    const frame = xx === x - 3 || xx === x + 4;
    const v = 0.9 - Math.abs(xx - x - 0.5) * 0.12 - Math.abs(yy - (y - 28)) * 0.06;
    b.pset(xx, yy, frame ? R.stone[0] : pick(R.lantern.slice(1, 5), v, xx, yy));
  }
  for (let xx = x - 2; xx <= x + 3; xx++) b.pset(xx, y - 34, R.stone[1]);
  b.pset(x, y - 35, R.stone[0]); b.pset(x + 1, y - 35, R.stone[0]); b.pset(x, y - 36, R.stone[1]);
});
glowSpots.push({ x: LAN.x + 1, y: LAN.y - 28, r: 40, k: 1 });

// a cloaked figure in a dark, heavy cloak: pointed hood, cord at the waist, folds, a ragged hem.
// back view faces away; front view has nothing but shadow inside the hood.
const CLOAK_MASK = [
  "................",
  "........#.......",
  ".......###......",
  "......####......",
  ".....######.....",
  ".....######.....",
  "....########....",
  "....########....",
  "....########....",
  "....########....",
  "...##########...",
  "..############..",
  "..############..",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  ".##############.",
  "..#############.",
  "..##.####.###.#.",
  "...#..##...#....",
  "................",
  "................",
  "................",
  "................",
];
function cloaked(front = false) {
  const C = R.cloak, b = new P.Buf(16, 32);
  const inside = (x, y) => CLOAK_MASK[y]?.[x] === "#";
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    if (!inside(x, y)) continue;
    let v;
    if (y <= 10) {
      // the hood: a dome lit from the top left, a seam down its middle
      const dx = (x - 7.5) / 4.5, dy = (y - 6) / 5;
      v = 0.55 - dx * 0.35 - dy * 0.25;
      if (!front && x === 8 && y > 2 && y < 10) v -= 0.3;
    } else {
      // heavy folds hanging from the shoulders, darker towards the hem and the right
      const fold = Math.cos((x - 2) * 1.25 + (y > 20 ? 0.4 : 0));
      v = 0.42 + fold * 0.22 - (x - 7.5) * 0.03 - (y - 12) * 0.012;
      if (y === 11 || y === 12) v += 0.12; // the cape's edge over the shoulders
    }
    const i = v > 0.7 ? 3 : v > 0.5 ? 2 : v > 0.3 ? 1 : 0;
    b.pset(x, y, C[i]);
  }
  // the cape's lower edge: a dark line across the back at the shoulders
  for (let x = 3; x <= 12; x++) b.pset(x, 13, C[0]);
  // a frayed cord at the waist, knotted, with hanging ends
  for (let x = 1; x <= 14; x++) if (inside(x, 18)) b.pset(x, 18, x % 3 === 0 ? R.bone[0] : R.bone[1]);
  b.pset(6, 19, R.bone[1]); b.pset(6, 20, R.bone[0]); b.pset(7, 19, R.bone[0]); b.pset(7, 21, R.bone[0]);
  // a patched tear and a few stitches
  for (const [x, y] of [[11, 22], [12, 22], [11, 23], [12, 23]]) b.pset(x, y, R.slate[1]);
  for (const [x, y] of [[10, 21], [13, 24]]) b.pset(x, y, R.bone[0]);
  // the hem: tattered, worn lighter at the tips
  for (let x = 0; x < 16; x++) for (let y = 31; y >= 0; y--) if (inside(x, y)) { b.pset(x, y, C[0]); if (y > 25) b.pset(x, y - 1, C[1]); break; }
  if (front) {
    // only shadow inside the hood, and the cloak parted at the front
    for (const [x0, x1, y] of [[7, 8, 4], [6, 9, 5], [6, 9, 6], [6, 9, 7], [6, 9, 8], [7, 8, 9]]) for (let x = x0; x <= x1; x++) b.pset(x, y, R.night[0]);
    for (const x of [6, 9]) for (let y = 5; y <= 8; y++) b.pset(x, y, C[0]);
    for (let y = 19; y <= 27; y++) if (inside(8, y)) b.pset(8, y, C[0]);
  }
  // outline
  const out = new P.Buf(16, 32);
  out.px.set(b.px);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    if (b.get(x, y) >>> 24) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => b.get(x + a, y + c) >>> 24)) out.pset(x, y, R.outline[0]);
  }
  return out;
}
const blit = (b, s, x, y) => {
  for (let yy = 0; yy < s.h; yy++) for (let xx = 0; xx < s.w; xx++) {
    const p = s.get(xx, yy);
    if (p >>> 24) b.pset(x + xx, y + yy, p);
  }
};
// the actors: in the game they're sprites, drawn over the screen rather than into it
const CLOAK = { x: HOUSE.x - 14, y: 4 * 16 - 18 };
const PLAYER = { x: 8 * 16 + 4, y: 6 * 16 - 18 };
obj(4 * 16 + 14, (b) => blit(b, cloaked(), CLOAK.x, CLOAK.y), true);

// the player, by the lantern
obj(6 * 16 + 14, (b) => blit(b, toBuf(player.front[0]), PLAYER.x, PLAYER.y), true);

// soft shadows under standing things (the player's first: it goes with him)
const shadows = [
  [8 * 16 + 12, 6 * 16 + 13, 6], [HOUSE.x - 6, 4 * 16 + 13, 6], [LAN.x + 1, LAN.y + 1, 5],
];

// opt.actors: false leaves the player and the cloaked figure out, for the game's background
function render(night, { actors = true } = {}) {
  const b = new P.Buf(W, H);
  paintGround(b);
  for (const [x, y, r] of actors ? shadows : shadows.slice(1))
    for (let xx = -r; xx <= r; xx++) for (const yy of [-1, 0]) {
      const p = P.unpack(b.get(x + xx, y + yy));
      if ((xx + yy) % 2 === 0 || Math.abs(xx) < r - 1) b.pset(x + xx, y + yy, P.mix(p, P.unpack(R.night[0]), 0.45));
    }
  objects.sort((a, c) => a.y - c.y).filter((o) => !o.actor).forEach((o) => o.fn(b));

  // fog over the marsh: a blended layer (gba alpha blend), thicker low and over water
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = P.fbm(x * 0.018 + 3, y * 0.09, 3, 21);
    let a = (f - 0.52) * 1.5 + (ground(x, y) === "~" ? 0.18 : 0) + (y / H) * 0.1;
    a = Math.max(0, Math.min(0.375, a));
    a = Math.round(a * 8) / 8; // gba blend steps
    if (a <= 0) continue;
    const p = P.unpack(b.get(x, y));
    b.pset(x, y, P.mix(p, P.unpack(night ? R.night[3] : R.fog[1]), a));
  }

  if (actors) objects.filter((o) => o.actor).forEach((o) => o.fn(b));

  if (night) {
    // night: darken towards navy, then warm pools of light (gba: darker palettes plus windows)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = P.unpack(b.get(x, y));
      let lit = 0;
      for (const g of glowSpots) {
        const d = Math.hypot(x - g.x, (y - g.y) * 1.15) / g.r;
        lit = Math.max(lit, (1 - d) * g.k);
      }
      lit = Math.max(0, lit);
      const step = P.band(Math.min(1, lit * 1.4), 4, x, y, 0.3) / 3;
      const dark = P.mix(p, P.unpack(R.night[1]), 0.62);
      const lum = (p[0] + p[1] + p[2]) / 765;
      const out = P.mix(dark, P.mix(p, P.unpack(R.lantern[2]), 0.1 * step), step);
      b.pset(x, y, lum > 0.62 && lit === 0 ? P.mix(p, P.unpack(R.night[2]), 0.5) : out);
    }
  }
  return b;
}

const day = render(false), night = render(true);
module.exports = { day, night, render, cloaked, CLOAK, PLAYER };

if (require.main === module) {
  const big = (g) => ({ buf: g, scale: 8 });
  P.save(P.sheet([{ ...big(cloaked(false)), label: "BACK" }, { ...big(cloaked(true)), label: "FRONT" }, { buf: P.crop(day, 0, 40, 120, 60), label: "DAY", scale: 4 }, { buf: P.crop(night, 0, 40, 120, 60), label: "NIGHT", scale: 4 }], { cols: 4, gap: 10 }), out("cloak.png"));
  P.save(P.sheet([{ buf: day, label: "DAY 1X", scale: 1 }, { buf: night, label: "NIGHT 1X", scale: 1 }, { buf: day, label: "DAY", scale: 3 }, { buf: night, label: "NIGHT", scale: 3 }], { cols: 2, gap: 10 }), out("hollowmere.png"));
  const colours = new Set([...day.px]).size;
  console.log("day colours", colours, "night colours", new Set([...night.px]).size);
}
