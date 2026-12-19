// phase one's sprites: pip, the candy, their pickups and effects, and the floor they're on.
// sizes: characters and pickups 24 px, the heavies and the swirl 48, gems and pellets 12.
import { join } from "node:path";
import { type Buf, C, P, R, type Ramp, WHITE, blank, blobs, box, eyes, finish, lathe, mouth, shadeAt, shifted } from "./lib";

export type Sprite = { name: string; frames: Buf[] };
const sprite = (name: string, ramp: Ramp, frames: Buf[]): Sprite => ({ name, frames: frames.map((f, i) => finish(`${name}_${i}`, f, ramp)) });

// --- pip ----------------------------------------------------------------------------------

function pipFrame(step: number, crying = false) {
  const b = blank(24);
  const squash = step;
  const cx = 11.5, rx = 8.2 + squash * 0.4, top = 6 + squash, bottom = 19, ry = 3;
  const inside = (x: number, y: number) => {
    const u = (x - cx) / rx;
    if (Math.abs(u) > 1) return false;
    const edge = Math.sqrt(1 - u * u);
    return y >= top - ry * edge && y <= bottom + 1.6 * edge - 0.6;
  };
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      const u = (x + 0.5 - cx) / rx, edge = Math.sqrt(1 - u * u);
      const onTop = y + 0.5 < top + ry * edge;
      const v = onTop ? 0.92 - 0.25 * Math.max(0, u) : 0.5 + 0.38 * (-0.55 * u + 0.6 * edge) - 0.18 * P.clamp((y - bottom + 3) / 4);
      b.pset(x, y, shadeAt(R.marsh, v, x, y));
    }
  for (let t = 0.6; t < 3 * Math.PI; t += 0.05) {
    const d = t / (3 * Math.PI);
    const x = Math.round(cx + Math.cos(t) * d * (rx - 1.8) - 0.5), y = Math.round(top + Math.sin(t) * d * (ry - 0.6) - 0.5);
    if (inside(x + 0.5, y + 0.5)) b.pset(x, y, C(R.pink, d > 0.6 ? 2 : 3));
  }
  const ey = 11 + squash;
  if (crying) {
    // sad brows, a frown, and tears running down, a pixel further on each frame
    eyes(b, 7, 14, ey, { sad: true });
    mouth(b, 11, ey + 4, "frown");
    for (const ex of [7, 15])
      for (let y = ey + 3; y < ey + 8; y++) if ((y + step) % 2 === 0 || y === ey + 3) b.pset(ex, y, C(R.blue, 4));
  } else {
    eyes(b, 7, 14, ey);
    box(b, 5, ey + 3, 2, 1, C(R.pink, 3)), box(b, 17, ey + 3, 2, 1, C(R.pink, 3));
    mouth(b, 11, ey + 3, "smile");
  }
  const foot = C(R.marsh, 1);
  box(b, 6 - squash, 20, 3, 2, foot), box(b, 15 + squash, 20 - squash, 3, 2, foot);
  return b;
}
export const pip = (): Sprite => sprite("hero", R.marsh, [pipFrame(0), pipFrame(1)]);
/** pip in the nightmare */
export const pipCrying = (): Sprite => sprite("hero_cry", R.marsh, [pipFrame(0, true), pipFrame(1, true)]);

// --- gummy bears, in four flavours --------------------------------------------------------

/** a gummy bear's body in a ramp: belly, head, ears, muzzle, arms and feet; `step` swaps the limbs */
export function bearBody(b: Buf, r: Ramp, step: number, o: Record<string, unknown> = {}) {
  const lift = step;
  blobs(b, [
    P.ell(11.5, 14.6, 5.8, 6.2),
    P.ell(11.5, 7, 5, 4.4),
    P.ell(7.2, 3.6, 1.9, 1.9),
    P.ell(15.8, 3.6, 1.9, 1.9),
    P.ell(11.5, 8.6, 2.2, 1.6),
    P.ell(5.8, 12.4 - lift, 1.9, 2.5, 0.5),
    P.ell(17.2, 11.4 + lift, 1.9, 2.5, -0.5),
    P.ell(7.8, 19.6 - lift, 2.6, 2),
    P.ell(15.2, 18.6 + lift, 2.6, 2),
  ], r, { ambient: 0.3, gloss: 0.25, shine: 24, ...o });
}

function bearFrame(r: Ramp, step: number) {
  const b = blank(24);
  bearBody(b, r, step);
  // light passing through: a glowing band just inside the shadow-side edge
  const glow: number[] = [];
  for (let y = 6; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      if (!(b.get(x, y) >>> 24)) continue;
      const edge = !(b.get(x + 1, y) >>> 24) || !(b.get(x, y + 1) >>> 24);
      const near = !(b.get(x + 2, y) >>> 24) || !(b.get(x, y + 2) >>> 24);
      if (!edge && near) glow.push(y * 24 + x);
    }
  for (const i of glow) b.px[i] = C(r, 3);
  const ink = C(R.ink, 0);
  box(b, 9, 6, 1, 2, ink), box(b, 14, 6, 1, 2, ink);
  b.pset(11, 9, ink), b.pset(12, 9, ink);
  return b;
}
export const gummyFlavours: Record<string, Ramp> = { cherry: R.cherry, lime: R.lime, lemon: R.lemon, grape: R.grape };
export const gummies = (): Sprite[] => Object.entries(gummyFlavours).map(([n, r]) => sprite(`gummy_${n}`, r, [bearFrame(r, 0), bearFrame(r, 1)]));

