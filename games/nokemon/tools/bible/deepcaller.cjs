// deepcaller (#64), the sleeper: a face the size of a whale, half out of the sea at greywash, its eyes
// shut. weed, barnacles and old mooring ropes hang off it, and from its brow a stalk arches over with a
// lure like one of the magic lanterns. it talks in its sleep, and people dream along with it. painted
// for the boss battle as the whole top of the screen: 240 wide, the sea's edge at SHORE.
const { P, RAMPS: R, snap } = require("./palette.cjs");

// the screen is 240 wide; the layers are painted to 256, so the sea can sway without showing an edge
const SCREEN = 240;
const W = 256;
const SEA = 96; // where the water meets the face
const SHORE = 122;
const CX = 106;
const CY = 60;
const RX = 84;
const RY = 54;
const O = R.outline[0];
// the abyss ramp, with a paler step above it for wet highlights
const skin = [...R.abyss, snap(P.col([236, 134, 108]))];
const clamp = (v) => Math.max(0, Math.min(1, v));
const norm = ([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const LIGHT = norm([-0.5, -0.7, 0.55]);
const bell = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);

const EYE = { dx: 45, y: 55, rx: 21, ry: 13 };
const MOUTH = { y: 91, rx: 62 };

/** the head's outline: broad across the cheeks, its crown lumpy like worn rock */
const inHead = (x, y) => {
  const a = Math.atan2(y - CY, x - CX);
  const lump = 1 + (P.noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, 641) - 0.5) * 0.09;
  return (Math.abs(x - CX) / (RX * lump)) ** 2.3 + (Math.abs(y - CY) / (RY * lump)) ** 2.1;
};

function height(x, y) {
  const q = inHead(x, y);
  if (q >= 1) return -1;
  const s = Math.abs(x - CX);
  let h = Math.sqrt(1 - q) * 46;
  // a heavy brow, over deep sockets, with the shut lids bulging out of them
  h += 10 * bell(s, y, 40, 36, 28, 7);
  h -= 13 * bell(s, y, EYE.dx, EYE.y - 3, 27, 15);
  const lid = 1 - ((s - EYE.dx) / EYE.rx) ** 2 - ((y - EYE.y) / EYE.ry) ** 2;
  if (lid > 0) h += Math.sqrt(lid) * 13;
  // a blunt whale's muzzle, a shallow groove down it from between the eyes
  h += 15 * bell(s, y, 0, 74, 27, 17);
  h -= 3 * bell(s, 0, 0, 0, 2.6, 1) * clamp((y - 30) / 20) * clamp((72 - y) / 12);
  // the cheeks, and the lips either side of the mouth's long line
  h += 5 * bell(s, y, 62, 74, 16, 12);
  const lip = MOUTH.y - 11 * (s / MOUTH.rx) ** 2;
  if (s < MOUTH.rx + 6) h += 4 * Math.exp(-(((y - lip + 4) / 3) ** 2)) + 4 * Math.exp(-(((y - lip - 5) / 3) ** 2));
  // old folds across the crown, following its curve
  h += Math.sin((y + (s * s) / 260) * 0.8) * 0.9 * clamp((34 - y) / 10) * clamp(1.2 - s / 60);
  // hide: slow swells, like something worn by water
  h += (P.fbm(x * 0.05, y * 0.07, 2, 643) - 0.5) * 4;
  return h;
}

/** the mouth's line at x, and how far it's parted */
const mouthAt = (x, talk) => {
  const u = (x - CX) / MOUTH.rx;
  if (Math.abs(u) > 1) return null;
  return { y: MOUTH.y - 11 * u * u, gap: (0.7 + talk * 5) * Math.sqrt(1 - u * u) };
};