// --- jelly: a fluted mould that wobbles -------------------------------------------------------

function jellyFrame(wobble: number) {
  const b = blank(24);
  const top = 5 + wobble, bottom = 20, grow = wobble * 0.8;
  lathe(b, {
    cx: 11.5, top, bottom, ramp: R.mint, flutes: 3, fluteDepth: 0.26, lift: 0.6,
    half: (t) => (t < 0.18 ? (4.5 + grow) * Math.sqrt(t / 0.18) : 4.5 + grow + (4.8 + grow * 0.5) * ((t - 0.18) / 0.82) ** 0.8),
  });
  // a shine on the top, a glow low on the shadow side
  box(b, 8, top + 2, 2, 1, C(R.mint, 5)), b.pset(7, top + 3, C(R.mint, 5));
  for (let y = bottom - 4; y < bottom - 1; y++) b.pset(16 + (y > bottom - 3 ? 1 : 0), y, C(R.mint, 4));
  eyes(b, 8, 13, 11 + wobble, { angry: true });
  mouth(b, 10, 16 + wobble, "flat");
  return b;
}
export const jelly = (): Sprite => sprite("jelly", R.mint, [jellyFrame(0), jellyFrame(1)]);

// --- bonbon: foil-wrapped, its twisted ends flaring like wings ------------------------------

function bonbonFrame(flap: number) {
  const b = blank(24);
  // the wrapper's ends: fans of foil, folds as darker lines
  for (const side of [-1, 1]) {
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const dx = (x + 0.5 - 11.5) * side, dy = y + 0.5 - 12;
        if (dx < 5 || dx > 10.5) continue;
        const spread = 1.2 + (dx - 5) * (0.75 + flap * 0.12);
        if (Math.abs(dy) > spread) continue;
        const fold = Math.abs(Math.sin((dy / spread) * 2.6)) > 0.8;
        const v = 0.7 - (side > 0 ? 0.25 : 0) - dy * 0.03 - (fold ? 0.3 : 0);
        b.pset(x, y, shadeAt(R.grape, v, x, y));
      }
  }
  blobs(b, [P.ell(11.5, 12, 6.2, 5.6)], R.grape, { gloss: 0.6, shine: 20, ambient: 0.25 });
  // a gold band twisted at each end
  for (const x of [5, 6, 17, 18]) for (let y = 10; y < 14; y++) b.pset(x, y, shadeAt(R.gold, 0.75 - (y - 10) * 0.12, x, y));
  eyes(b, 8, 13, 10, { angry: true });
  mouth(b, 10, 14, "flat");
  return b;
}
export const bonbon = (): Sprite => sprite("bonbon", R.grape, [bonbonFrame(0), bonbonFrame(1)]);

// --- candy corn ------------------------------------------------------------------------

function cornFrame(step: number) {
  const b = blank(24);
  const cx = 11.5, top = 2 + step, bottom = 21;
  for (let y = top; y <= bottom; y++) {
    const t = (y - top) / (bottom - top), half = 1.5 + t * 6.5;
    for (let x = 0; x < 24; x++) {
      const dx = (x + 0.5 - cx) / half;
      if (Math.abs(dx) > 1) continue;
      if (y === top && Math.abs(dx) > 0.5) continue;
      if (y === bottom && Math.abs(dx) > 0.8) continue;
      const nz = Math.sqrt(1 - dx * dx), v = P.clamp(0.55 + 0.45 * (-0.7 * dx + 0.5 * nz) - (y === bottom ? 0.2 : 0));
      const r = t < 0.28 ? R.cream : t < 0.62 ? R.orange : R.yellow;
      b.pset(x, y, shadeAt(r, v, x, y));
    }
  }
  eyes(b, 8, 14, 14, { angry: true });
  mouth(b, 10, 18, step ? "o" : "flat");
  return b;
}
export const corn = (): Sprite => sprite("corn", R.orange, [cornFrame(0), cornFrame(1)]);

/** corn's spat kernel */
export function shot(): Sprite {
  const b = blank(12);
  for (let y = 2; y <= 9; y++) {
    const t = (y - 2) / 7, half = 0.8 + t * 2.6;
    for (let x = 0; x < 12; x++) {
      const dx = (x + 0.5 - 5.5) / half;
      if (Math.abs(dx) > 1) continue;
      const r = t < 0.3 ? R.cream : t < 0.65 ? R.orange : R.yellow;
      b.pset(x, y, shadeAt(r, 0.75 - dx * 0.35, x, y));
    }
  }
  return sprite("shot", R.orange, [b]);
}

// --- gumball jar: a glass globe of gummies; it splits into them ------------------------------

function jarFrame(step: number) {
  const b = blank(24);
  const cx = 11.5, cy = 13 + step * 0.5, r = 8.5;
  // the gummies inside, seen through the glass
  const inside = [[8, 15, R.cherry], [12, 17, R.lime], [15, 14, R.lemon], [10, 11, R.grape], [14, 10, R.cherry], [7, 12, R.lemon], [16, 18, R.grape]] as const;
  for (const [x, y, col] of inside) blobs(b, [P.ell(x + 0.5, y + 0.5 + step, 2, 1.7)], col, { ambient: 0.4 });
  // glass: tinted at the rim, clear in the middle
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      if (d > 1) continue;
      if (d > 0.82 || !(b.get(x, y) >>> 24)) {
        const v = 0.5 + (d > 0.82 ? -0.25 : 0.2) - (x - cx) * 0.03;
        if (d > 0.82 || (x + y) % 2 === 0 || !(b.get(x, y) >>> 24)) b.pset(x, y, shadeAt(R.glass, v, x, y));
      }
    }
  // highlights on the glass
  for (const [x, y] of [[6, 9], [6, 10], [7, 8], [8, 7], [7, 11]]) b.pset(x, y, WHITE);
  // a cherry-red lid
  box(b, 7, 3 + step, 10, 2, C(R.cherry, 3)), box(b, 7, 5 + step, 10, 1, C(R.cherry, 1));
  box(b, 8, 3 + step, 3, 1, C(R.cherry, 5));
  eyes(b, 9, 14, 12 + step, { angry: true, small: true });
  return b;
}
export const gumball = (): Sprite => sprite("gumball", R.glass, [jarFrame(0), jarFrame(1)]);

// --- fizz: a cola-bottle gummy, fizzing over -------------------------------------------------

function fizzFrame(step: number) {
  const b = blank(24);
  // a cola bottle sweet: long neck, a shoulder, a pinched waist, a round base
  const half = (t: number) => {
    if (t < 0.3) return 1.9 + t * 1.2;
    if (t < 0.42) return 2.3 + ((t - 0.3) / 0.12) * 2.2;
    const waist = 4.4 - 0.5 * Math.exp(-(((t - 0.7) / 0.1) ** 2));
    return t > 0.93 ? waist - (t - 0.93) * 18 : waist;
  };
  lathe(b, { cx: 11.5, top: 4, bottom: 22, ramp: R.cola, lift: 0.62, half });
  // the clear sugar top of the sweet
  for (let y = 4; y < 8; y++) for (let x = 9; x < 15; x++) if (b.get(x, y) >>> 24) b.pset(x, y, shadeAt(R.orange, 0.85 - (x - 9) * 0.1, x, y));
  eyes(b, 9, 13, 13, { angry: true, small: true });
  mouth(b, 11, 17, "o");
  return b;
}
/** fizz rising off the top, drawn after the outline so each bubble stays a single bright pixel */
export function fizz(): Sprite {
  const s = sprite("fizz", R.cola, [fizzFrame(0), fizzFrame(1)]);
  const bubbles = [[[11, 2], [13, 1], [10, 0]], [[10, 1], [13, 2], [12, 0]]];
  s.frames.forEach((f, i) => {
    for (const [x, y] of bubbles[i]) f.pset(x, y, C(R.cream, 4));
  });
  return s;
}

// --- macaron: two shells and a filling; it squats, then springs ------------------------------

function macaronFrame(squat: number) {
  const b = blank(24);
  const cx = 11.5, w = 9 + squat, mid = 13 + squat;
  const shell = (cy: number, ry: number, up: boolean) => {
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const u = (x + 0.5 - cx) / w, v = (y + 0.5 - cy) / ry;
        if (u * u + v * v > 1 || (up ? v > 0.2 : v < -0.2)) continue;
        const nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        b.pset(x, y, shadeAt(R.pink, 0.5 + 0.4 * (-0.6 * u - 0.6 * v + 0.5 * nz) + (up ? 0.1 : -0.1), x, y));
      }
  };
  shell(mid - 1, 5.5 - squat * 0.6, true);
  shell(mid + 4, 3.5 - squat * 0.4, false);
  // the ruffled foot of each shell, and the filling between
  for (let x = Math.ceil(cx - w) + 1; x < cx + w - 1; x++) {
    b.pset(x, mid, x % 2 ? C(R.pink, 1) : C(R.pink, 2));
    b.pset(x, mid + 1, shadeAt(R.cream, 0.7 - (x - cx) * 0.04, x, mid + 1));
    b.pset(x, mid + 2, shadeAt(R.cream, 0.55 - (x - cx) * 0.04, x, mid + 2));
    b.pset(x, mid + 3, x % 2 ? C(R.pink, 2) : C(R.pink, 1));
  }
  eyes(b, 8, 14, mid - 4, { angry: true, small: true });
  return b;
}
export const macaron = (): Sprite => sprite("macaron", R.pink, [macaronFrame(0), macaronFrame(1)]);