function face(b, { open, talk, lit }) {
  const lamp = lampAt(0);
  for (let y = 0; y < SEA + 3; y++)
    for (let x = 0; x < W; x++) {
      const h = height(x, y);
      if (h < 0) continue;
      const edge = [[1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => height(x + dx, y + dy) < 0);
      const n = norm([-(height(x + 1, y) - height(x - 1, y)) / 2, -(height(x, y + 1) - height(x, y - 1)) / 2, 1.25]);
      const day = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
      // the lamp, close by on the right, catches the faces turned to it
      const to = norm([lamp.x - x, lamp.y - y, 26]);
      const far = Math.hypot(lamp.x - x, lamp.y - y);
      const warm = Math.max(0, n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) * clamp(1.15 - far / 95) * lit;
      const sink = clamp((y - 74) / 40) * 0.22;
      const round = clamp((1 - inHead(x, y)) * 3.2);
      const v = clamp(day * 0.84 * (0.55 + round * 0.45) - 0.03 - sink + warm * 0.42);
      let c = skin[Math.min(5, P.band(v, 6, x, y, 0.22))];
      // only the very edge, nearest the lamp, goes gold
      const rim = inHead(x, y);
      if (warm > 0.5 && rim > 0.86 + P.bt(x, y) * 0.05) c = R.lantern[rim > 0.95 ? 3 : 2];
      if (edge) c = O;
      b.pset(x, y, c);
    }
  eyes(b, open);
  // the nostrils: two shut slits, high on the muzzle
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const x = CX + s * (7 + i), y = 70 + Math.round((i * i) / 16);
      b.pset(x, y, O);
      if (i < 8) b.pset(x, y + 1, R.abyss[1]);
    }
  // the mouth, murmuring
  for (let x = CX - MOUTH.rx; x <= CX + MOUTH.rx; x++) {
    const m = mouthAt(x, talk);
    if (!m) continue;
    const top = Math.round(m.y - m.gap), low = Math.round(m.y + m.gap * 0.5);
      for (let y = top; y <= low; y++) {
        // baleen, hanging from the upper lip into the dark
        const plate = m.gap > 2 && y > top && y < low - 1 && (x - CX) % 3 !== 0;
        b.pset(x, y, plate ? R.bone[y < top + 2 ? 1 : 0] : O);
      }
  }
}

/** the frill: a fan of spines either side of the head, a torn membrane between them */
function frill(b, spread = 1) {
  for (const s of [-1, 1]) {
    const hub = { x: CX + s * (RX - 16), y: 58 };
    const spines = [-1.15, -0.72, -0.3, 0.12, 0.5].map((a, i) => ({ a: a * spread, len: [38, 46, 47, 42, 34][i] }));
    for (let y = 0; y < SEA; y++)
      for (let x = 0; x < W; x++) {
        const dx = (x - hub.x) * s, dy = y - hub.y;
        if (dx < 0) continue;
        const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
        const i = spines.findIndex((sp, k) => k < spines.length - 1 && a >= sp.a && a < spines[k + 1].a);
        if (i < 0) continue;
        const t = (a - spines[i].a) / (spines[i + 1].a - spines[i].a);
        // the web sags between the spines
        const reach = (spines[i].len * (1 - t) + spines[i + 1].len * t) * (1 - 0.3 * Math.sin(t * Math.PI));
        if (d > reach) continue;
        const fold = Math.abs(t - 0.5) * 2;
        b.pset(x, y, d > reach - 1.2 ? O : R.abyss[P.band(clamp(0.1 + fold * 0.35 + (d / reach) * 0.25 - (s > 0 ? 0 : -0.08)), 3, x, y, 0.25)]);
      }
    for (const { a, len } of spines)
      for (let d = 0; d <= len + 3; d += 0.5) {
        const x = Math.round(hub.x + s * Math.cos(a) * d), y = Math.round(hub.y + Math.sin(a) * d);
        if (y >= SEA) continue;
        b.pset(x, y + 1, O);
        b.pset(x, y, d > len - 4 ? R.abyss[4] : R.abyss[3]);
      }
  }
}

function eyes(b, open) {
  for (const s of [-1, 1]) {
    const ex = CX + s * EYE.dx;
    for (let x = ex - EYE.rx + 1; x < ex + EYE.rx; x++) {
      const u = (x - ex) / EYE.rx;
      const arch = 1 - u * u;
      const low = EYE.y + 8 * arch;
      const top = low - open * 18 * arch;
      if (open > 0)
        for (let y = Math.round(top); y <= low; y++) {
          // a wet pale eye, the lamp's gold in it, a wide flat pupil like a sheep's
          const d = Math.hypot((x - ex) / 11, (y - EYE.y + 0.5) / 10);
          const pupil = Math.hypot((x - ex) / 8, (y - EYE.y + 0.5) / 2.6) < 1;
          let c = d < 1 ? (d > 0.82 ? R.lantern[0] : R.lantern[y < EYE.y ? 2 : 3]) : R.bone[y < top + 3 ? 1 : 3];
          if (pupil) c = O;
          if (y < top + 1.5) c = R.abyss[0];
          b.pset(x, y, c);
        }
      // the lash line: the lids meeting, heavy, sagging to the middle
      const line = Math.round(low);
      b.pset(x, line, O);
      if (Math.abs(u) < 0.85) b.pset(x, line + 1, R.abyss[0]);
      if (open > 0) b.pset(x, Math.round(top), O);
      // lashes of weed
      if (!open && Math.abs(u) < 0.9 && (x - ex + 40) % 5 === 0)
        for (let i = 1; i <= 4 - Math.abs(u) * 2; i++) b.pset(Math.round(x + u * i * 0.8), line + 1 + i, i > 2 ? R.marsh[1] : O);
    }
  }
}