// --- floss: a cotton candy cloud on its stick -----------------------------------------------

function flossFrame(drift: number) {
  const b = blank(24);
  // the paper stick
  for (let y = 15; y < 22; y++) b.pset(11, y, C(R.cream, 3)), b.pset(12, y, C(R.cream, 2));
  const d = drift;
  blobs(b, [P.ell(7, 10 + d, 4.4, 3.8), P.ell(12, 7 - d, 5, 4.4), P.ell(16.5, 10, 4.2, 4), P.ell(11.5, 12.5, 6, 3.6)], R.gum, { ambient: 0.4, k: 1.4 });
  // blue swirls through the pink
  for (const [x, y] of [[13, 5], [14, 6], [15, 6], [6, 9], [7, 8], [17, 11], [18, 10]]) b.pset(x, y + (y < 8 ? -d : 0), C(R.blue, 4));
  eyes(b, 9, 14, 9, { small: true });
  mouth(b, 11, 12, "o");
  return b;
}
export const floss = (): Sprite => sprite("floss", R.gum, [flossFrame(0), flossFrame(1)]);

/** floss's sticky patch on the floor */
export function sticky(): Sprite {
  const b = blank(24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const a = Math.atan2(y - 12, x - 11.5), r = 7.5 + 1.6 * Math.sin(a * 5 + 1) + Math.cos(a * 3) * 0.8;
      const d = Math.hypot((x + 0.5 - 11.5) / 1.15, y + 0.5 - 12);
      if (d > r) continue;
      b.pset(x, y, shadeAt(R.gum, 0.55 - d / r * 0.25 + (x < 10 && y < 11 ? 0.15 : 0), x, y));
    }
  for (const [x, y] of [[8, 9], [9, 8], [14, 14]]) b.pset(x, y, C(R.gum, 5));
  return sprite("sticky", R.gum, [b]);
}

// --- jawbreaker: shells of colour that crack away one per hit --------------------------------

function jawbreakerFrame(stage: number) {
  const b = blank(24);
  const layers = [R.blue, R.lemon, R.cherry, R.pink];
  const cx = 11.5, cy = 12.5;
  const r = [9, 9, 9, 7][stage];
  blobs(b, [P.ell(cx, cy, r, r)], layers[stage === 3 ? 3 : 0], { gloss: 0.4, shine: 24, ambient: 0.22 });
  if (stage >= 1 && stage < 3) {
    // cracks, and at stage two a chunk gone, showing the layer under it
    const cracks = [[[9, 4], [10, 6], [9, 8], [11, 10]], [[15, 14], [17, 15], [18, 18]]];
    for (const c of cracks.slice(0, stage)) for (let i = 1; i < c.length; i++) b.line(c[i - 1][0], c[i - 1][1], c[i][0], c[i][1], C(R.ink, 1));
    if (stage === 2) {
      for (let y = 0; y < 24; y++)
        for (let x = 0; x < 24; x++) {
          const inChunk = Math.hypot(x + 0.5 - 15, y + 0.5 - 7) < 4.2 && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r - 0.5;
          if (inChunk) b.pset(x, y, shadeAt(R.lemon, 0.55 - (x - 13) * 0.05 - (y - 5) * 0.04, x, y));
        }
    }
  }
  if (stage === 3) eyes(b, 8, 13, 10, { angry: true }), mouth(b, 10, 15, "grin");
  else eyes(b, 8, 14, 11, { angry: true }), mouth(b, 10, 16, "flat");
  // a gleam
  b.pset(7, 6 + (stage === 3 ? 2 : 0), WHITE), b.pset(6, 7 + (stage === 3 ? 2 : 0), WHITE);
  return b;
}
export const jawbreaker = (): Sprite => sprite("jawbreaker", R.blue, [0, 1, 2, 3].map(jawbreakerFrame));

// --- licorice: a twisted red rope; its head, and the coils that follow it ----------------------

function twist(b: Buf, cx: number, cy: number, rx: number, ry: number, phase: number) {
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v > 1) continue;
      const nz = Math.sqrt(1 - u * u - v * v);
      // the twist: strands wound round, each a rounded ridge lit on its upper side
      const s = (u * 1.4 + v * 2.2 + phase * 0.5) * 1.6;
      const ridge = Math.sin(s * Math.PI);
      const base = 0.36 + 0.38 * (-0.55 * u - 0.6 * v + 0.55 * nz);
      b.pset(x, y, shadeAt(R.cherry, base + 0.22 * ridge - (Math.abs(ridge) > 0.9 && ridge < 0 ? 0.1 : 0), x, y));
    }
}
function licoriceHeadFrame(step: number) {
  const b = blank(24);
  twist(b, 11.5, 12.5, 8.4 - step * 0.4, 8 + step * 0.4, step);
  eyes(b, 8, 14, 9, { angry: true });
  mouth(b, 10, 14, "grin");
  return b;
}
export const licoriceHead = (): Sprite => sprite("licorice", R.cherry, [licoriceHeadFrame(0), licoriceHeadFrame(1)]);
export function licoriceBody(): Sprite {
  const b = blank(24);
  twist(b, 11.5, 12, 6.6, 6.6, 0.5);
  return sprite("licorice_body", R.cherry, [b]);
}

// --- blower: a chewed lump of bubblegum, and the bubbles it blows ---------------------------

function blowerFrame(step: number) {
  const b = blank(24);
  blobs(b, [P.ell(11, 14, 7, 6), P.ell(7.5, 11, 3.6, 3.4), P.ell(14.5, 10.5, 3.8, 3.6), P.ell(16, 16, 3.4, 3)], R.gum, { ambient: 0.3, gloss: 0.2 });
  // tooth marks from the chewing
  for (const [x, y] of [[6, 16], [7, 17], [12, 18], [13, 18]]) b.pset(x, y, C(R.gum, 1));
  eyes(b, 8, 13, 10, { angry: true, small: true });
  // a bubble growing at the mouth
  const br = step ? 3.2 : 2;
  blobs(b, [P.ell(17.5 + step * 0.5, 12.5, br, br)], R.gum.slice(3), { ambient: 0.7, gloss: 0.6 });
  return b;
}
export const blower = (): Sprite => sprite("blower", R.gum, [blowerFrame(0), blowerFrame(1)]);
export function bubble(): Sprite {
  const b = blank(24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const d = Math.hypot(x + 0.5 - 11.5, y + 0.5 - 11.5) / 7.5;
      if (d > 1) continue;
      // thin film: coloured at the rim, faint inside
      b.pset(x, y, d > 0.78 ? shadeAt(R.gum, 0.62 - (x - 11) * 0.04, x, y) : C(R.gum, 5));
    }
  box(b, 7, 7, 2, 1, WHITE), b.pset(7, 8, WHITE);
  return sprite("bubble", R.gum, [b]);
}

// --- sprinkle: a rod of sugar that runs ---------------------------------------------------

function sprinkleFrame(step: number) {
  const b = blank(24);
  const ink = C(R.ink, 0);
  // legs
  const legs = step ? [[7, 16], [9, 17], [14, 17], [16, 16]] : [[8, 17], [8, 16], [15, 16], [15, 17]];
  for (const [x, y] of legs) b.pset(x, y, ink);
  for (let y = 9; y < 16; y++)
    for (let x = 3; x < 21; x++) {
      const u = (x + 0.5 - 12) / 8.5, v = (y + 0.5 - 12.5) / 3.4;
      if (u ** 4 + v * v > 1) continue;
      b.pset(x, y, v < -0.45 && Math.abs(u) < 0.75 ? C(R.pink, 4) : shadeAt(R.pink, 0.55 - v * 0.3, x, y));
    }
  b.pset(17, 11, WHITE), b.pset(17, 12, ink), b.pset(19, 11, WHITE), b.pset(19, 12, ink);
  return b;
}
export const sprinkle = (): Sprite => sprite("sprinkle", R.pink, [sprinkleFrame(0), sprinkleFrame(1)]);

/** the stampede's warning arrow, pointing right */
export function arrow(): Sprite {
  const b = blank(24);
  for (let y = 4; y < 20; y++)
    for (let x = 2; x < 22; x++) {
      const head = x >= 12 && Math.abs(y + 0.5 - 12) <= (21.5 - x) * 0.85;
      const shaft = x < 13 && Math.abs(y + 0.5 - 12) <= 3;
      if (!head && !shaft) continue;
      const stripe = Math.floor((x + y) / 3) % 2;
      b.pset(x, y, stripe ? C(R.cherry, 3) : C(R.cream, 4));
    }
  return sprite("arrow", R.cherry, [b]);
}

// --- cake: a slice of strawberry shortcake ---------------------------------------------------