/** where the lamp hangs, swung by t (-1 to 1) */
function lampAt(t) {
  return { x: 212 + t * 5, y: 50 - Math.abs(t) };
}

function lure(b, { lit, swing = 0 }) {
  const lamp = lampAt(swing);
  // the stalk: out of the brow, up and over
  const from = { x: CX + 10, y: 15 };
  const via = { x: 170, y: -26 };
  const to = { x: lamp.x, y: lamp.y - 14 };
  for (let i = 0; i <= 260; i++) {
    const t = i / 260;
    const x = (1 - t) ** 2 * from.x + 2 * t * (1 - t) * via.x + t * t * to.x;
    const y = (1 - t) ** 2 * from.y + 2 * t * (1 - t) * via.y + t * t * to.y;
    const r = 3.6 * (1 - t) + 1;
    for (let dy = -Math.ceil(r); dy <= r + 1; dy++)
      for (let dx = -Math.ceil(r); dx <= r + 1; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > r + 0.7) continue;
        const px = Math.round(x + dx), py = Math.round(y + dy);
        const c = d > r - 0.3 ? O : skin[dx + dy < -r * 0.5 ? 4 : dx + dy < r * 0.5 ? 3 : 1];
        if (c !== O || !skin.includes(b.get(px, py))) b.pset(px, py, c);
      }
  }
  // its light
  if (lit > 0) {
    const reach = 18 + lit * 16;
    for (let y = -reach; y <= reach; y++)
      for (let x = -reach; x <= reach; x++) {
        const d = Math.hypot(x, y) / reach;
        const px = Math.round(lamp.x + x), py = Math.round(lamp.y + y);
        if (d > 1 || py < 0 || px >= W || height(px, py) > 0 || skin.includes(b.get(px, py)) || py > SEA) continue;
        const v = (1 - d) * (0.6 + lit * 0.5);
        if (v > 0.62 + P.bt(px, py) * 0.2) b.pset(px, py, R.lantern[2]);
        else if (v > 0.32 + P.bt(px, py) * 0.25) b.pset(px, py, R.lantern[1]);
        else if (v > 0.05 + P.bt(px, py) * 0.3) b.pset(px, py, R.lantern[0]);
      }
  }
  // the lantern: a ring, a cap, a glass body in a bone cage, a foot
  const x0 = Math.round(lamp.x), y0 = Math.round(lamp.y);
  const body = (half, y, c) => {
    for (let x = -half; x <= half; x++) b.pset(x0 + x, y0 + y, Math.abs(x) === half ? O : c(x));
  };
  for (const [half, y] of [[1, -15], [2, -14], [2, -13], [4, -12], [6, -11], [8, -10]]) body(half, y, (x) => R.abyss[x < 0 ? 3 : 1]);
  for (let x = -9; x <= 9; x++) b.pset(x0 + x, y0 - 9, O);
  for (let y = -8; y <= 8; y++) {
    const half = 8;
    body(half, y, (x) => {
      if (x === -4 || x === 4) return R.abyss[2];
      const d = Math.hypot(x / 7, (y - 1) / 9);
      if (lit <= 0) return x < -4 ? R.night[2] : R.night[1];
      return d < 0.35 * (0.7 + lit * 0.5) ? R.bone[4] : d < 0.8 ? R.lantern[4] : R.lantern[3];
    });
  }
  for (let x = -9; x <= 9; x++) b.pset(x0 + x, y0 + 9, O);
  body(8, 10, (x) => R.abyss[x < 0 ? 3 : 1]);
  body(6, 11, () => R.abyss[1]);
  for (let x = -5; x <= 5; x++) b.pset(x0 + x, y0 + 12, O);
  // a few fine feelers trailing from it
  for (const [dx, len] of [[-3, 7], [0, 11], [3, 6]])
    for (let i = 0; i < len; i++) b.pset(x0 + dx + Math.round(Math.sin(i * 0.6 + dx) * 0.8), y0 + 13 + i, R.abyss[i > len - 3 ? 2 : 1]);
}

/** what the sea has hung on it: barnacles in clusters, weed off its brow, old mooring ropes */
function growth(b) {
  const on = (x, y) => height(x, y) > 0;
  // ropes, sagging across the crown and down a cheek, a frayed end
  const rope = (x0, y0, x1, y1, sag) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) * 1.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
      if (!on(x, y)) continue;
      const twist = Math.floor(i / 3) % 2;
      b.pset(x, y, R.bone[twist ? 2 : 1]);
      b.pset(x, y + 1, R.bone[twist ? 1 : 0]);
      b.pset(x, y + 2, R.abyss[0]);
    }
  };
  rope(30, 34, 100, 7, 10);
  rope(24, 62, 56, 97, 8);
  // weed, hanging from the crown and the rope
  for (const [x, y, len] of [[38, 36, 14], [43, 36, 22], [49, 35, 13], [146, 12, 12], [152, 15, 20], [158, 18, 13], [176, 62, 20], [181, 60, 13], [33, 74, 15], [39, 81, 13]])
    for (let i = 0; i < len; i++) {
      const px = x + Math.round(Math.sin(i * 0.45 + x) * 1.2);
      if (!on(px, y + i)) continue;
      b.pset(px, y + i, R.marsh[i < 2 ? 1 : i % 5 === 0 ? 3 : 2]);
      if (i < len - 4) b.pset(px + 1, y + i, R.marsh[1]);
    }
  // barnacles
  for (const [cx, cy, count, spread] of [[78, 20, 7, 9], [166, 82, 8, 9], [46, 90, 5, 6], [128, 26, 4, 6]])
    for (let i = 0, set = []; i < count * 3 && set.length < count; i++) {
      const x = Math.round(cx + (P.hash(i, cx, 645) - 0.5) * spread * 2), y = Math.round(cy + (P.hash(i, cy, 646) - 0.5) * spread * 1.3);
      if (!on(x - 3, y) || !on(x + 3, y)) continue;
      if (set.some((o) => Math.abs(o.x - x) < 6 && Math.abs(o.y - y) < 5)) continue;
      set.push({ x, y });
      const big = P.hash(i, cx, 647) > 0.45;
      const rows = big ? [".##.", "####", "####"] : ["##", "##"];
      rows.forEach((row, dy) => [...row].forEach((ch, dx) => ch === "#" && b.pset(x + dx, y + dy, R.bone[dx < row.length / 2 ? 3 : 1])));
      b.pset(x + (big ? 1 : 0), y + (big ? 1 : 0), O);
      if (big) b.pset(x + 2, y + 1, O);
      for (let dx = 0; dx < rows[0].length; dx++) b.pset(x + dx, y + rows.length, R.abyss[0]);
    }
}

/** night over greywash: a dark sky, the point across the bay, fog along the horizon */
function sky(b) {
  for (let y = 0; y < SEA; y++)
    for (let x = 0; x < W; x++) {
      const v = y / 84 + (P.fbm(x * 0.02, y * 0.07, 2, 651) - 0.5) * 0.35;
      b.pset(x, y, [R.night[0], R.night[1], R.night[2], R.night[3]][P.band(clamp(v), 4, x, y, 0.25)]);
    }
  for (let x = 0; x < W; x++) {
    const h = Math.round(5 + P.noise(x * 0.07, 0, 652) * 5 + Math.max(0, 26 - x) * 0.2);
    for (let y = 80 - h; y < 82; y++) b.pset(x, y, R.night[1]);
    for (let y = 70; y < 84; y++) if (P.bt(x, y) < 0.55 - Math.abs(y - 78) / 10) b.pset(x, y, R.night[4]);
  }
}

// what the sea shows of it, in colours of their own a shade off the ramps': the game holds them to the
// plain water's until it has risen
const shade = (c) => {
  const [r, g, bl] = P.unpack(c);
  return snap(P.col([r, g, bl > 127 ? bl - 9 : bl + 9]));
};
const REFLECTION = R.abyss.slice(0, 3).map(shade);
const GLINT = [R.lantern[1], R.lantern[3]].map(shade);
const FOAM = shade(R.surf[1]);
/** each of those colours with the water's colour it starts as */
const SURFACING = [
  ...REFLECTION.map((c, i) => [c, R.water[i ? 1 : 0]]),
  [GLINT[0], R.water[1]],
  [GLINT[1], R.water[2]],
  [FOAM, R.water[1]],
];