function cakeFrame(step: number) {
  const b = blank(48);
  const top = 14 + step, bottom = 42, x0 = 6, x1 = 41;
  // the slice from the side: sponge and cream layers, a strawberry cut in the cream
  for (let y = top; y <= bottom; y++)
    for (let x = x0; x <= x1; x++) {
      const t = (y - top) / (bottom - top);
      const lean = (x - x0) / (x1 - x0);
      const layer = t < 0.12 ? "cream" : t < 0.42 ? "sponge" : t < 0.54 ? "cream" : t < 0.92 ? "sponge" : "base";
      const v = 0.72 - lean * 0.3 - (y === bottom ? 0.3 : 0);
      if (layer === "cream") b.pset(x, y, shadeAt(R.cream, v + 0.15, x, y));
      else if (layer === "sponge") b.pset(x, y, shadeAt(R.sponge, v + (((x * 7 + y * 3) % 11) === 0 ? -0.2 : 0), x, y));
      else b.pset(x, y, shadeAt(R.cream, v - 0.2, x, y));
    }
  // strawberry halves in the middle cream
  for (const sx of [12, 24, 35]) blobs(b, [P.ell(sx, top + 14.5, 3.4, 2.4)], R.cherry, { ambient: 0.4 });
  // cream dollops and a whole strawberry on top
  blobs(b, [P.ell(12, top - 1, 4, 3), P.ell(23, top - 1.5, 4.4, 3.2), P.ell(34, top - 1, 4, 3)], R.cream, { ambient: 0.55 });
  blobs(b, [P.ell(23, top - 6, 4.6, 5.2), P.ell(23, top - 3, 3.6, 3)], R.cherry, { gloss: 0.4, ambient: 0.3 });
  for (const [x, y] of [[21, -7], [24, -5], [22, -3], [25, -8]]) b.pset(x, top + y, C(R.cream, 4));
  box(b, 21, top - 12, 5, 2, C(R.lime, 3)), b.pset(23, top - 13, C(R.lime, 2));
  eyes(b, 17, 28, top + 22, { angry: true });
  mouth(b, 22, top + 27, step ? "open" : "frown");
  return b;
}
export const cake = (): Sprite => sprite("cake", R.sponge, [cakeFrame(0), cakeFrame(1)]);

// --- the gumdrop king: a great sugared gumdrop in a gold crown --------------------------------

function kingFrame(step: number) {
  const b = blank(48);
  const squash = step;
  lathe(b, {
    cx: 23.5, top: 12 + squash, bottom: 44, ramp: R.grape, lift: 0.58,
    half: (t) => 17.5 * Math.sqrt(Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5)) * (1 + squash * 0.04) - (t > 0.94 ? (t - 0.94) * 50 : 0),
  });
  // sugar crystals: fixed sparkles a step lighter
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(P.hash(i, 3, 7) * 48), y = Math.floor(P.hash(i, 5, 11) * 48);
    const c = b.get(x, y);
    if (!(c >>> 24)) continue;
    const k = R.grape.indexOf(c);
    if (k >= 0) b.pset(x, y, C(R.grape, k + 2));
  }
  // the crown
  const cy = 6 + squash;
  for (let y = cy; y < cy + 9; y++)
    for (let x = 15; x < 33; x++) {
      const spikes = y >= cy + 4 || [16, 20, 24, 28, 31].some((sx) => Math.abs(x - sx) <= (y - cy) * 0.5);
      if (!spikes) continue;
      b.pset(x, y, shadeAt(R.gold, 0.8 - (x - 15) * 0.025 - (y - cy) * 0.03, x, y));
    }
  for (const [x, c] of [[19, R.cherry], [24, R.blue], [29, R.lime]] as const) box(b, x, cy + 5, 2, 2, C(c, 3));
  eyes(b, 18, 27, 24 + squash, { angry: true });
  box(b, 19, 31 + squash, 10, 2, C(R.ink, 0));
  for (const x of [20, 23, 26]) box(b, x, 31 + squash, 2, 1, WHITE);
  return b;
}
export const king = (): Sprite => sprite("king", R.grape, [kingFrame(0), kingFrame(1)]);

// --- pickups -------------------------------------------------------------------------------