/** the sea: dark, holding a broken red reflection of the face and the lamp's gold path */
function sea(b, { lit, above = P.crop(b, 0, 0, W, SEA), empty = false }) {
  const lamp = lampAt(0);
  for (let y = 80; y < SHORE + 6; y++)
    for (let x = 0; x < W; x++) {
      if (!empty && y < SEA + 1 && (height(x, y) > 0 || R.abyss.includes(b.get(x, y)))) continue;
      const near = (y - 80) / (SHORE - 80);
      const wave = Math.sin(x * (0.16 - near * 0.06) + y * 1.7 + P.fbm(x * 0.03, y * 0.12, 2, 653) * 9);
      let c = R.water[wave > 0.75 ? 2 : wave > -0.2 ? 1 : 0];
      const my = SEA - Math.round((y - SEA) * 1.7);
      const mx = x + Math.round(wave * (1 + near * 2));
      if (!empty && y > SEA && my > 0 && height(mx, my) > 0 && wave < 0.55) {
        const at = skin.indexOf(above.get(mx, my));
        c = REFLECTION[Math.max(0, Math.min(2, at - 1))];
      }
      if (!empty && lit > 0 && Math.abs(x - lamp.x + wave * 3) < 5 + near * 4 && wave > 0.1) c = GLINT[wave > 0.7 ? 1 : 0];
      b.pset(x, y, c);
    }
  if (empty) return;
  // foam where the water breaks on it
  for (let x = 0; x < W; x++) {
    if (height(x, SEA - 2) < 0 && height(x - 4, SEA - 2) < 0 && height(x + 4, SEA - 2) < 0) continue;
    const y = SEA + Math.round(Math.sin(x * 0.3) + P.noise(x * 0.2, 1, 654) * 2);
    b.pset(x, y, FOAM);
    if (P.hash(x, 2, 655) < 0.7) b.pset(x, y + 1, FOAM);
    if (P.noise(x * 0.25, 5, 656) > 0.55) b.pset(x, y + 3, FOAM);
  }
}

/** the beach the party stands on */
function beach(b, h) {
  for (let y = SHORE - 4; y < h; y++)
    for (let x = 0; x < W; x++) {
      const edge = SHORE + Math.round(Math.sin(x * 0.045) * 2 + P.noise(x * 0.06, 0, 657) * 3) - 2;
      if (y < edge) continue;
      if (y < edge + 2) b.pset(x, y, R.surf[y === edge ? 2 : 0]);
      else {
        const v = 0.62 - (y - edge) / 90 + (P.fbm(x * 0.05, y * 0.12, 2, 658) - 0.5) * 0.4;
        b.pset(x, y, y < edge + 6 ? R.stone[0] : [R.night[1], R.stone[1], R.stone[2]][P.band(clamp(v), 3, x, y, 0.2)]);
      }
    }
}

/** the whole scene. open: 0 asleep to 1 awake; talk: how far its mouth is parted; lit: 0 out, 1, up to 2 */
function scene({ open = 0, talk = 0.2, lit = 1, h = 160 } = {}) {
  const b = new P.Buf(W, h);
  sky(b);
  frill(b);
  face(b, { open, talk, lit: Math.min(1.5, lit) });
  growth(b);
  sea(b, { lit });
  lure(b, { lit });
  beach(b, h);
  return P.crop(b, 0, 0, SCREEN, h);
}

/** the head and its lamp on their own, on a clear ground */
function head({ open = 0, talk = 0.2, lit = 1 } = {}) {
  const b = new P.Buf(256, 256);
  frill(b);
  face(b, { open, talk, lit: Math.min(1.5, lit) });
  growth(b);
  lure(b, { lit });
  return b;
}

/** what's behind it (the night and the far sea) and in front (the near sea and the beach), 256x256 */
function surroundings() {
  const back = new P.Buf(256, 256);
  sky(back);
  sea(back, { lit: 0, empty: true });
  const whole = new P.Buf(W, 160);
  sea(whole, { lit: 1, above: head() });
  beach(whole, 160);
  const front = new P.Buf(256, 256);
  for (let y = SEA - 2; y < 160; y++)
    for (let x = 0; x < W; x++) {
      const c = whole.get(x, y);
      if (y > SEA || c === FOAM) front.pset(x, y, c);
    }
  return { back, front };
}

/**
 * its back, as the beach sees it from above: 128x128, the crown and frill rising out of the sea with
 * their back to the viewer, the stalk arching over towards the shore with the lamp at its end
 */
function fromBehind() {
  const b = new P.Buf(128, 128);
  const cx = 60, cy = 98, rx = 50, ry = 34, line = 112;
  for (const s of [-1, 1])
    for (const [a, len] of [[-1.0, 24], [-0.62, 27], [-0.25, 26]])
      for (let d = 0; d < len; d += 0.5) {
        const x = Math.round(cx + s * (rx - 12 + Math.cos(a) * d)), y = Math.round(cy - 6 + Math.sin(a) * d);
        for (let w = 0; w < (len - d) * 0.32; w++) if (y + w < line) b.pset(x, y + w, w ? R.abyss[1] : R.abyss[3]);
      }
  const dome = (x, y) => {
    const q = (Math.abs(x - cx) / rx) ** 2.2 + (Math.abs(y - cy) / ry) ** 2;
    return q >= 1 ? -1 : Math.sqrt(1 - q) * 30 + (P.fbm(x * 0.08, y * 0.1, 2, 661) - 0.5) * 5 - 5 * Math.exp(-(((x - cx) / 3) ** 2));
  };
  for (let y = 0; y < line; y++)
    for (let x = 0; x < 128; x++) {
      const h = dome(x, y);
      if (h < 0) continue;
      const n = norm([-(dome(x + 1, y) - dome(x - 1, y)) / 2, -(dome(x, y + 1) - dome(x, y - 1)) / 2, 1.2]);
      const v = clamp((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * 0.8 - 0.05 - clamp((y - 90) / 60));
      const edge = [[1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => dome(x + dx, y + dy) < 0);
      b.pset(x, y, edge ? O : R.abyss[Math.min(4, P.band(v, 5, x, y, 0.22))]);
    }
  const box = (x, y, w, h, c) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.pset(x + i, y + j, c);
  };
  // barnacles down its nape
  for (const [x, y] of [[40, 80], [46, 84], [38, 87], [78, 76], [84, 82], [72, 90]]) {
    box(x, y, 3, 2, R.bone[3]);
    b.pset(x + 1, y, O);
  }
  // the water breaking round it
  for (let x = cx - rx - 3; x <= cx + rx + 3; x++) {
    const y = line - 1 + Math.round(Math.sin(x * 0.35) + P.noise(x * 0.2, 1, 662) * 2);
    b.pset(x, y, R.surf[2]);
    if (P.hash(x, 1, 663) < 0.6) b.pset(x, y + 1, R.surf[1]);
  }
  // the stalk and the lamp
  const lamp = { x: 104, y: 26 };
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const x = (1 - t) ** 2 * (cx + 4) + 2 * t * (1 - t) * 80 + t * t * lamp.x;
    const y = (1 - t) ** 2 * 68 + 2 * t * (1 - t) * -26 + t * t * (lamp.y - 9);
    const r = 2 * (1 - t) + 0.6;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) if (Math.hypot(dx, dy) <= r) b.pset(Math.round(x + dx), Math.round(y + dy), dx + dy < 0 ? R.abyss[4] : R.abyss[2]);
  }
  for (let y = -20; y <= 20; y++)
    for (let x = -20; x <= 20; x++) {
      const d = Math.hypot(x, y) / 20;
      const px = lamp.x + x, py = lamp.y + y;
      if (px < 128 && d < 1 && !(b.get(px, py) >>> 24) && P.bt(px, py) < (1 - d) * 0.9) b.pset(px, py, R.lantern[d < 0.6 ? 2 : 1]);
    }
  box(lamp.x - 1, lamp.y - 10, 3, 2, O);
  box(lamp.x - 3, lamp.y - 8, 7, 1, O);
  box(lamp.x - 5, lamp.y - 7, 11, 2, O);
  box(lamp.x - 4, lamp.y - 5, 9, 11, O);
  box(lamp.x - 3, lamp.y - 5, 7, 10, R.lantern[3]);
  box(lamp.x - 1, lamp.y - 3, 3, 7, R.bone[4]);
  // the bars either side of the flame
  box(lamp.x - 2, lamp.y - 5, 1, 10, O);
  box(lamp.x + 2, lamp.y - 5, 1, 10, O);
  box(lamp.x - 5, lamp.y + 6, 11, 1, O);
  return b;
}