function heartPickup() {
  // a candy heart that heals
  const b = blank(24);
  blobs(b, [P.ell(8.5, 9.5, 4.6, 4.4), P.ell(15, 9.5, 4.6, 4.4), P.cap(8.8, 12, 11.7, 19.5, 4.6, 1), P.cap(14.6, 12, 11.7, 19.5, 4.6, 1)], R.pink, { gloss: 0.5, ambient: 0.32 });
  box(b, 7, 7, 2, 1, WHITE), b.pset(6, 8, WHITE);
  return finish("pickup_heart", b, R.pink);
}
function magnetPickup() {
  // a horseshoe magnet of red candy with sugar-white tips
  const b = blank(24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const dx = x + 0.5 - 11.5, dy = y + 0.5 - 10;
      // a half ring on top, two straight legs below it
      const d = Math.hypot(dx, dy);
      const arc = dy < 0 ? d >= 3.2 && d <= 8 : Math.abs(dx) >= 3.2 && Math.abs(dx) <= 8 && dy < 10;
      if (!arc) continue;
      const tip = dy >= 6;
      const v = 0.75 - (dx + 8) * 0.03 - (dy < 0 ? 0 : dy * 0.01);
      b.pset(x, y, tip ? shadeAt(R.cream, v + 0.1, x, y) : shadeAt(R.cherry, v, x, y));
    }
  return finish("pickup_magnet", b, R.cherry);
}
function sodaPickup() {
  const b = blank(24);
  lathe(b, { cx: 11.5, top: 6, bottom: 21, ramp: R.glass, lift: 0.5, half: (t) => (t < 0.3 ? 2.2 : t < 0.45 ? 2.2 + ((t - 0.3) / 0.15) * 3.6 : 5.8) });
  for (let y = 11; y < 21; y++) for (let x = 7; x < 17; x++) if (b.get(x, y) >>> 24 && y > 12) b.pset(x, y, shadeAt(R.pink, 0.7 - (x - 7) * 0.05, x, y));
  box(b, 9, 3, 6, 3, C(R.cherry, 3)), box(b, 10, 3, 2, 1, C(R.cherry, 5));
  box(b, 7, 14, 10, 3, C(R.cream, 4)), box(b, 9, 15, 6, 1, C(R.cherry, 3));
  return finish("pickup_soda", b, R.glass);
}
function fireballPickup() {
  // a cinnamon heart, hot
  const b = blank(24);
  blobs(b, [P.ell(8.5, 10, 4.4, 4.2), P.ell(14.5, 10, 4.4, 4.2), P.cap(9, 12, 11.5, 19, 4.4, 1), P.cap(14, 12, 11.5, 19, 4.4, 1)], R.cherry, { gloss: 0.5, ambient: 0.3 });
  for (const [x, y] of [[11, 2], [12, 3], [9, 4], [15, 3], [14, 1]]) b.pset(x, y, C(R.orange, 4));
  return finish("pickup_fireball", b, R.cherry);
}
function freezePickup() {
  // an ice pop on its stick
  const b = blank(24);
  for (let y = 16; y < 22; y++) box(b, 11, y, 2, 1, C(R.cream, y > 19 ? 2 : 3));
  for (let y = 3; y < 17; y++)
    for (let x = 6; x < 18; x++) {
      if (y < 5 && (x < 8 || x > 15)) continue;
      if (y < 4 && (x < 9 || x > 14)) continue;
      b.pset(x, y, shadeAt(R.blue, 0.78 - (x - 6) * 0.04 - (y - 3) * 0.015, x, y));
    }
  for (let y = 5; y < 15; y++) b.pset(8, y, C(R.blue, 5));
  for (const [x, y] of [[13, 7], [11, 11], [15, 12]]) b.pset(x, y, C(R.glass, 4));
  return finish("pickup_freeze", b, R.blue);
}
function fireworkPickup() {
  const b = blank(24);
  for (let y = 15; y < 22; y++) b.pset(11, y, C(R.cream, 2));
  lathe(b, { cx: 11.5, top: 3, bottom: 16, ramp: R.cherry, half: (t) => (t < 0.3 ? 4 * (t / 0.3) : 4) });
  for (let y = 9; y < 16; y += 3) for (let x = 7; x < 16; x++) if (b.get(x, y) >>> 24) b.pset(x, y, C(R.cream, 4));
  b.pset(13, 21, C(R.orange, 4)), b.pset(10, 20, C(R.lemon, 4));
  return finish("pickup_firework", b, R.cherry);
}
function starPickup() {
  const b = blank(24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const dx = x + 0.5 - 11.5, dy = y + 0.5 - 12.5, d = Math.hypot(dx, dy);
      // angle from straight up, folded into one point's wedge
      const seg = (2 * Math.PI) / 5;
      let a = Math.atan2(dx, -dy);
      a = (((a % seg) + seg) % seg) - seg / 2;
      // the edge of a star: a straight line from a point (r 9.5) to the notch (r 4)
      const r = 1 / (Math.cos(a) / 9.5 + (Math.abs(Math.sin(a)) * (1 / 4 - Math.cos(seg / 2) / 9.5)) / Math.sin(seg / 2));
      if (d > r) continue;
      b.pset(x, y, shadeAt(R.gold, 0.85 - (dx + dy) * 0.035 - d * 0.02, x, y));
    }
  eyes(b, 9, 13, 11, { small: true });
  return finish("pickup_star", b, R.gold);
}
export const pickups = (): Sprite[] => [
  { name: "pickup_heart", frames: [heartPickup()] },
  { name: "pickup_magnet", frames: [magnetPickup()] },
  { name: "pickup_soda", frames: [sodaPickup()] },
  { name: "pickup_fireball", frames: [fireballPickup()] },
  { name: "pickup_freeze", frames: [freezePickup()] },
  { name: "pickup_firework", frames: [fireworkPickup()] },
  { name: "pickup_star", frames: [starPickup()] },
];

/** the lollipop pickup, pixelated from evan-amos's cc0 photo (tools/refs) */
export function lollipop(): Sprite {
  let ref = P.load(join(import.meta.dir, "../refs/lollipop.png"));
  ref = P.removeBg(ref, { tol: 40, erode: 1 });
  // keep the candy disc, not the stick: the disc is the top 72% of the photo
  ref = P.trim(P.crop(ref, 0, 0, ref.w, Math.round(ref.h * 0.72)), 0);
  const q = P.quantize(ref, 10).buf;
  const disc = P.smoothEdge(P.cleanup(P.resize(q, 16, { mode: true }), { tol: 20 }));
  const b = blank(24);
  for (let y = 15; y < 22; y++) box(b, 11, y, 2, 1, C(R.cream, 4));
  b.sprite(disc, 4, 1);
  return sprite("lollipop", R.cherry, [b]);
}