/**
 * the wave it throws over the beach, 64x64 and tiling across: size 0 (far off) to 2 (over your head).
 * red for the red tide
 */
function wave(size, red = false) {
  const b = new P.Buf(64, 64);
  const ramp = red ? R.abyss.slice(0, 4) : R.water.slice(0, 4);
  const tall = [18, 38, 62][size];
  const turn = (x, k) => Math.sin(((x * k) / 64) * Math.PI * 2);
  for (let x = 0; x < 64; x++) {
    const top = 64 - tall + Math.round(turn(x, 1) * 1.6 + turn(x + 9, 3));
    // its foot is spray, not an edge
    const foot = 63 - Math.round(2 + turn(x, 4) * 1.5 + P.hash(x, size, 671) * 3);
    for (let y = Math.max(0, top); y <= foot; y++) {
      const down = (y - top) / tall;
      const streak = Math.sin(y * 0.55 + turn(x, 2) * 2.2 + turn(x, 5) * 0.8);
      let c = ramp[P.band(clamp(0.75 - down * 0.75 + streak * 0.16), ramp.length, x, y, 0.25)];
      const curl = y - top;
      if (curl < 2) c = R.surf[2];
      else if (curl < 6 + turn(x, 4) * 2 && P.hash(x, curl, 672) < 0.75 - curl * 0.08) c = R.surf[curl < 4 ? 2 : 1];
      else if (streak > 0.93) c = R.surf[0];
      if (y > foot - 3 && P.hash(x, y, 673) < 0.6) c = R.surf[1];
      b.pset(x, y, c);
    }
  }
  return b;
}

// --- small enough for an ordinary battle, once it's calm: the same face, seen from further out ---------

const SMALL = 2.1; // how many of the painting's pixels to one of the sprite's
const lampAtSmall = (b, x0, y0) => {
  const box = (x, y, w, h, c) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.pset(x0 + x + i, y0 + y + j, c);
  };
  box(-1, -8, 3, 1, O);
  box(-3, -7, 7, 1, O);
  box(-4, -6, 9, 12, O);
  box(-3, -5, 7, 1, R.abyss[2]);
  box(-3, -4, 7, 9, R.lantern[3]);
  box(-1, -2, 3, 6, R.bone[4]);
  box(-2, -4, 1, 9, O);
  box(2, -4, 1, 9, O);
  box(-3, 5, 7, 1, R.abyss[1]);
};
const foamAlong = (b, x0, x1, y) => {
  for (let x = x0; x <= x1; x++) {
    const yy = y + Math.round(Math.sin(x * 0.5) * 0.8 + P.noise(x * 0.3, 1, 681));
    b.pset(x, yy, R.surf[2]);
    b.pset(x, yy + 1, P.hash(x, 1, 682) < 0.6 ? R.surf[1] : R.water[2]);
    if (P.hash(x, 2, 683) < 0.5) b.pset(x, yy + 2, R.water[2]);
  }
};
const stalk = (b, from, via, to, thick) => {
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const x = (1 - t) ** 2 * from[0] + 2 * t * (1 - t) * via[0] + t * t * to[0];
    const y = (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * via[1] + t * t * to[1];
    const r = thick * (1 - t) + 0.6;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dy) <= r) b.pset(Math.round(x + dx), Math.round(y + dy), dx + dy < 0 ? R.abyss[4] : R.abyss[2]);
  }
};

/** 96x96: asleep in the shallows, its lamp lit */
function front() {
  const b = new P.Buf(96, 96);
  const cx = 42, foot = 92;
  const at = (x, y) => height(CX + (x - cx) * SMALL, SEA + (y - foot) * SMALL);
  // the frill, a fan of spines each side
  for (const s of [-1, 1])
    for (const [a, len] of [[-0.95, 17], [-0.5, 20], [-0.08, 20], [0.32, 16]])
      for (let d = 0; d < len; d += 0.5) {
        const x = Math.round(cx + s * (33 + Math.cos(a) * d)), y = Math.round(72 + Math.sin(a) * d);
        for (let w = 0; w < (len - d) * 0.4; w++) if (y + w < foot) b.pset(x, y + w, w ? R.abyss[1] : R.abyss[3]);
      }
  for (let y = 0; y < foot; y++)
    for (let x = 0; x < 96; x++) {
      if (at(x, y) < 0) continue;
      const n = norm([-(at(x + 0.5, y) - at(x - 0.5, y)) / 2, -(at(x, y + 0.5) - at(x, y - 0.5)) / 2, 1.25]);
      const v = clamp((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * 0.86 - 0.02 - clamp((y - 80) / 30) * 0.3);
      const edge = [[1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) < 0);
      b.pset(x, y, edge ? O : R.abyss[Math.min(4, P.band(v * 0.92, 5, x, y, 0.12))]);
    }
  // the shut eyes: a heavy lash line under each lid
  for (const s of [-1, 1])
    for (let i = -9; i <= 9; i++) {
      const x = cx + s * 23 + i, y = 71 + Math.round(4 * (1 - (i / 9.5) ** 2));
      b.pset(x, y, O);
      if (Math.abs(i) < 8) b.pset(x, y + 1, R.abyss[0]);
    }
  // nostrils, and the long line of its mouth
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.pset(cx + s * (3 + i), 79 + (i > 2 ? 1 : 0), O);
  for (let i = -31; i <= 31; i++) {
    const y = 89 - Math.round(6 * (i / 32) ** 2);
    b.pset(cx + i, y, O);
    if (Math.abs(i) < 24 && i % 2) b.pset(cx + i, y + 1, R.bone[1]);
  }
  // barnacles, and a strand of weed
  for (const [x, y] of [[26, 51], [30, 54], [58, 54], [68, 79], [18, 80]]) {
    b.pset(x, y, R.bone[3]);
    b.pset(x + 1, y, R.bone[2]);
    b.pset(x, y + 1, R.bone[1]);
  }
  for (let i = 0; i < 9; i++) b.pset(62 + Math.round(Math.sin(i * 0.8)), 50 + i, R.marsh[i % 4 ? 2 : 3]);
  stalk(b, [46, 52], [62, 14], [84, 41], 2.2);
  lampAtSmall(b, 85, 50);
  foamAlong(b, 5, 79, foot);
  return b;
}

/** 64x64: its crown from behind, the lamp hanging out ahead of it */
function back() {
  const b = new P.Buf(64, 64);
  const cx = 30, cy = 58, rx = 29, ry = 34;
  const dome = (x, y) => {
    const q = (Math.abs(x - cx) / rx) ** 2.2 + (Math.abs(y - cy) / ry) ** 2;
    return q >= 1 ? -1 : Math.sqrt(1 - q) * 20 + (P.fbm(x * 0.13, y * 0.16, 2, 661) - 0.5) * 4 - 4 * Math.exp(-(((x - cx) / 2) ** 2));
  };
  for (const s of [-1, 1])
    for (const [a, len] of [[-0.9, 12], [-0.45, 13]])
      for (let d = 0; d < len; d += 0.5) {
        const x = Math.round(cx + s * (22 + Math.cos(a) * d)), y = Math.round(46 + Math.sin(a) * d);
        for (let w = 0; w < (len - d) * 0.4; w++) b.pset(x, y + w, w ? R.abyss[1] : R.abyss[3]);
      }
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      if (dome(x, y) < 0) continue;
      const n = norm([-(dome(x + 1, y) - dome(x - 1, y)) / 2, -(dome(x, y + 1) - dome(x, y - 1)) / 2, 1.2]);
      const v = clamp((n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) * 0.84 - 0.03);
      const edge = [[1, 0], [-1, 0], [0, -1]].some(([dx, dy]) => dome(x + dx, y + dy) < 0);
      b.pset(x, y, edge ? O : R.abyss[Math.min(4, P.band(v, 5, x, y, 0.15))]);
    }
  for (const [x, y] of [[17, 40], [20, 43], [15, 44], [41, 38], [45, 42], [38, 50]]) {
    b.pset(x, y, R.bone[3]);
    b.pset(x + 1, y, R.bone[2]);
    b.pset(x, y + 1, R.bone[1]);
  }
  stalk(b, [33, 27], [42, -6], [54, 13], 1.8);
  lampAtSmall(b, 55, 21);
  return b;
}

module.exports = { deepcaller: front(), deepcallerBack: back(), scene, wave, head, surroundings, fromBehind, SURFACING, height, SEA, SHORE };

if (require.main === module) {
  const { join } = require("node:path");
  const save = (b, name) => P.save(b.scaled(3), join(__dirname, `../../build/bible/deepcaller-${name}.png`));
  save(scene(), "asleep");
  save(scene({ talk: 0.6, lit: 2 }), "warning");
  save(scene({ open: 1, talk: 1, lit: 1 }), "awake");
}