/** xp gems: rock candy crystals in three sizes of worth */
export function gems(): Sprite {
  const tiers = [R.blue, R.lime, R.pink];
  const frames = tiers.map((r, i) => {
    const b = blank(12);
    const h = 3.8 + i * 0.7, w = 2.4 + i * 0.6;
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 12; x++) {
        const dx = x + 0.5 - 5.5, dy = y + 0.5 - 6;
        if (Math.abs(dx) / w + Math.abs(dy) / h > 1) continue;
        // facets: the four faces of a diamond, lit from the top left
        const face = (dx < 0 ? 0 : 1) + (dy < 0 ? 0 : 2);
        b.pset(x, y, C(r, [4, 3, 2, 1][face] + (Math.abs(dx) < 0.6 && dy < 0 ? 1 : 0)));
      }
    return b;
  });
  return sprite("gem", R.blue, frames);
}

// --- effects ---------------------------------------------------------------------------

/** pip's swirl: a ribbon of strawberry and cream sweeping round */
export function slash(): Sprite {
  const frames = [0, 1, 2].map((f) => {
    const b = blank(48);
    const sweep = [0.6, 1.4, 1.9][f], fade = [0, 0, 0.5][f];
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 48; x++) {
        const dx = x + 0.5 - 24, dy = y + 0.5 - 24, d = Math.hypot(dx, dy);
        let a = Math.atan2(dy, dx) + Math.PI / 2;
        if (a < 0) a += 2 * Math.PI;
        const along = a / Math.PI; // 0..2 round from the top
        if (along > sweep || along < sweep - 1.1) continue;
        const head = 1 - (sweep - along) / 1.1;
        const r0 = 14 + head * 3, width = 2.5 + head * 6.5;
        if (Math.abs(d - r0) > width / 2) continue;
        if (fade && P.bt(x, y) < fade * (1 - head)) continue;
        const inner = (d - r0) / width + 0.5;
        b.pset(x, y, inner > 0.55 ? C(R.cream, 4) : shadeAt(R.pink, 0.4 + head * 0.5, x, y));
      }
    return b;
  });
  return { name: "slash", frames: frames.map((f, i) => finish(`slash_${i}`, f, R.pink)) };
}

/** an enemy popping: a burst of sugar that scatters and fades */
export function pop(): Sprite {
  const frames = [0, 1, 2, 3].map((f) => {
    const b = blank(24);
    const t = (f + 1) / 4;
    if (f === 0) blobs(b, [P.ell(11.5, 11.5, 5, 5)], R.cream, { ambient: 0.8 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3, d = 3 + t * 8;
      const x = Math.round(11.5 + Math.cos(a) * d), y = Math.round(11.5 + Math.sin(a) * d);
      const r = [R.pink, R.blue, R.lemon, R.lime, R.grape][i % 5];
      const size = f < 3 ? 2 : 1;
      box(b, x - 1, y - 1, size, size, C(r, 4));
    }
    return b;
  });
  return { name: "pop", frames: frames.map((f) => P.crop(P.selout(f, C(R.ink, 1), C(R.ink, 1)), 1, 1, 24, 24)) };
}

/** a hit flash: the sprite gone white, its outline ring kept */
export function flash(b: Buf): Buf {
  const out = blank(b.w, b.h);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const c = b.get(x, y);
      if (!(c >>> 24)) continue;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !(b.get(x + dx, y + dy) >>> 24));
      out.pset(x, y, edge ? c : WHITE);
    }
  return out;
}

/**
 * the picnic floor: a pink gingham tablecloth with sprinkles scattered on it. it wraps at
 * `size`, so its stripes split the width evenly (12 and 13 px, too close to tell apart).
 */
export function floor(size: number, random: () => number): Buf {
  const b = blank(size);
  const stripes = Math.round(size / 12.8);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const across = Math.floor((x * stripes) / size) % 2, down = Math.floor((y * stripes) / size) % 2;
      b.pset(x, y, C(R.floor, 4 - (across + down) * 1.2));
    }
  const tones = [R.pink, R.blue, R.lemon, R.lime, R.grape, R.cream];
  for (let i = 0; i < (size * size) / 500; i++) {
    const x = Math.floor(random() * (size - 1)), y = Math.floor(random() * (size - 1));
    const c = C(tones[Math.floor(random() * tones.length)], 3);
    if (random() < 0.5) box(b, x, y, 2, 1, c);
    else box(b, x, y, 1, 2, c);
  }
  return b;
}

export function phaseOne(): Sprite[] {
  return [pip(), pipCrying(), ...gummies(), jelly(), bonbon(), corn(), gumball(), fizz(), macaron(), floss(), jawbreaker(), licoriceHead(), licoriceBody(), blower(), bubble(), sprinkle(), sticky(), arrow(), cake(), king(), ...pickups(), lollipop(), shot(), gems(), slash(), pop()];
}
