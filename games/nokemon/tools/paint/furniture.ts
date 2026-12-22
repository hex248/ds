// the furniture library: every piece drawn in the 3/4 view, its top face lit and its front face in
// shade, outlined in its material's darkest colour and navy where it meets the floor, a shadow cast down
// and to the right. a piece's rectangle is its footprint in whole cells: what's taller draws upward
// from it (over the back wall when it stands against it) and goes over the actors. pieces on the wall
// (windows, pictures, boards) are drawn flat in the wall's rows.

import {
  brighten,
  type Canvas,
  type Colour,
  darker,
  fbm,
  hash,
  lighter,
  lump,
  noise,
  P,
  type Pen,
  pick,
  R,
} from "./kit.ts";
import { type RoomSpec, roomSpec, type View, WOODS, wallAt, windowPane } from "./rooms.ts";
import type { Thing } from "./things.ts";

const OL = R.outline[0];
type Ramp = Colour[];

/** materials, five steps each: outline, shadow, mid, light, highlight */
export const MATS: Record<string, Ramp> = {
  ...WOODS,
  steel: R.stone.slice(0, 5),
  pale: R.stone.slice(1, 6),
  iron: [OL, R.night[1], R.stone[1], R.stone[2], R.stone[3]],
  teal: R.water.slice(1, 6),
  cream: R.bone,
  brass: [R.reed[0], R.reed[1], R.reed[2], R.reed[3], R.reed[4]],
  wine: [OL, R.abyss[0], R.shoe[0], R.shoe[1], R.shoe[1]],
  green: [R.marsh[0], R.shirt[0], R.shirt[1], R.shirt[2], R.marsh[4]],
  blue: [OL, R.denim[0], R.denim[1], R.denim[2], R.water[4]],
  mustard: R.reed,
  plum: R.slate,
  moss: R.marsh.slice(0, 5),
  earth: R.earth.slice(0, 5),
};
const mat = (name: string | undefined, fallback: string): Ramp => {
  const m = MATS[name ?? fallback];
  if (!m) throw new Error(`unknown material "${name}": one of ${Object.keys(MATS).join(", ")}`);
  return m;
};

export const FURNITURE = [
  "bed",
  "table",
  "chair",
  "armchair",
  "sofa",
  "broken_chair",
  "shelf",
  "bookcase",
  "shop_shelf",
  "record_shelves",
  "specimens",
  "hearth",
  "range",
  "stove",
  "sink",
  "cupboard",
  "wardrobe",
  "dresser",
  "desk",
  "filing_cabinet",
  "lamp",
  "candle_stand",
  "plant",
  "rug",
  "mat",
  "papers",
  "cables",
  "hazard",
  "cobweb",
  "window",
  "picture",
  "clock",
  "tall_clock",
  "notice_board",
  "blackboard",
  "coat_hooks",
  "map",
  "pegboard",
  "cable_tray",
  "marks",
  "nets",
  "wreaths",
  "hymn_board",
  "switch",
  "stairs_up",
  "stairs_down",
  "grave_slab",
  "weed",
  "counter",
  "crate",
  "barrel",
  "workbench",
  "radio",
  "radio_desk",
  "microphone",
  "mixing_desk",
  "transmitter",
  "microscope",
  "bench",
  "pew",
  "altar",
  "lobster_pots",
  "piano",
  "transformer",
  "switchgear",
  "railing",
  "basin",
  "font",
  "hagstone",
  "fresnel",
  "partition",
] as const;
export type Furniture = (typeof FURNITURE)[number];

/** flat on the floor: walked over */
const UNDERFOOT: Furniture[] = [
  "rug",
  "mat",
  "papers",
  "cables",
  "hazard",
  "stairs_up",
  "stairs_down",
  "grave_slab",
  "weed",
];
/** on the wall: they leave the wall's cells as they are */
const ON_WALL: Furniture[] = [
  "cobweb",
  "window",
  "picture",
  "clock",
  "notice_board",
  "blackboard",
  "coat_hooks",
  "map",
  "pegboard",
  "cable_tray",
  "marks",
  "nets",
  "wreaths",
  "hymn_board",
];
/** what you can talk or reach across */
const COUNTERS: Furniture[] = ["table", "counter", "desk", "workbench", "radio_desk", "mixing_desk", "microscope"];

/** how a cell of a piece behaves underfoot (null leaves the room's), col and row from its top left */
export function furnitureCell(
  item: Furniture,
  props: Record<string, string>,
  col: number,
  row: number,
): "walk" | "solid" | "counter" | "water" | "slide" | null {
  if (item === "basin") {
    if (props.flooded === "true") return "water";
    return col === Number(props.lane) ? "slide" : "solid";
  }
  if (item === "partition") return rowsOf(props.doors).includes(row) ? "walk" : "solid";
  if (UNDERFOOT.includes(item)) return "walk";
  if (ON_WALL.includes(item)) return null;
  return COUNTERS.includes(item) ? "counter" : "solid";
}

const rowsOf = (s: string | undefined) =>
  (s ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
    .map(Number);

// --- drawing helpers ---------------------------------------------------------------------------------

function fill(p: Pen, x0: number, y0: number, x1: number, y1: number, c: Colour) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p.pset(x, y, c);
}
function hline(p: Pen, x0: number, x1: number, y: number, c: Colour) {
  for (let x = x0; x <= x1; x++) p.pset(x, y, c);
}
function vline(p: Pen, x: number, y0: number, y1: number, c: Colour) {
  for (let y = y0; y <= y1; y++) p.pset(x, y, c);
}

/**
 * a block in the 3/4 view, x0 to x1: its top face from y, `depth` rows, then its front face, `height`
 * rows. outlined in the material's darkest colour, navy along the bottom; the top's front edge catches
 * the light, the front's left edge is lit and its right in shade
 */
function block(p: Pen, x0: number, x1: number, y: number, depth: number, height: number, m: Ramp, top = 3, front = 2) {
  const yf = y + depth;
  const y1 = yf + height - 1;
  for (let yy = y; yy <= y1; yy++)
    for (let x = x0; x <= x1; x++) {
      let c: Colour;
      if (yy === y1) c = OL;
      else if (x === x0 || x === x1 || yy === y) c = m[0];
      else if (yy < yf) c = yy === yf - 1 ? m[Math.min(top + 1, 4)] : x === x0 + 1 ? m[Math.min(top + 1, 4)] : m[top];
      else if (yy === y1 - 1) c = m[Math.max(front - 1, 1)];
      else if (x === x0 + 1) c = m[Math.min(front + 1, 4)];
      else if (x === x1 - 1) c = m[Math.max(front - 1, 1)];
      else c = m[front];
      p.pset(x, yy, c);
    }
}

/** the shadow a piece casts on the floor, down and to the right of its front face */
function castShadow(p: Pen, x0: number, x1: number, yTop: number, yBottom: number) {
  for (let x = x0 + 1; x <= x1 + 2; x++) {
    p.shade(x, yBottom + 1, 0.45);
    if ((x + yBottom) % 2) p.shade(x, yBottom + 2, 0.3);
  }
  for (let y = yTop; y <= yBottom; y++) {
    p.shade(x1 + 1, y, 0.4);
    if ((x1 + y) % 2) p.shade(x1 + 2, y, 0.3);
  }
}

/** a soft round shadow on the floor */
function blob(p: Pen, cx: number, cy: number, rx: number, ry: number, k = 0.45) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (d < 0.6 || (d < 1 && (x + y) % 2 === 0)) p.shade(x, y, k);
    }
}

/** light thrown on whatever's drawn round a point, a step up its ramp, fading out in a dither */
function glow(canvas: Canvas, cx: number, cy: number, rx: number, ry: number) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (d > 1 || (d > 0.45 && (x + y) % 2) || (d > 0.8 && (x + y) % 4)) continue;
      const i = canvas.index(x, y);
      if (i < 0) continue;
      if (canvas.over[i]) canvas.over[i] = brighten(canvas.over[i]);
      else if (canvas.ground[i]) canvas.ground[i] = brighten(canvas.ground[i]);
    }
}

/** a grain of streaks across a wooden face */
function grain(p: Pen, x0: number, y0: number, x1: number, y1: number, c: Colour, seed: number) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) if (hash(x >> 2, y, seed) < 0.22 && hash(x, y, seed + 1) < 0.8) p.pset(x, y, c);
}

const SPINES: Ramp[] = [
  [R.abyss[0], R.shoe[0]],
  [R.shirt[0], R.shirt[1]],
  [R.denim[0], R.denim[1]],
  [R.wood[1], R.wood[3]],
  [R.reed[1], R.reed[3]],
  [R.slate[1], R.slate[3]],
  [R.bone[1], R.bone[3]],
  [R.earth[2], R.earth[4]],
];

/** a row of book spines standing on a shelf at y (the shelf's top), from x0 to x1, up to h tall */
function books(p: Pen, x0: number, x1: number, y: number, h: number, r: () => number) {
  let x = x0;
  while (x <= x1) {
    const roll = r();
    if (roll < 0.08 && x + 5 <= x1) {
      // a stack lying flat
      const n = 2 + Math.floor(r() * 2);
      for (let k = 0; k < n; k++) {
        const s = SPINES[Math.floor(r() * SPINES.length)];
        const w = 5 + Math.floor(r() * 2);
        hline(p, x, Math.min(x1, x + w - 1), y - 1 - k * 2, s[0]);
        hline(p, x, Math.min(x1, x + w - 1), y - 2 - k * 2, s[1]);
      }
      x += 7;
      continue;
    }
    if (roll < 0.14) {
      x += 1 + Math.floor(r() * 2);
      continue;
    }
    const s = SPINES[Math.floor(r() * SPINES.length)];
    const w = 1 + Math.floor(r() * 2.2);
    const bh = Math.max(3, h - Math.floor(r() * 3));
    for (let i = 0; i < w && x + i <= x1; i++)
      for (let k = 1; k <= bh; k++) {
        const band = k === bh - 1 || k === 2;
        p.pset(x + i, y - k, k === bh ? s[1] : band && w > 1 ? R.bone[2] : i === 0 ? s[1] : s[0]);
      }
    x += w;
  }
}

/** a glass jar standing at y, x0 to x0+w-1, h tall: a lid, what's in it, a glint down its left */
function jar(p: Pen, x0: number, y: number, w: number, h: number, contents: Ramp, lid: Colour, odd: boolean) {
  const x1 = x0 + w - 1;
  const top = y - h;
  for (let yy = top; yy < y; yy++)
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1;
      let c: Colour;
      if (yy === top) c = lid;
      else if (yy === top + 1) c = edge ? OL : R.fog[0];
      else if (edge) c = darker(contents[1], 0.3);
      else if (yy === top + 2) c = R.fog[1];
      else if (x === x0 + 1) c = R.fog[2];
      else c = yy > top + 2 + Math.floor((h - 3) / 3) ? contents[x === x1 - 1 ? 0 : 1] : contents[2];
      p.pset(x, yy, c);
    }
  // something pale curled up in it
  if (odd && w >= 4 && h >= 6) {
    p.pset(x0 + 2, y - 3, R.bone[3]);
    p.pset(x0 + 2, y - 4, R.bone[4]);
    if (w > 4) p.pset(x0 + 3, y - 3, R.bone[2]);
  }
}

/** a tin can at y: its lid, a label band */
function tin(p: Pen, x0: number, y: number, w: number, h: number, label: Ramp) {
  for (let yy = y - h; yy < y; yy++)
    for (let x = x0; x < x0 + w; x++) {
      const k = yy - (y - h);
      let c: Colour = k === 0 ? R.stone[4] : x === x0 ? R.stone[3] : x === x0 + w - 1 ? R.stone[1] : R.stone[2];
      if (k > 1 && k < h - 1) c = x === x0 ? label[1] : x === x0 + w - 1 ? darker(label[0], 0.3) : label[0];
      if (k === Math.floor(h / 2) && x > x0 && x < x0 + w - 1) c = R.bone[3];
      p.pset(x, yy, c);
    }
}

/** a sheet of paper lying flat, a few lines of writing on it */
function sheet(p: Pen, x0: number, y0: number, w: number, h: number, skew: number, c: Colour, ink = R.bone[1]) {
  for (let y = 0; y < h; y++) {
    const s = Math.round((y * skew) / h);
    for (let x = 0; x < w; x++) {
      const edge = y === h - 1;
      p.pset(x0 + x + s, y0 + y, edge ? R.bone[1] : y % 2 === 1 && x > 0 && x < w - 1 && y < h - 2 ? ink : c);
    }
    p.shade(x0 + w + s, y0 + y + 1, 0.35);
  }
}

/** a cup or mug */
function cup(p: Pen, x: number, y: number, c: Ramp = R.bone) {
  hline(p, x, x + 2, y - 3, c[4]);
  hline(p, x, x + 2, y - 2, c[3]);
  hline(p, x, x + 2, y - 1, c[2]);
  p.pset(x + 3, y - 2, c[2]);
  p.shade(x + 1, y, 0.4);
  p.shade(x + 3, y, 0.4);
}

/** a steady little flame */
function flame(p: Pen, x: number, y: number) {
  p.pset(x, y, R.lantern[2]);
  p.pset(x, y - 1, R.lantern[4]);
  p.pset(x, y - 2, R.lantern[3]);
}

// --- the pieces --------------------------------------------------------------------------------------

interface Ctx {
  canvas: Canvas;
  /** splits at the footprint's top: what's above it goes over the actors */
  p: Pen;
  /** all on the ground */
  g: Pen;
  X: number;
  Y: number;
  W: number;
  H: number;
  /** the bottom row of the footprint */
  B: number;
  r: () => number;
  seed: number;
  props: Record<string, string>;
}

type Draw = (c: Ctx) => void;

const bed: Draw = ({ p, X, Y, W, H, B, props }) => {
  const wood = mat(props.wood, "oak");
  const quilt = mat(props.tint, "green");
  const x0 = X + 1;
  const x1 = X + W - 2;
  castShadow(p, x0, x1, Y, B - 1);
  // the headboard, its posts capped
  block(p, x0, x1, Y - 7, 2, 10, wood);
  for (const x of [x0, x1 - 1]) {
    fill(p, x, Y - 9, x + 1, Y + 1, wood[1]);
    p.pset(x, Y - 9, wood[3]);
    p.pset(x + 1, Y - 9, wood[2]);
    p.pset(x, Y - 10, OL);
    p.pset(x + 1, Y - 10, OL);
  }
  for (let x = x0 + 3; x < x1 - 2; x += 3) vline(p, x, Y - 4, Y + 0, wood[1]);
  // the frame
  block(p, x0, x1, Y + 1, H - 6, 4, wood);
  // the mattress, a pillow, the quilt with the sheet turned back
  const mx0 = x0 + 1;
  const mx1 = x1 - 1;
  for (let y = Y + 1; y <= B - 4; y++)
    for (let x = mx0; x <= mx1; x++) {
      const v = y - Y;
      let c: Colour;
      if (v <= 7) {
        const corner = (v === 1 || v === 7) && (x === mx0 || x === mx1);
        c = corner ? R.bone[1] : v === 1 ? R.bone[2] : v <= 3 ? R.bone[4] : v === 7 ? R.bone[1] : R.bone[3];
        if (x === mx0 || x === mx1) c = v > 1 && v < 7 ? R.bone[2] : c;
        if (v === 5 && x > mx0 + 3 && x < mx1 - 3 && x % 3 === 0) c = R.bone[2];
      } else if (v <= 9) c = v === 8 ? R.bone[4] : R.bone[2];
      else {
        const u = x - mx0;
        const patch = props.patch === "true";
        const k = Math.floor(u / 5) + Math.floor((v - 10) / 5);
        if (patch) c = [quilt[2], R.bone[2], quilt[3], mat("wine", "wine")[2], quilt[2]][(k + 64) % 5];
        else c = (u + v) % 6 === 0 || (u - v + 60) % 6 === 0 ? quilt[2] : quilt[3];
        if (x === mx0) c = quilt[4];
        if (x === mx1) c = quilt[1];
        if (y >= B - 5) c = quilt[1];
      }
      p.pset(x, y, c);
    }
  // the quilt hangs over the foot, folds in it
  for (let x = mx0 - 1; x <= mx1 + 1; x++) {
    p.pset(x, B - 4, (x - mx0) % 5 === 2 ? quilt[0] : quilt[2]);
    p.pset(x, B - 3, (x - mx0) % 5 === 2 ? quilt[0] : quilt[1]);
    p.pset(x, B - 2, x % 2 ? OL : quilt[0]);
  }
};

/** what's set on a table or desk top, from x0 to x1 with its front edge at y */
function tableTop(c: Ctx, x0: number, x1: number, y: number, set: string) {
  const { p, r } = c;
  const mid = Math.floor((x0 + x1) / 2);
  switch (set) {
    case "tea": {
      // a cream teapot with a blue band, two cups
      const tx = mid - 4;
      for (let yy = y - 9; yy <= y - 3; yy++)
        for (let x = tx - 3; x <= tx + 3; x++) {
          const d = Math.hypot((x + 0.5 - tx) / 3.5, (yy + 0.5 - (y - 6)) / 3.2);
          if (d > 1) continue;
          p.pset(x, yy, d > 0.82 ? R.bone[0] : yy === y - 6 ? R.denim[1] : x < tx ? R.bone[4] : R.bone[3]);
        }
      p.pset(tx, y - 10, R.bone[2]);
      p.pset(tx - 4, y - 7, R.bone[3]);
      p.pset(tx - 5, y - 8, R.bone[3]);
      p.pset(tx + 4, y - 7, R.bone[1]);
      p.pset(tx + 4, y - 5, R.bone[1]);
      cup(p, mid + 1, y - 2);
      cup(p, x1 - 4, y - 4);
      break;
    }
    case "radio":
      radioSet(p, x0 + 1, y - 1, 10, 11, false);
      cup(p, x1 - 4, y - 2);
      break;
    case "papers":
      sheet(p, x0 + 2, y - 8, 6, 5, 1, R.bone[4]);
      sheet(p, x0 + 6, y - 7, 6, 5, -1, R.bone[3]);
      if (x1 - x0 > 20) sheet(p, x1 - 9, y - 8, 6, 5, 0, R.reed[4]);
      p.line(x1 - 4, y - 3, x1 - 1, y - 6, R.wood[1]);
      break;
    case "candle":
      fill(p, mid, y - 7, mid + 1, y - 3, R.bone[4]);
      p.pset(mid + 1, y - 7, R.bone[3]);
      flame(p, mid, y - 8);
      hline(p, mid - 2, mid + 3, y - 2, R.stone[2]);
      break;
    case "bowl":
      hline(p, mid - 3, mid + 3, y - 6, R.bone[4]);
      hline(p, mid - 3, mid + 3, y - 5, R.bone[2]);
      hline(p, mid - 2, mid + 2, y - 4, R.bone[1]);
      p.pset(mid - 1, y - 7, R.marsh[3]);
      p.pset(mid + 1, y - 7, R.shoe[1]);
      break;
    case "none":
      break;
    default: {
      if (set) throw new Error(`nothing called "${set}" can be set on a table`);
      // a little of everything
      if (r() < 0.6) cup(p, x0 + 3 + Math.floor(r() * 4), y - 3);
      if (r() < 0.6) sheet(p, mid, y - 8, 5, 4, 1, R.bone[4]);
      break;
    }
  }
}

const table: Draw = (c) => {
  const { p, X, Y, W, H, B, props } = c;
  const wood = mat(props.wood, "oak");
  const x0 = X + 1;
  const x1 = X + W - 2;
  const top = Y - 3;
  const depth = H - 6;
  const legTop = top + depth + 3;
  // the floor under the table is in its shade
  for (let y = legTop; y <= B; y++) for (let x = x0 + 2; x <= x1 + 1; x++) if (y < B || (x + y) % 2) p.shade(x, y, 0.4);
  castShadow(p, x0, x1, legTop, B - 1);
  for (const x of [x0 + 1, x1 - 2]) {
    vline(p, x, legTop, B - 1, wood[2]);
    vline(p, x + 1, legTop, B - 1, wood[1]);
    p.pset(x, B - 1, OL);
    p.pset(x + 1, B - 1, OL);
  }
  block(p, x0, x1, top, depth, 4, wood);
  grain(p, x0 + 2, top + 2, x1 - 2, top + depth - 2, wood[2], c.seed);
  if (props.cloth) {
    const cl = mat(props.cloth, "cream");
    for (let y = top + 1; y <= top + depth + 2; y++)
      for (let x = x0 + 2; x <= x1 - 2; x++) {
        const hang = y >= top + depth;
        const scallop = y === top + depth + 2 && (x - x0) % 4 === 0;
        if (scallop) continue;
        p.pset(x, y, hang ? (x % 3 ? cl[2] : cl[1]) : x === x0 + 2 ? cl[4] : cl[3]);
      }
  }
  tableTop(c, x0 + 1, x1 - 1, top + depth, props.set ?? "");
};

const chair: Draw = ({ p, X, Y, B, props }) => {
  const wood = mat(props.wood, "oak");
  const facing = props.facing ?? "down";
  if (facing === "left" || facing === "right") {
    // from the side: the seat, legs fore and aft, the back rising at the back
    const flip = facing === "right" ? -1 : 1;
    const at = (u: number) => (flip > 0 ? X + u : X + 15 - u);
    blob(p, X + 8, B - 1, 6, 1.6);
    for (const u of [4, 11]) vline(p, at(u), Y + 8, B - 1, u === 4 ? wood[2] : wood[1]);
    for (let u = 3; u <= 12; u++) {
      p.pset(at(u), Y + 6, wood[3]);
      p.pset(at(u), Y + 7, wood[2]);
      p.pset(at(u), Y + 8, wood[0]);
    }
    for (let y = Y - 6; y <= Y + 8; y++) {
      p.pset(at(11), y, wood[1]);
      p.pset(at(12), y, wood[0]);
    }
    for (const y of [Y - 6, Y - 2]) for (let u = 10; u <= 12; u++) p.pset(at(u), y, wood[2]);
    return;
  }
  const back = () => {
    for (const x of [X + 3, X + 11]) {
      vline(p, x, Y - 7, Y + 6, wood[2]);
      vline(p, x + 1, Y - 7, Y + 6, wood[0]);
    }
    for (let x = X + 3; x <= X + 12; x++) {
      p.pset(x, Y - 8, OL);
      p.pset(x, Y - 7, wood[3]);
      p.pset(x, Y - 6, wood[2]);
      p.pset(x, Y - 5, wood[0]);
    }
    for (const x of [X + 6, X + 9]) vline(p, x, Y - 4, Y + 3, wood[1]);
  };
  blob(p, X + 9, B - 1, 6, 1.6);
  if (facing !== "up") back();
  for (const x of [X + 3, X + 11]) {
    vline(p, x, Y + 9, B - 1, wood[2]);
    vline(p, x + 1, Y + 9, B - 1, wood[0]);
  }
  block(p, X + 2, X + 13, Y + 3, 6, 3, wood);
  if (facing === "up") {
    for (const x of [X + 3, X + 11]) {
      vline(p, x, Y - 2, Y + 11, wood[2]);
      vline(p, x + 1, Y - 2, Y + 11, wood[0]);
    }
    for (let x = X + 3; x <= X + 12; x++) {
      p.pset(x, Y - 3, OL);
      p.pset(x, Y - 2, wood[3]);
      p.pset(x, Y - 1, wood[2]);
      p.pset(x, Y, wood[0]);
    }
  }
};

/** a soft rounded slab: upholstery */
function cushion(p: Pen, x0: number, y0: number, x1: number, y1: number, m: Ramp, topRows: number) {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const corner = (y === y0 || y === y1) && (x === x0 || x === x1);
      if (corner) continue;
      let c: Colour;
      if (y === y1 || x === x0 || x === x1 || y === y0) c = y === y1 ? OL : m[0];
      else if (y < y0 + topRows) c = y === y0 + 1 ? m[4] : x === x0 + 1 ? m[4] : m[3];
      else c = x === x0 + 1 ? m[3] : x === x1 - 1 || y === y1 - 1 ? m[1] : m[2];
      p.pset(x, y, c);
    }
}

const armchair: Draw = ({ p, X, Y, W, B, props }) => {
  const m = mat(props.tint, "wine");
  const facing = props.facing ?? "down";
  const x0 = X + 1;
  const x1 = X + W - 2;
  blob(p, (x0 + x1) / 2 + 2, B - 1, (x1 - x0) / 2 + 2, 2);
  if (facing === "left" || facing === "right") {
    const right = facing === "right";
    // the back on the far side, the seat, the near arm in front
    const bx0 = right ? x0 : x1 - 4;
    cushion(p, bx0, Y - 8, bx0 + 4, B - 3, m, 2);
    cushion(p, right ? x0 + 3 : x0, Y + 2, right ? x1 : x1 - 3, B - 2, m, 4);
    cushion(p, x0 + 1, Y + 4, x1 - 1, B - 2, m, 2);
    for (let x = x0 + 2; x < x1 - 1; x += 3) p.pset(x, B - 3, m[0]);
    return;
  }
  // facing down: a low back behind, the seat cushion, rolled arms either side
  cushion(p, x0 + 1, Y - 5, x1 - 1, Y + 5, m, 3);
  for (let x = x0 + 4; x < x1 - 3; x++) if (x % 4 === 0) p.pset(x, Y - 1, m[2]);
  cushion(p, x0 + 3, Y + 3, x1 - 3, B - 3, m, 5);
  for (const [a, b] of [
    [x0 - 1, x0 + 3],
    [x1 - 3, x1 + 1],
  ]) {
    cushion(p, a, Y, b, B - 2, m, 3);
    hline(p, a + 1, b - 1, Y + 3, m[1]);
  }
  for (let x = x0; x <= x1; x++) p.pset(x, B - 2, x % 2 ? m[1] : m[0]);
  for (const x of [x0, x1]) p.pset(x, B - 1, OL);
  // an antimacassar, a little off true
  if (props.doily !== "false") {
    for (let x = x0 + 4; x < x1 - 3; x++) {
      p.pset(x + 1, Y - 4, R.bone[4]);
      p.pset(x + 1, Y - 3, R.bone[3]);
      if (x % 2) p.pset(x + 1, Y - 2, R.bone[2]);
    }
  }
};

const sofa: Draw = ({ p, X, Y, W, B, props }) => {
  const m = mat(props.tint, "green");
  const x0 = X + 1;
  const x1 = X + W - 2;
  blob(p, (x0 + x1) / 2 + 2, B - 1, (x1 - x0) / 2 + 2, 2);
  cushion(p, x0 + 1, Y - 8, x1 - 1, Y + 4, m, 3);
  const mid = Math.floor((x0 + x1) / 2);
  cushion(p, x0 + 3, Y + 2, mid, B - 3, m, 5);
  cushion(p, mid + 1, Y + 2, x1 - 3, B - 3, m, 5);
  cushion(p, x0, Y - 1, x0 + 3, B - 2, m, 3);
  cushion(p, x1 - 3, Y - 1, x1, B - 2, m, 3);
  for (let x = x0 + 1; x < x1; x++) p.pset(x, B - 2, x % 2 ? m[1] : m[0]);
  // a cushion thrown in the corner
  cushion(p, x0 + 3, Y - 3, x0 + 9, Y + 3, mat("mustard", "mustard"), 2);
};

const brokenChair: Draw = ({ p, X, Y, B, props }) => {
  const wood = mat(props.wood, "oak");
  blob(p, X + 8, B - 2, 7, 2.5);
  // on its back, legs in the air; one snapped off and lying by it
  for (let y = Y + 4; y <= B - 3; y++)
    for (let x = X + 2; x <= X + 9; x++) {
      const edge = x === X + 2 || x === X + 9 || y === Y + 4 || y === B - 3;
      p.pset(x, y, edge ? wood[0] : x === X + 3 ? wood[3] : wood[2]);
    }
  for (let x = X + 3; x <= X + 8; x++) p.pset(x, B - 2, OL);
  // the back flat on the floor to the left, slats showing
  for (let y = Y + 5; y <= B - 4; y++) {
    p.pset(X + 1, y, wood[1]);
    p.pset(X, y, wood[0]);
  }
  p.line(X + 9, Y + 5, X + 13, Y + 1, wood[1]);
  p.line(X + 9, Y + 6, X + 13, Y + 2, wood[2]);
  p.line(X + 9, B - 4, X + 13, B - 7, wood[1]);
  p.pset(X + 13, B - 7, wood[3]);
  // the broken leg
  p.line(X + 10, B - 1, X + 14, B - 2, wood[2]);
  p.line(X + 10, B, X + 14, B - 1, wood[0]);
  p.pset(X + 14, B - 2, wood[4]);
};

/**
 * open shelving against the wall, `height` tall from its foot: uprights, a top, shelves, each bay's
 * back in shadow under its shelf, and what's on the shelves
 */
function shelving(
  c: Ctx,
  height: number,
  bay: number,
  wood: Ramp,
  stock: (x0: number, x1: number, y: number, h: number) => void,
) {
  const { p, X, W, B } = c;
  const x0 = X + 1;
  const x1 = X + W - 2;
  const foot = B - 2;
  const top = foot - height;
  castShadow(p, x0, x1, foot - 6, foot);
  // the carcass: its top, the plinth, the back
  block(p, x0, x1, top, 3, height + 1, wood, 3, 1);
  fill(p, x0 + 2, top + 3, x1 - 2, foot - 4, wood[1]);
  for (let x = x0 + 2; x <= x1 - 2; x += 5) vline(p, x, top + 3, foot - 4, wood[0]);
  fill(p, x0 + 1, foot - 3, x1 - 1, foot - 1, wood[2]);
  hline(p, x0 + 1, x1 - 1, foot - 3, wood[3]);
  // the shelves from the top down, each bay over its shelf; what's left at the foot is a cupboard
  let y = top + 3 + bay;
  for (; y <= foot - 4; y += bay + 2) {
    for (let x = x0 + 2; x <= x1 - 2; x++) {
      p.pset(x, y - bay, darker(wood[1], 0.4));
      if (x % 2) p.pset(x, y - bay + 1, darker(wood[1], 0.3));
    }
    stock(x0 + 2, x1 - 2, y - 1, bay - 1);
    hline(p, x0 + 1, x1 - 1, y - 1, wood[3]);
    hline(p, x0 + 1, x1 - 1, y, wood[1]);
  }
  if (foot - 4 - (y - bay - 2) > 2) {
    fill(p, x0 + 1, y - bay - 1, x1 - 1, foot - 4, wood[2]);
    for (let yy = y - bay - 1; yy <= foot - 4; yy++) p.pset(x0 + 1, yy, wood[3]);
    hline(p, x0 + 1, x1 - 1, foot - 4, wood[1]);
  }
  // the uprights in front
  for (const x of [x0 + 1, x1 - 1]) vline(p, x, top + 3, foot - 1, x === x0 + 1 ? wood[3] : wood[1]);
}

const shelf: Draw = (c) => {
  const wood = mat(c.props.wood, "oak");
  const { p, r } = c;
  shelving(c, 34, 8, wood, (x0, x1, y, h) => {
    let x = x0;
    while (x < x1 - 2) {
      const k = r();
      if (k < 0.35) {
        const w = Math.min(x1 - x + 1, 5 + Math.floor(r() * 5));
        books(p, x, x + w - 1, y + 1, h - 1, r);
        x += w + 1;
      } else if (k < 0.6) {
        jar(p, x, y + 1, 4, 5 + Math.floor(r() * 2), [R.reed[0], R.reed[1], R.reed[2]], R.stone[3], false);
        x += 5;
      } else if (k < 0.75) {
        // a lidded box
        block(p, x, x + 5, y - 3, 2, 3, [R.wood[0], R.earth[2], R.earth[3], R.earth[4], R.earth[5]]);
        x += 7;
      } else if (k < 0.85) {
        // a folded cloth
        fill(p, x, y - 2, x + 5, y, R.bone[3]);
        hline(p, x, x + 5, y - 2, R.bone[4]);
        hline(p, x, x + 5, y, R.bone[1]);
        x += 7;
      } else x += 2;
    }
  });
};

const bookcase: Draw = (c) => {
  const wood = mat(c.props.wood, "dark");
  shelving(c, 40, 8, wood, (x0, x1, y, h) => books(c.p, x0, x1, y + 1, h - 1, c.r));
};

const shopShelf: Draw = (c) => {
  const wood = mat(c.props.wood, "pine");
  const { p, r } = c;
  const labels: Ramp[] = [
    [R.shoe[0], R.shoe[1]],
    [R.denim[1], R.denim[2]],
    [R.shirt[1], R.shirt[2]],
    [R.reed[2], R.reed[3]],
    [R.bone[2], R.bone[4]],
  ];
  const fills: Ramp[] = [
    [R.wood[1], R.wood[2], R.wood[3]],
    [R.reed[1], R.reed[2], R.reed[3]],
    [R.shoe[0], R.shoe[0], R.shoe[1]],
    [R.marsh[1], R.marsh[2], R.marsh[3]],
    [R.bone[1], R.bone[2], R.bone[4]],
  ];
  shelving(c, 38, 9, wood, (x0, x1, y, h) => {
    // each shelf one kind of thing, in a row
    const kind = r();
    let x = x0;
    const f = fills[Math.floor(r() * fills.length)];
    const l = labels[Math.floor(r() * labels.length)];
    while (x < x1 - 2) {
      if (r() < 0.08) {
        x += 3;
        continue;
      }
      if (kind < 0.45) {
        jar(p, x, y + 1, 4, Math.min(h, 6), f, R.stone[3], false);
        x += 5;
      } else if (kind < 0.8) {
        tin(p, x, y + 1, 3, Math.min(h, 5), l);
        x += 4;
      } else {
        block(p, x, x + 5, y - 4, 2, 4, [R.wood[0], R.earth[2], R.earth[3], R.earth[4], R.earth[5]]);
        p.pset(x + 2, y - 1, l[1]);
        p.pset(x + 3, y - 1, l[1]);
        x += 7;
      }
    }
  });
};

const recordShelves: Draw = (c) => {
  const wood = mat(c.props.wood, "dark");
  const { p, r } = c;
  shelving(c, 40, 9, wood, (x0, x1, y, h) => {
    let x = x0;
    while (x <= x1) {
      if (r() < 0.03 && x + 7 <= x1) {
        // a sleeve facing out, leaning
        const s = SPINES[Math.floor(r() * SPINES.length)];
        for (let yy = y - h + 1; yy <= y; yy++)
          for (let xx = x; xx < x + 7; xx++) {
            const ring = Math.hypot(xx - x - 3, yy - (y - h / 2)) < 2;
            p.pset(xx, yy, xx === x || yy === y - h + 1 ? s[1] : ring ? R.bone[3] : s[0]);
          }
        x += 8;
        continue;
      }
      if (r() < 0.12) {
        // a gap where records have gone, the rest leaning into it
        p.line(x, y, x + 2, y - h + 2, R.bone[1]);
        x += 3;
        continue;
      }
      // record spines, mostly black card, a coloured one now and then
      const s = r() < 0.12 ? SPINES[Math.floor(r() * SPINES.length)] : [OL, R.night[2], R.stone[1]];
      vline(p, x, y - h + 1, y, s[x % 2]);
      p.pset(x, y - h + 1, s[1]);
      x += 1;
    }
  });
};

const specimens: Draw = (c) => {
  const wood = mat(c.props.wood, "oak");
  const { p, r } = c;
  const fluids: Ramp[] = [
    [R.marsh[0], R.marsh[2], R.marsh[3]],
    [R.reed[1], R.reed[2], R.reed[3]],
    [R.water[1], R.water[3], R.water[4]],
    [R.earth[2], R.earth[3], R.earth[4]],
    [R.bone[1], R.bone[2], R.bone[3]],
  ];
  shelving(c, 38, 10, wood, (x0, x1, y, h) => {
    let x = x0;
    while (x <= x1 - 3) {
      const w = 4 + Math.floor(r() * 2);
      if (x + w - 1 > x1) break;
      const f = fluids[Math.floor(r() * fluids.length)];
      jar(p, x, y + 1, w, Math.min(h, 6 + Math.floor(r() * 3)), f, r() < 0.5 ? R.bone[3] : R.stone[3], r() < 0.7);
      // a label, handwritten
      if (r() < 0.5) hline(p, x + 1, x + w - 2, y - 2, R.bone[4]);
      x += w + (r() < 0.3 ? 1 : 0);
    }
  });
};

const hearth: Draw = ({ canvas, p, X, Y, W, B, seed }) => {
  const x0 = X;
  const x1 = X + W - 1;
  const top = Y - 30;
  // the chimney breast: stone blocks standing out from the wall, its top seen above
  for (let y = top; y <= B - 4; y++)
    for (let x = x0; x <= x1; x++) {
      const v = y - top;
      let c: Colour;
      if (x === x0 || x === x1 || v === 0) c = OL;
      else if (v <= 2) c = v === 1 ? R.stone[3] : R.stone[2];
      else if (v === 3) c = OL;
      else {
        const row = Math.floor((v - 4) / 5);
        const off = row % 2 ? 4 : 0;
        const k = (x - x0 + off) % 9;
        if ((v - 4) % 5 === 4 || k === 0) c = R.stone[1];
        else {
          const t = hash(Math.floor((x - x0 + off) / 9), row, seed);
          c = t < 0.3 ? R.stone[2] : t < 0.85 ? R.stone[3] : R.stone[4];
          if ((v - 4) % 5 === 0) c = lighter(c, 0.1);
        }
        if (x === x0 + 1) c = R.stone[4];
        if (x === x1 - 1) c = R.stone[1];
      }
      p.pset(x, y, c);
    }
  // the mantel shelf, and on it candlesticks and a photograph
  const mantel = Y - 15;
  block(p, x0 - 1, x1 + 1, mantel, 3, 3, mat("dark", "dark"));
  for (const x of [x0 + 3, x1 - 4]) {
    fill(p, x, mantel - 5, x + 1, mantel, R.reed[2]);
    p.pset(x, mantel - 5, R.bone[4]);
    p.pset(x + 1, mantel - 6, R.bone[4]);
    hline(p, x - 1, x + 2, mantel, R.reed[1]);
  }
  fill(p, x0 + 10, mantel - 6, x0 + 15, mantel, R.wood[1]);
  fill(p, x0 + 11, mantel - 5, x0 + 14, mantel - 1, R.bone[2]);
  p.pset(x0 + 12, mantel - 4, R.bone[0]);
  p.pset(x0 + 13, mantel - 3, R.bone[1]);
  // the fire opening: dark, the grate, the fire low in it
  const fx0 = x0 + 7;
  const fx1 = x1 - 7;
  for (let y = mantel + 6; y <= B - 4; y++)
    for (let x = fx0; x <= fx1; x++) {
      const arch = y < mantel + 9 && (x - fx0 < mantel + 9 - y || fx1 - x < mantel + 9 - y);
      if (arch) continue;
      p.pset(x, y, x === fx0 || x === fx1 ? OL : y < B - 10 ? R.night[0] : R.night[1]);
    }
  lump(
    p,
    (fx0 + fx1) / 2,
    B - 8,
    (fx1 - fx0) / 2 - 2,
    3,
    [R.lantern[0], R.lantern[1], R.lantern[2], R.lantern[3], R.lantern[4]],
    seed,
    0.5,
  );
  for (let x = fx0 + 2; x <= fx1 - 2; x += 2) vline(p, x, B - 7, B - 5, R.night[2]);
  hline(p, fx0 + 1, fx1 - 1, B - 5, R.stone[1]);
  // the hearthstone
  block(p, x0 - 1, x1 + 1, B - 4, 3, 3, mat("steel", "steel"), 4, 2);
  glow(canvas, (x0 + x1) / 2, B + 6, W * 0.55, 9);
};

const range: Draw = ({ canvas, p, X, Y, W, B, seed }) => {
  const x0 = X;
  const x1 = X + W - 1;
  const iron = mat("iron", "iron");
  // a brick recess in the wall for it, a beam across the top
  for (let y = Y - 20; y <= B - 2; y++)
    for (let x = x0; x <= x1; x++) {
      const v = y - (Y - 20);
      const course = Math.floor(v / 4);
      const k = (x - x0 + (course % 2 ? 4 : 0)) % 8;
      let c =
        v % 4 === 3 || k === 0
          ? R.wood[1]
          : hash(Math.floor((x - x0 + (course % 2 ? 4 : 0)) / 8), course, seed) < 0.3
            ? R.wood[2]
            : R.earth[2];
      if (x === x0 || x === x1) c = OL;
      else if (x <= x0 + 2 || x >= x1 - 2) c = darker(c, 0.2);
      if (v > 6) c = darker(c, 0.35 + (v > 14 ? 0.15 : 0));
      p.pset(x, y, c);
    }
  block(p, x0 - 1, x1 + 1, Y - 22, 3, 4, mat("dark", "dark"));
  // tins and a jar on the beam's shelf
  tin(p, x0 + 3, Y - 22, 3, 5, [R.shoe[0], R.shoe[1]]);
  tin(p, x0 + 7, Y - 22, 3, 4, [R.denim[1], R.denim[2]]);
  jar(p, x1 - 7, Y - 22, 4, 6, [R.reed[0], R.reed[1], R.reed[2]], R.bone[3], false);
  // utensils hanging from a rail
  hline(p, x0 + 3, x1 - 3, Y - 16, R.stone[3]);
  for (const [x, len] of [
    [x0 + 6, 6],
    [x0 + 11, 8],
    [x1 - 9, 5],
  ])
    for (let k = 0; k < len; k++) p.pset(x, Y - 15 + k, k === len - 1 ? R.stone[4] : R.stone[2]);
  // the range: hotplate on top, oven doors either side of the firebox, a brass rail
  castShadow(p, x0 + 1, x1 - 1, Y - 2, B - 1);
  block(p, x0 + 1, x1 - 1, Y - 6, 6, 14, iron, 3, 1);
  for (const cx of [x0 + 8, x1 - 8]) {
    hline(p, cx - 3, cx + 3, Y - 4, R.stone[1]);
    hline(p, cx - 3, cx + 3, Y - 3, R.night[1]);
  }
  // the kettle on it
  lump(p, x0 + 8, Y - 7, 3.5, 3, [OL, R.stone[1], R.stone[2], R.stone[3], R.stone[4]], seed, 0);
  p.line(x0 + 6, Y - 11, x0 + 10, Y - 11, R.stone[3]);
  p.pset(x0 + 12, Y - 8, R.stone[2]);
  p.pset(x0 + 13, Y - 9, R.stone[2]);
  for (const ox of [x0 + 3, x1 - 9]) {
    fill(p, ox, Y + 2, ox + 6, B - 4, R.night[1]);
    hline(p, ox, ox + 6, Y + 2, R.stone[2]);
    p.pset(ox + 5, Y + 6, R.bone[3]);
  }
  const mid = Math.floor((x0 + x1) / 2);
  fill(p, mid - 2, Y + 3, mid + 2, Y + 8, R.night[0]);
  for (let x = mid - 2; x <= mid + 2; x += 2) vline(p, x, Y + 5, Y + 8, R.lantern[(x + 1) % 3 === 0 ? 2 : 1]);
  p.pset(mid - 1, Y + 8, R.lantern[3]);
  hline(p, x0 + 2, x1 - 2, B - 3, R.reed[3]);
  // a tea towel on the rail
  fill(p, x0 + 4, B - 3, x0 + 8, B - 1, R.bone[3]);
  hline(p, x0 + 4, x0 + 8, B - 2, R.shoe[1]);
  glow(canvas, mid, B + 4, 10, 5);
};

const stove: Draw = ({ canvas, p, X, Y, B, seed }) => {
  const iron = mat("iron", "iron");
  // the flue up the wall, a collar where it goes in
  for (let y = Y - 30; y < Y - 6; y++) {
    p.pset(X + 6, y, OL);
    p.pset(X + 7, y, R.stone[2]);
    p.pset(X + 8, y, R.stone[1]);
    p.pset(X + 9, y, OL);
  }
  for (const y of [Y - 26, Y - 14]) hline(p, X + 5, X + 10, y, R.stone[3]);
  blob(p, X + 9, B - 1, 7, 2);
  // the belly, its feet, a grate glowing in it
  lump(p, X + 8, Y + 4, 6, 7.5, [OL, iron[1], iron[2], iron[3], iron[4]], seed, 0);
  block(p, X + 4, X + 11, Y - 7, 3, 2, iron);
  for (const x of [X + 3, X + 12]) vline(p, x, B - 3, B - 1, OL);
  fill(p, X + 6, Y + 5, X + 10, Y + 8, R.night[0]);
  for (let x = X + 6; x <= X + 10; x += 2) vline(p, x, Y + 6, Y + 8, R.lantern[x % 4 ? 1 : 2]);
  p.pset(X + 8, Y + 8, R.lantern[3]);
  glow(canvas, X + 8, B + 3, 9, 5);
};

const sink: Draw = ({ p, X, Y, B, props }) => {
  const wood = mat(props.wood, "pine");
  castShadow(p, X + 1, X + 14, Y + 2, B - 1);
  block(p, X + 1, X + 14, Y + 2, 2, B - Y - 3, wood, 3, 2);
  vline(p, X + 8, Y + 5, B - 3, wood[0]);
  p.pset(X + 6, Y + 8, R.bone[3]);
  p.pset(X + 10, Y + 8, R.bone[3]);
  // the stone sink on it, a tap from the wall, a drip
  block(p, X, X + 15, Y - 5, 5, 4, mat("cream", "cream"), 3, 2);
  fill(p, X + 3, Y - 3, X + 12, Y - 2, R.bone[1]);
  hline(p, X + 3, X + 12, Y - 4, R.bone[0]);
  for (let y = Y - 13; y <= Y - 6; y++) p.pset(X + 8, y, y === Y - 13 ? R.stone[4] : R.stone[2]);
  hline(p, X + 6, X + 8, Y - 10, R.stone[3]);
  p.pset(X + 8, Y - 5, R.water[4]);
  p.pset(X + 9, Y - 2, R.water[3]);
};

const cupboard: Draw = ({ p, X, Y, W, B, r, props }) => {
  const wood = mat(props.wood, "pine");
  const x0 = X + 1;
  const x1 = X + W - 2;
  castShadow(p, x0, x1, Y - 6, B - 1);
  block(p, x0, x1, Y - 12, 3, B - Y + 11, wood, 3, 2);
  const doors = Math.max(1, Math.round((x1 - x0) / 7));
  const dw = (x1 - x0 - 2) / doors;
  for (let i = 0; i < doors; i++) {
    const a = Math.round(x0 + 1 + i * dw);
    const b = Math.round(x0 + 1 + (i + 1) * dw) - 1;
    for (let y = Y - 7; y <= B - 4; y++) {
      p.pset(a, y, wood[1]);
      if (y === Y - 7 || y === B - 4) hline(p, a, b, y, wood[1]);
    }
    p.pset(i % 2 ? a + 2 : b - 2, Y + 2, R.bone[3]);
  }
  // jars and a basket on top
  if (r() < 0.7) jar(p, x0 + 2, Y - 10, 4, 5, [R.reed[0], R.reed[1], R.reed[2]], R.bone[3], false);
  if (W > 16) tin(p, x1 - 5, Y - 10, 3, 4, [R.shoe[0], R.shoe[1]]);
};

const wardrobe: Draw = ({ p, X, Y, W, B, props }) => {
  const wood = mat(props.wood, "dark");
  const x0 = X + 1;
  const x1 = X + W - 2;
  castShadow(p, x0, x1, Y - 6, B - 1);
  block(p, x0, x1, Y - 26, 3, B - Y + 25, wood, 3, 2);
  hline(p, x0 - 1, x1 + 1, Y - 23, wood[3]);
  hline(p, x0 - 1, x1 + 1, Y - 22, wood[1]);
  const mid = Math.floor((x0 + x1) / 2);
  // the doors, the right one ajar on the dark inside
  for (let y = Y - 20; y <= B - 5; y++) {
    p.pset(x0 + 2, y, wood[1]);
    p.pset(mid, y, OL);
    p.pset(mid + 1, y, R.night[0]);
    p.pset(mid + 2, y, wood[3]);
    p.pset(x1 - 2, y, wood[1]);
  }
  for (const x of [x0 + 2, mid + 2]) {
    hline(p, x, x + (mid - x0 - 3), Y - 20, wood[1]);
    hline(p, x, x + (mid - x0 - 3), B - 5, wood[1]);
  }
  p.pset(mid - 2, Y - 6, R.reed[3]);
  p.pset(mid + 4, Y - 6, R.reed[3]);
  fill(p, x0 + 1, B - 4, x1 - 1, B - 2, wood[2]);
};

const dresser: Draw = ({ p, X, Y, W, B, r, props }) => {
  const wood = mat(props.wood, "oak");
  const x0 = X + 1;
  const x1 = X + W - 2;
  // the rack against the wall: a back of boards, two shelves of plates, cups on hooks, a cornice
  const top = Y - 30;
  fill(p, x0 + 1, top + 3, x1 - 1, Y - 2, wood[1]);
  for (let x = x0 + 1; x < x1; x += 4) vline(p, x, top + 3, Y - 2, wood[0]);
  block(p, x0 - 1, x1 + 1, top, 3, 3, wood);
  for (const x of [x0, x1]) vline(p, x, top + 3, Y - 2, x === x0 ? wood[3] : wood[0]);
  const plates: Ramp[] = [
    [R.denim[1], R.bone[4], R.bone[3]],
    [R.bone[2], R.bone[4], R.bone[3]],
    [R.shirt[1], R.bone[4], R.bone[3]],
  ];
  for (const shelfY of [top + 13, Y - 4]) {
    hline(p, x0 + 1, x1 - 1, shelfY, wood[3]);
    hline(p, x0 + 1, x1 - 1, shelfY + 1, wood[0]);
    for (let x = x0 + 2; x + 6 < x1; x += 7) {
      if (r() < 0.12) continue;
      const pl = plates[Math.floor(r() * plates.length)];
      for (let y = shelfY - 7; y < shelfY; y++)
        for (let xx = x; xx < x + 7; xx++) {
          const d = Math.hypot(xx - x - 3, y - (shelfY - 4)) / 3.4;
          if (d > 1) continue;
          p.pset(xx, y, d > 0.75 ? pl[0] : d < 0.35 ? pl[2] : pl[1]);
        }
    }
    for (let x = x0 + 4; x < x1 - 2; x += 6) {
      p.pset(x, shelfY + 2, R.stone[3]);
      cup(p, x - 1, shelfY + 6, r() < 0.5 ? R.bone : [R.denim[0], R.denim[0], R.denim[1], R.denim[2], R.water[4]]);
    }
  }
  // the base: a worktop, drawers, cupboard doors
  castShadow(p, x0, x1, Y, B - 1);
  block(p, x0 - 1, x1 + 1, Y - 2, 4, B - Y + 1, wood);
  const mid = Math.floor((x0 + x1) / 2);
  hline(p, x0 + 1, x1 - 1, Y + 6, wood[1]);
  vline(p, mid, Y + 2, B - 3, wood[1]);
  for (const x of [x0 + 4, mid + 4]) p.pset(x, Y + 4, R.reed[3]);
  for (const x of [mid - 3, mid + 3]) p.pset(x, Y + 9, R.reed[3]);
};

const desk: Draw = (c) => {
  const { p, X, Y, W, B, props } = c;
  const m = mat(props.wood, props.steel === "true" ? "grey" : "oak");
  const x0 = X + 1;
  const x1 = X + W - 2;
  for (let y = Y + 6; y <= B; y++) for (let x = x0 + 9; x <= x1 + 1; x++) if ((x + y) % 2 || y < B) p.shade(x, y, 0.35);
  castShadow(p, x0, x1, Y + 3, B - 1);
  // a pedestal of drawers on the left, the knee hole, a leg on the right
  block(p, x0, x0 + 9, Y + 3, 0, B - Y - 2, m, 3, 2);
  for (const y of [Y + 6, Y + 9]) hline(p, x0 + 1, x0 + 8, y, m[1]);
  for (const y of [Y + 5, Y + 8, Y + 11]) hline(p, x0 + 4, x0 + 5, y, R.bone[3]);
  vline(p, x1 - 1, Y + 3, B - 2, m[1]);
  vline(p, x1, Y + 3, B - 2, m[0]);
  p.pset(x1 - 1, B - 1, OL);
  p.pset(x1, B - 1, OL);
  block(p, x0 - 1, x1 + 1, Y - 4, 6, 3, m);
  grain(p, x0 + 1, Y - 2, x1 - 1, Y, m[2], c.seed);
  const set = props.set ?? "papers";
  const ty = Y + 2;
  if (set.includes("lamp")) {
    // a desk lamp with a green shade
    const lx = x1 - 6;
    hline(p, lx - 1, lx + 2, ty - 1, R.stone[1]);
    vline(p, lx, ty - 9, ty - 2, R.stone[2]);
    fill(p, lx - 3, ty - 12, lx + 3, ty - 10, R.shirt[1]);
    hline(p, lx - 3, lx + 3, ty - 12, R.shirt[2]);
    hline(p, lx - 3, lx + 3, ty - 9, props.lit === "false" ? R.shirt[0] : R.lantern[3]);
    if (props.lit !== "false") glow(c.canvas, lx, ty - 4, 7, 4);
  }
  if (set.includes("typewriter")) {
    const tx = x0 + 3;
    block(p, tx, tx + 9, ty - 8, 4, 4, mat("iron", "iron"));
    for (let x = tx + 2; x < tx + 8; x += 2) p.pset(x, ty - 6, R.bone[3]);
    sheet(p, tx + 2, ty - 13, 6, 5, 0, R.bone[4]);
  }
  if (set.includes("papers")) {
    sheet(p, x0 + 2 + (set.includes("typewriter") ? 12 : 0), ty - 6, 6, 4, 1, R.bone[4]);
    sheet(p, x0 + 5 + (set.includes("typewriter") ? 12 : 0), ty - 7, 6, 4, -1, R.reed[4]);
  }
  if (set.includes("plate")) {
    const px = x1 - 14;
    hline(p, px, px + 6, ty - 3, R.bone[4]);
    hline(p, px + 1, px + 5, ty - 2, R.bone[2]);
    fill(p, px + 2, ty - 5, px + 4, ty - 4, R.stone[3]);
    p.pset(px + 3, ty - 5, R.marsh[3]);
    cup(p, px - 5, ty - 1, [R.denim[0], R.denim[0], R.denim[1], R.denim[2], R.water[4]]);
  }
  if (set.includes("phone")) {
    const px = x0 + 2;
    block(p, px, px + 5, ty - 5, 2, 3, mat("iron", "iron"));
    hline(p, px, px + 5, ty - 7, OL);
    hline(p, px + 1, px + 4, ty - 6, R.night[2]);
  }
};

const filingCabinet: Draw = ({ p, X, Y, B, props }) => {
  const m = mat(props.tint, "grey");
  castShadow(p, X + 2, X + 13, Y - 6, B - 1);
  block(p, X + 2, X + 13, Y - 14, 3, B - Y + 13, m, 3, 2);
  const open = props.open !== "false";
  for (let k = 0; k < 4; k++) {
    const y = Y - 10 + k * 6;
    hline(p, X + 3, X + 12, y + 5, m[1]);
    hline(p, X + 6, X + 9, y + 2, R.bone[3]);
    hline(p, X + 6, X + 9, y + 3, m[0]);
    p.pset(X + 7, y + 1, R.bone[4]);
  }
  if (open) {
    // the third drawer pulled out, files leaning in it
    const y = Y + 2;
    block(p, X + 3, X + 12, y, 4, 5, m, 3, 2);
    for (let x = X + 4; x < X + 12; x += 2) {
      p.pset(x, y - 1, R.bone[4]);
      p.pset(x, y, R.reed[4]);
      p.pset(x + 1, y, R.bone[2]);
    }
  }
  // rust where it's chipped
  p.pset(X + 12, Y - 5, R.wood[2]);
  p.pset(X + 3, B - 4, R.wood[2]);
};

const lamp: Draw = ({ canvas, p, X, Y, B, props }) => {
  const lit = props.lit !== "false";
  const shade = mat(props.tint, "cream");
  blob(p, X + 9, B - 1, 5, 1.5);
  hline(p, X + 5, X + 10, B - 2, R.wood[1]);
  hline(p, X + 5, X + 10, B - 1, OL);
  for (let y = Y - 14; y < B - 2; y++) {
    p.pset(X + 7, y, R.wood[2]);
    p.pset(X + 8, y, R.wood[0]);
  }
  // the shade, a fringe, lit from inside
  for (let y = Y - 24; y <= Y - 14; y++) {
    const k = y - (Y - 24);
    const half = 3 + Math.floor(k * 0.4);
    for (let x = X + 8 - half; x < X + 8 + half; x++) {
      const edge = x === X + 8 - half || x === X + 7 + half || k === 0;
      let c = edge ? shade[1] : x < X + 7 ? shade[4] : x < X + 10 ? shade[3] : shade[2];
      if (k === 10) c = lit ? R.lantern[3] : shade[0];
      p.pset(x, y, c);
    }
  }
  if (lit) glow(canvas, X + 8, Y - 10, 14, 12);
};

const plant: Draw = ({ p, X, B, r, seed, props }) => {
  const kind = props.kind ?? "fern";
  const potM = mat(props.pot, kind === "dead" ? "steel" : "earth");
  const cx = X + 8;
  blob(p, cx + 1.5, B - 1, 5, 1.6);
  // the pot: a rim, tapering, soil at the top
  const potTop = B - 9;
  for (let y = potTop; y <= B - 2; y++) {
    const k = y - potTop;
    const half = k < 2 ? 5 : 4 - Math.floor((k - 2) / 4);
    for (let x = cx - half; x < cx + half; x++) {
      const edge = x === cx - half || x === cx + half - 1 || y === B - 2;
      let c = edge ? potM[0] : k === 0 ? potM[4] : k === 1 ? potM[2] : x < cx - 1 ? potM[3] : potM[2];
      if (k === 0 && !edge && x > cx - half + 1 && x < cx + half - 2) c = R.night[1];
      p.pset(x, y, c);
    }
  }
  const leafy = [R.marsh[0], R.marsh[1], R.marsh[2], R.marsh[3], R.marsh[4]];
  switch (kind) {
    case "fern": {
      // arching fronds, leaflets ticked along them
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.6 + (r() - 0.5) * 0.2;
        const len = 8 + r() * 4;
        for (let s = 0; s <= len; s++) {
          const t = s / len;
          const x = cx + Math.cos(a) * s;
          const y = potTop - Math.sin(-a) * s * 0.9 + t * t * 6;
          p.pset(Math.round(x), Math.round(y), t > 0.8 ? leafy[4] : leafy[2]);
          if (s % 2 === 0 && s > 1) {
            p.pset(Math.round(x), Math.round(y) - 1, leafy[t < 0.5 ? 3 : 4]);
            p.pset(Math.round(x), Math.round(y) + 1, leafy[1]);
          }
        }
      }
      break;
    }
    case "rubber": {
      // a stem with big glossy leaves off it
      vline(p, cx, potTop - 16, potTop, R.wood[1]);
      const dark = [OL, R.shirt[0], R.marsh[1], R.shirt[1], R.shirt[2]];
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        const y = potTop - 3 - i * 3;
        lump(p, cx + side * (3 + r() * 1.5), y, 3.4, 2, dark, seed + i, 0.05);
      }
      lump(p, cx, potTop - 18, 2, 3, dark, seed + 9, 0.05);
      break;
    }
    case "palm": {
      vline(p, cx, potTop - 12, potTop, R.wood[2]);
      vline(p, cx + 1, potTop - 12, potTop, R.wood[0]);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.05 + (i / 6) * 0.9);
        const len = 9 + r() * 3;
        for (let s = 1; s <= len; s++) {
          const x = Math.round(cx + Math.cos(a) * s * 1.1);
          const y = Math.round(potTop - 12 - Math.sin(a) * s * 0.6 + (s * s) / 18);
          p.pset(x, y, leafy[s > len - 2 ? 4 : 2]);
          if (s % 2) p.pset(x, y + 1, leafy[1]);
        }
      }
      break;
    }
    case "ivy": {
      lump(p, cx, potTop - 2, 5, 3, leafy, seed, 0.6);
      for (let i = 0; i < 6; i++) {
        let x = cx - 5 + Math.floor(r() * 10);
        const len = 6 + Math.floor(r() * 7);
        for (let s = 0; s < len; s++) {
          if (r() < 0.3) x += x < cx ? -1 : 1;
          const y = potTop + s;
          p.pset(x, y, s % 3 === 0 ? leafy[3] : leafy[1]);
          if (s % 3 === 0) p.pset(x + 1, y, leafy[2]);
        }
      }
      break;
    }
    case "spike": {
      for (let i = 0; i < 7; i++) {
        const x0 = cx - 4 + i + Math.floor(r() * 2);
        const h = 8 + Math.floor(r() * 9);
        const lean = (i - 3) * 0.15;
        for (let s = 0; s < h; s++) {
          const x = Math.round(x0 + lean * s);
          const band = (s + i) % 4 === 0;
          p.pset(x, potTop - s, s === h - 1 ? R.reed[3] : band ? R.reed[2] : i % 2 ? leafy[2] : leafy[1]);
          if (s < h - 3) p.pset(x + 1, potTop - s, leafy[0]);
        }
      }
      break;
    }
    case "dead": {
      // brittle stalks, bent over; a few leaves dropped on the floor
      const brown = [R.wood[1], R.earth[2], R.earth[3], R.reed[1]];
      for (let i = 0; i < 5; i++) {
        let x = cx - 2 + i;
        let y = potTop;
        const h = 6 + Math.floor(r() * 8);
        const bend = r() < 0.5 ? -1 : 1;
        for (let s = 0; s < h; s++) {
          y -= 1;
          if (s > h / 2 && r() < 0.6) x += bend;
          p.pset(x, y, brown[s % 3 === 0 ? 0 : 1]);
        }
        p.pset(x + bend, y + 1, brown[2]);
        p.pset(x + bend * 2, y + 2, brown[3]);
      }
      for (let i = 0; i < 4; i++) {
        const x = X + 1 + Math.floor(r() * 14);
        const y = B - 3 + Math.floor(r() * 3);
        p.pset(x, y, brown[2]);
        p.pset(x + 1, y, brown[3]);
      }
      break;
    }
    default: {
      // herbs: a low bushy clump
      lump(p, cx - 2, potTop - 2, 3.5, 3, leafy, seed, 0.6);
      lump(p, cx + 2, potTop - 3, 3.5, 3.5, [R.marsh[0], R.marsh[1], R.reed[1], R.reed[2], R.reed[3]], seed + 1, 0.6);
    }
  }
};

const rug: Draw = ({ p, X, Y, W, H, seed, props }) => {
  const kind = props.kind ?? "rag";
  const m = mat(props.tint, "wine");
  if (kind === "rag") {
    // a braided oval, ring after ring of whatever cloth there was
    const rings = [m[2], R.bone[2], m[3], R.denim[1], m[1], R.reed[2], m[2], R.bone[1]];
    const cx = X + W / 2;
    const cy = Y + H / 2;
    const rx = W / 2 - 1.5;
    const ry = H / 2 - 2;
    for (let y = Y; y < Y + H; y++)
      for (let x = X; x < X + W; x++) {
        const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
        if (d > 1) continue;
        const ring = Math.floor((1 - d) * 10);
        const braid = (x + y * 2) % 3 === 0;
        let c = rings[ring % rings.length];
        if (d > 0.93) c = darker(c, 0.3);
        else if (braid) c = darker(c, 0.15);
        p.pset(x, y, c);
      }
    return;
  }
  const x0 = X + 2;
  const x1 = X + W - 3;
  const y0 = Y + 2;
  const y1 = Y + H - 3;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const u = Math.min(x - x0, x1 - x);
      const v = Math.min(y - y0, y1 - y);
      const e = Math.min(u, v);
      let c: Colour;
      if (kind === "runner") {
        const s = (y - y0) % 6;
        c = e === 0 ? m[0] : s === 0 ? m[1] : s === 3 ? m[3] : m[2];
        if (x === x0 || x === x1) c = y % 2 ? R.bone[3] : R.bone[1];
      } else {
        // a bordered rug with a lozenge in the middle, worn thin where people walk
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        const lz = Math.abs(x - cx) / ((x1 - x0) / 2) + Math.abs(y - cy) / ((y1 - y0) / 2);
        if (e === 0) c = m[0];
        else if (e === 1 || e === 4) c = R.bone[2];
        else if (e < 4) c = (x + y) % 4 === 0 ? R.bone[3] : m[1];
        else if (lz < 0.45) c = lz < 0.2 ? R.bone[3] : lz > 0.38 ? R.bone[2] : m[3];
        else c = (Math.abs(x - cx) + Math.abs(y - cy)) % 6 === 0 ? m[3] : m[2];
        if (e > 4 && noise(x * 0.3, y * 0.3, seed) > 0.72 && (x + y) % 2) c = darker(c, 0.2);
      }
      p.pset(x, y, c);
    }
  if (kind === "runner") return;
  for (const x of [x0 - 1, x1 + 1]) for (let y = y0; y <= y1; y += 2) p.pset(x, y, R.bone[3]);
};

const doormat: Draw = ({ p, X, Y, W, H }) => {
  for (let y = Y + 3; y <= Y + H - 3; y++)
    for (let x = X + 1; x <= X + W - 2; x++) {
      const edge = x === X + 1 || x === X + W - 2 || y === Y + 3 || y === Y + H - 3;
      const bristle = (x + y * 3) % 4 === 0 ? R.earth[2] : (x + y) % 2 ? R.earth[3] : R.earth[4];
      p.pset(x, y, edge ? R.earth[1] : bristle);
    }
  for (let x = X + 1; x <= X + W - 2; x++) p.shade(x, Y + H - 2, 0.3);
};

const papers: Draw = ({ p, X, Y, W, H, r }) => {
  const n = Math.round(((W * H) / 256) * (1.5 + r()));
  for (let i = 0; i < n; i++) {
    const x = X + 1 + Math.floor(r() * (W - 8));
    const y = Y + 2 + Math.floor(r() * (H - 7));
    const roll = r();
    if (roll < 0.15) {
      // screwed up into a ball
      lump(p, x + 2, y + 2, 1.8, 1.4, R.bone, Math.floor(r() * 1e6), 0.6);
      continue;
    }
    const c = roll < 0.5 ? R.bone[4] : roll < 0.8 ? R.bone[3] : R.reed[4];
    sheet(p, x, y, 5 + Math.floor(r() * 2), 4, Math.floor(r() * 3) - 1, c);
  }
};

const cables: Draw = ({ p, X, Y, W, H, seed }) => {
  for (const k of [0, 1]) {
    const base = Y + H * (0.35 + k * 0.3);
    for (let x = X; x < X + W; x++) {
      const y = Math.round(base + Math.sin(x * 0.18 + seed + k * 2) * (H * 0.15) + (noise(x * 0.1, k, seed) - 0.5) * 3);
      p.pset(x, y, k ? R.stone[2] : R.night[2]);
      p.pset(x, y + 1, OL);
      p.shade(x + 1, y + 2, 0.35);
    }
  }
};

const hazard: Draw = ({ p, X, Y, W, seed }) => {
  // a painted warning strip along the floor, worn through where boots go
  for (let y = Y + 1; y <= Y + 4; y++)
    for (let x = X; x < X + W; x++) {
      if (noise(x * 0.3, y, seed) > 0.72 && (x + y) % 2) continue;
      p.pset(x, y, Math.floor((x + y - Y) / 3) % 2 ? R.lantern[2] : R.night[1]);
    }
  for (let x = X; x < X + W; x++) p.shade(x, Y + 5, 0.2);
};

const cobweb: Draw = ({ g, X, Y, W, H, props }) => {
  const right = props.corner === "right";
  const ox = right ? X + W - 1 : X;
  const oy = Y + (props.low === "true" ? 4 : 5);
  const reach = Math.min(W, H) - 2;
  const dir = right ? -1 : 1;
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    for (let s = 0; s < reach; s++) {
      const x = ox + dir * Math.round(Math.cos(a) * s);
      const y = oy + Math.round(Math.sin(a) * s);
      if ((s + i) % 2 === 0 || s < 4) g.pset(x, y, s < 3 ? R.fog[1] : R.fog[0]);
    }
  }
  for (const rr of [4, 7, 10, 13])
    if (rr < reach)
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * (Math.PI / 2);
        const sag = Math.sin(a * 2) * 1.2;
        if (k % 2) continue;
        g.pset(ox + dir * Math.round(Math.cos(a) * (rr - sag)), oy + Math.round(Math.sin(a) * (rr - sag)), R.fog[0]);
      }
};

const windowItem: Draw = ({ g, X, Y, W, seed, props }) => {
  if (props.view === "stained") {
    const center = X + W / 2;
    for (let y = 2; y < 26; y++) {
      const half = Math.min(10, Math.floor((y - 1) * 1.4));
      for (let dx = -half; dx <= half; dx++) {
        const lead = Math.abs(dx) === half || y === 25 || dx === 0 || (y + Math.abs(dx)) % 7 === 0;
        const glass = y < 13 ? R.night[3] : Math.abs(dx) < 5 ? R.wood[3] : R.water[3];
        g.pset(center + dx, Y + y, lead ? R.stone[1] : glass);
      }
    }
    return;
  }
  const frame = mat(props.wood, "oak");
  const curtains = props.curtains ? mat(props.curtains, "wine") : undefined;
  windowPane(g, X + 3, X + W - 4, Y + 9, Y + 22, (props.view ?? "fog") as View, frame, seed, curtains);
};

const candleStand: Draw = ({ p, X, B }) => {
  const x = X + 8;
  p.shade(x + 4, B - 3, 0.3);
  hline(p, x - 4, x + 4, B - 2, R.wood[0]);
  hline(p, x - 3, x + 3, B - 3, R.wood[3]);
  fill(p, x - 1, B - 13, x + 1, B - 4, R.wood[1]);
  vline(p, x - 1, B - 12, B - 5, R.wood[3]);
  hline(p, x - 3, x + 3, B - 14, R.wood[3]);
  fill(p, x - 1, B - 19, x + 1, B - 15, R.bone[3]);
  vline(p, x + 1, B - 19, B - 15, R.bone[1]);
  p.pset(x, B - 20, R.night[1]);
};

const blackboard: Draw = ({ g, X, Y, W }) => {
  fill(g, X + 3, Y + 5, X + W - 4, Y + 23, R.wood[2]);
  fill(g, X + 5, Y + 7, X + W - 6, Y + 21, R.marsh[0]);
  for (let row = 0; row < 3; row++) {
    const y = Y + 10 + row * 4;
    for (const column of [10, 24, 39]) {
      const x = X + column;
      hline(g, x, x + 4 + ((row + column) % 5), y, R.fog[2]);
      g.pset(x + 2, y - 1, R.fog[1]);
    }
  }
  hline(g, X + 3, X + W - 4, Y + 23, R.wood[4]);
  hline(g, X + W - 15, X + W - 12, Y + 22, R.bone[4]);
};

const coatHooks: Draw = ({ g, X, Y }) => {
  hline(g, X + 4, X + 40, Y - 7, R.wood[2]);
  for (const [dx, cloth] of [
    [10, R.slate],
    [23, R.wood],
    [35, R.marsh],
  ] as const) {
    const x = X + dx;
    for (let dy = -5; dy < 6; dy++) {
      const half = Math.min(4, 2 + Math.floor((dy + 5) / 3));
      for (let col = -half; col <= half; col++) {
        g.pset(x + col, Y + dy, col === -half || dy === 5 ? cloth[1] : col < 0 ? cloth[3] : cloth[2]);
      }
    }
    g.pset(x, Y - 7, R.bone[2]);
  }
};

const picture: Draw = ({ g, X, Y, W, props }) => {
  const kind = props.kind ?? "marsh";
  const frame = mat(props.frame, kind === "portrait" ? "brass" : "dark");
  const x0 = X + (W > 16 ? 4 : 3);
  const x1 = X + W - (W > 16 ? 5 : 4);
  const y0 = Y + 8;
  const y1 = Y + (kind === "portrait" ? 22 : 19);
  // hung a little crooked: the right side a pixel low
  const tilt = props.crooked === "true" ? 1 : 0;
  // its cord to a nail
  g.line((x0 + x1) / 2, y0 - 4, x0 + 2, y0, R.stone[1]);
  g.line((x0 + x1) / 2, y0 - 4, x1 - 2, y0 + tilt, R.stone[1]);
  for (let x = x0; x <= x1; x++) {
    const dy = tilt && x > (x0 + x1) / 2 ? 1 : 0;
    for (let y = y0; y <= y1; y++) {
      const yy = y + dy;
      const u = (x - x0) / (x1 - x0);
      const v = (y - y0) / (y1 - y0);
      let c: Colour;
      if (x === x0 || x === x1 || y === y0 || y === y1) c = y === y0 || x === x0 ? frame[3] : frame[1];
      else if (x === x0 + 1 || x === x1 - 1 || y === y0 + 1 || y === y1 - 1) c = frame[0];
      else if (kind === "portrait") {
        // a sitter in dark clothes against brown; the face pale and a little too smooth
        const d = Math.hypot((u - 0.5) * 1.6, v - 0.38);
        const body = v > 0.62 && Math.abs(u - 0.5) < 0.38 - (1 - v) * 0.3;
        c =
          d < 0.17
            ? u < 0.5
              ? R.bone[3]
              : R.bone[2]
            : d < 0.23
              ? R.wood[0]
              : body
                ? R.night[1]
                : v < 0.5
                  ? R.wood[1]
                  : R.wood[2];
        if (d < 0.17 && Math.abs(v - 0.36) < 0.03 && Math.abs(u - 0.5) > 0.04 && Math.abs(u - 0.5) < 0.1)
          c = R.night[0];
      } else if (kind === "sea") {
        const horizon = 0.45;
        c =
          v < horizon
            ? pick(R.fog, 0.9 - v, x, y, 0.3)
            : v < horizon + 0.08
              ? R.water[2]
              : (x + y) % 5 === 0
                ? R.water[4]
                : R.water[2 + (v > 0.75 ? 0 : 1)];
        if (Math.abs(u - 0.7) < 0.03 && v > horizon - 0.2 && v < horizon) c = R.stone[1];
      } else {
        // the marsh under a low sky, a dead tree, a pale light far off
        const horizon = 0.55 + Math.sin(u * 9) * 0.03;
        c =
          v < horizon
            ? pick([R.stone[3], R.fog[0], R.fog[1]], 1 - v * 1.4, x, y, 0.3)
            : v < horizon + 0.12
              ? R.marsh[1]
              : (x + y) % 3
                ? R.marsh[2]
                : R.water[3];
        if (Math.abs(u - 0.3) < 0.04 && v > 0.3 && v < horizon) c = R.night[1];
        if (Math.abs(u - 0.78) < 0.04 && Math.abs(v - (horizon - 0.04)) < 0.05) c = R.lantern[3];
      }
      g.pset(x, yy, c);
    }
    g.shade(x + 1, y1 + 1 + dy, 0.3);
  }
  for (let y = y0 + 1; y <= y1 + 1 + tilt; y++) g.shade(x1 + 1, y, 0.3);
};

/** a round clock face, its hands both at the twelve, stopped */
function face(p: Pen, cx: number, cy: number, rad: number, rim: Colour) {
  for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++)
    for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > rad + 0.5) continue;
      p.pset(x, y, d > rad - 0.7 ? rim : x + 0.5 < cx && y + 0.5 < cy ? R.bone[4] : R.bone[3]);
    }
  for (let y = Math.round(cy - rad + 2); y <= Math.round(cy); y++) p.pset(Math.floor(cx), y, OL);
  for (const [dx, dy] of [
    [0, -rad + 1],
    [rad - 1, 0],
    [0, rad - 1],
    [-rad + 1, 0],
  ])
    p.pset(Math.floor(cx + dx), Math.floor(cy + dy), R.bone[1]);
}

const clock: Draw = ({ g, X, Y }) => {
  // a school clock: a round face over a case with the pendulum's window
  const cx = X + 8;
  block(g, cx - 4, cx + 3, Y + 16, 0, 10, mat("dark", "dark"), 3, 2);
  fill(g, cx - 2, Y + 18, cx + 1, Y + 23, R.night[1]);
  vline(g, cx - 1, Y + 18, Y + 22, R.reed[2]);
  g.pset(cx - 1, Y + 23, R.reed[3]);
  face(g, cx, Y + 11, 6, R.wood[0]);
  for (let x = cx - 6; x <= cx + 6; x++) g.shade(x + 1, Y + 18, 0.25);
};

const tallClock: Draw = ({ p, X, Y, B, props }) => {
  const wood = mat(props.wood, "dark");
  castShadow(p, X + 2, X + 13, Y - 8, B - 1);
  // the hood with its face, the trunk with the pendulum hanging still, the plinth
  block(p, X + 1, X + 14, Y - 30, 3, 13, wood);
  for (const x of [X + 2, X + 13]) p.pset(x, Y - 31, R.reed[3]);
  face(p, X + 7.5, Y - 21, 4.5, R.reed[2]);
  block(p, X + 3, X + 12, Y - 15, 0, 20, wood, 3, 2);
  fill(p, X + 5, Y - 12, X + 10, Y + 1, R.night[1]);
  vline(p, X + 7, Y - 12, Y - 2, R.reed[1]);
  fill(p, X + 6, Y - 2, X + 8, Y, R.reed[3]);
  block(p, X + 1, X + 14, Y + 4, 2, B - Y - 5, wood);
};

const noticeBoard: Draw = ({ g, X, Y, W, r }) => {
  const x0 = X + 2;
  const x1 = X + W - 3;
  const y0 = Y + 7;
  const y1 = Y + 23;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      const inner = x === x0 + 1 || x === x1 - 1 || y === y0 + 1 || y === y1 - 1;
      g.pset(
        x,
        y,
        edge
          ? OL
          : inner
            ? y === y0 + 1 || x === x0 + 1
              ? R.wood[3]
              : R.wood[1]
            : hash(x, y, 7) < 0.3
              ? R.earth[3]
              : R.earth[4],
      );
    }
  for (let x = x0 + 1; x <= x1 + 1; x++) g.shade(x, y1 + 1, 0.3);
  // notices pinned up, overlapping, one torn
  const pins = [R.shoe[1], R.denim[2], R.reed[3], R.bone[4]];
  for (let i = 0; i < Math.floor((x1 - x0) / 5); i++) {
    const w = 5 + Math.floor(r() * 3);
    const h = 5 + Math.floor(r() * 4);
    const x = x0 + 3 + Math.floor(r() * (x1 - x0 - w - 5));
    const y = y0 + 3 + Math.floor(r() * (y1 - y0 - h - 5));
    const c = r() < 0.6 ? R.bone[4] : r() < 0.5 ? R.reed[4] : R.fog[1];
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        const torn = i === 1 && yy > y + h - 3 && (xx + yy) % 3 === 0;
        if (torn) continue;
        g.pset(xx, yy, (yy - y) % 2 === 1 && xx > x && xx < x + w - 1 && yy < y + h - 1 ? R.bone[2] : c);
      }
    g.pset(x + Math.floor(w / 2), y, pins[i % pins.length]);
  }
};

const chart: Draw = ({ g, X, Y, W, seed }) => {
  // a map of the marsh and the coast pinned up, a route pencilled on it, string between pins
  const x0 = X + 2;
  const x1 = X + W - 3;
  const y0 = Y + 6;
  const y1 = Y + 23;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const u = (x - x0) / (x1 - x0);
      const v = (y - y0) / (y1 - y0);
      const curl = (x === x1 && y === y0) || (x === x0 && y === y1);
      if (curl) continue;
      const sea = v + noise(u * 4, 0, seed) * 0.25 > 0.8;
      const marsh = !sea && noise(u * 5, v * 5, seed + 1) > 0.6;
      let c: Colour = sea
        ? x % 2
          ? R.water[3]
          : R.water[4]
        : marsh
          ? (x + y) % 2
            ? R.marsh[3]
            : R.bone[3]
          : R.bone[4];
      if (x === x0 || x === x1 || y === y0 || y === y1) c = R.bone[2];
      g.pset(x, y, c);
    }
  for (let x = x0 + 1; x <= x1 + 1; x++) g.shade(x, y1 + 1, 0.3);
  for (let y = y0 + 1; y <= y1; y++) g.shade(x1 + 1, y, 0.3);
  // a dotted route, and string to a circled spot on the shore
  for (let k = 0; k < 14; k += 2) g.pset(x0 + 4 + k, y0 + 4 + Math.round(Math.sin(k * 0.5) * 2 + k * 0.5), R.wood[1]);
  const pin = [x1 - 6, y1 - 5];
  g.line(x0 + 4, y0 + 4, pin[0], pin[1], R.shoe[1]);
  for (const [x, y] of [[x0 + 4, y0 + 4], pin]) g.pset(x, y, R.shoe[0]);
  for (const [dx, dy] of [
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
  ])
    g.pset(pin[0] + dx, pin[1] + dy, R.wood[1]);
};

const pegboard: Draw = ({ g, X, Y, W, r }) => {
  const x0 = X + 2;
  const x1 = X + W - 3;
  const y0 = Y + 7;
  const y1 = Y + 24;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      g.pset(x, y, edge ? R.wood[1] : (x - x0) % 3 === 1 && (y - y0) % 3 === 1 ? R.earth[2] : R.earth[4]);
    }
  for (let x = x0 + 1; x <= x1 + 1; x++) g.shade(x, y1 + 1, 0.3);
  // tools hung up, each where its outline's drawn
  let x = x0 + 3;
  while (x < x1 - 4) {
    const k = r();
    if (k < 0.3) {
      // a hammer
      vline(g, x + 1, y0 + 5, y0 + 13, R.wood[3]);
      hline(g, x, x + 3, y0 + 3, R.stone[3]);
      hline(g, x, x + 3, y0 + 4, R.stone[1]);
      x += 6;
    } else if (k < 0.55) {
      // a coil of cable
      for (let a = 0; a < 20; a++) {
        const t = (a / 20) * Math.PI * 2;
        g.pset(
          Math.round(x + 3 + Math.cos(t) * 3),
          Math.round(y0 + 8 + Math.sin(t) * 3.5),
          a % 2 ? R.night[2] : R.shoe[0],
        );
      }
      x += 8;
    } else if (k < 0.75) {
      // pliers
      g.line(x, y0 + 12, x + 2, y0 + 5, R.shoe[1]);
      g.line(x + 3, y0 + 12, x + 2, y0 + 5, R.shoe[0]);
      g.pset(x + 2, y0 + 4, R.stone[3]);
      g.pset(x + 2, y0 + 3, R.stone[2]);
      x += 5;
    } else {
      // a saw
      for (let k2 = 0; k2 < 9; k2++) {
        hline(g, x, x + 3 - Math.floor(k2 / 4), y0 + 3 + k2, R.stone[3]);
        g.pset(x + 4 - Math.floor(k2 / 4), y0 + 3 + k2, k2 % 2 ? R.stone[1] : R.stone[2]);
      }
      fill(g, x, y0 + 1, x + 3, y0 + 2, R.wood[2]);
      x += 7;
    }
  }
};

const marks: Draw = ({ g, X, Y, W, r }) => {
  // the tide marked on the wall in pencil, night after night, each a little higher, dates by them
  const x0 = X + 4;
  for (let k = 0; k < 9; k++) {
    const y = Y + 26 - k * 2 - Math.floor(r() * 2);
    const w = 3 + Math.floor(r() * 3);
    hline(g, x0, x0 + w, y, R.stone[1]);
    if (k % 2 === 0) for (let i = 0; i < 4; i++) if (r() < 0.7) g.pset(x0 + w + 2 + i, y, R.bone[1]);
  }
  // the newest, ringed
  const y = Y + 7;
  hline(g, x0, x0 + 6, y, R.wood[1]);
  for (const [dx, dy] of [
    [-2, 0],
    [8, 0],
    [3, -2],
    [3, 2],
  ])
    g.pset(x0 + dx, y + dy, R.shoe[0]);
  if (W > 16) vline(g, x0 - 2, Y + 8, Y + 26, R.wood[1]);
};

const cableTray: Draw = ({ g, X, Y, W, seed }) => {
  const y = Y + 6;
  for (let x = X; x < X + W; x++) {
    g.pset(x, y, R.stone[4]);
    g.pset(x, y + 1, R.stone[2]);
    g.pset(x, y + 2, R.stone[1]);
    g.pset(x, y + 3, OL);
    if ((x - X) % 16 === 3) {
      vline(g, x, y + 4, y + 7, R.stone[2]);
      g.pset(x, y + 8, OL);
    }
  }
  // cables over its lip, sagging between the brackets
  const colours = [R.night[2], R.shirt[0], OL, R.stone[1]];
  colours.forEach((c, i) => {
    for (let x = X; x < X + W; x++) {
      const u = (x - X + i * 5) % 16;
      const sag = Math.round(
        Math.sin((u / 16) * Math.PI) * (2 + i) * (hash(Math.floor((x - X + i * 5) / 16), i, seed) < 0.6 ? 1 : 0),
      );
      g.pset(x, y - 1 - (i % 2) + sag + (i > 1 ? 3 : 0), c);
    }
  });
};

const fuseBox: Draw = ({ p, X, Y, B }) => {
  // on a steel post: a grey case lit from the left, a warning stripe, its lever down
  blob(p, X + 9, B - 1, 5, 1.5);
  for (let y = Y + 3; y < B - 1; y++) {
    p.pset(X + 7, y, R.stone[2]);
    p.pset(X + 8, y, R.stone[0]);
  }
  hline(p, X + 5, X + 10, B - 1, OL);
  block(p, X + 2, X + 13, Y - 13, 2, 17, mat("steel", "steel"), 4, 3);
  for (let x = X + 3; x <= X + 12; x++) p.pset(x, Y - 9, (x + Y) % 3 ? R.lantern[2] : OL);
  fill(p, X + 5, Y - 6, X + 10, Y + 1, R.stone[1]);
  vline(p, X + 8, Y - 5, Y + 2, R.stone[4]);
  fill(p, X + 7, Y + 2, X + 9, Y + 3, R.bone[3]);
  p.pset(X + 4, Y - 6, R.shoe[1]);
};

// a flight going up through the back wall: treads lit from the room above, brightest at the top, between a
// boarded side and a banister with a turned newel post
const stairsUp: Draw = ({ canvas, p, X, Y, W, H, props }) => {
  const wood = mat(props.wood, "oak");
  const steps = Math.max(1, Math.floor(H / 5));
  for (let y = Y; y < Y + H; y++) {
    const k = Y + H - 1 - y;
    const step = Math.floor(k / 5);
    const s = k % 5;
    // each step up is a little narrower, being further off
    const inset = Math.round((step / steps) * 2);
    for (let x = X; x < X + W; x++) {
      const inside = x >= X + 2 + inset && x <= X + W - 4 - inset;
      let c: Colour = R.night[1];
      if (inside) c = s <= 1 ? wood[s === 0 ? 0 : 1] : s === 4 ? wood[4] : wood[3];
      if (inside && s === 2) c = wood[2];
      // a worn dip in the middle of every tread
      if (inside && s === 4 && Math.abs(x - X - W / 2 + 1) < 2) c = wood[3];
      if (!inside && x > X && x < X + W - 1) c = x < X + W / 2 ? wood[1] : wood[0];
      p.pset(x, y, c);
    }
    p.pset(X, y, OL);
    p.pset(X + W - 1, y, OL);
  }
  // the banister, on its posts
  for (let y = Y; y < Y + H - 2; y++) {
    p.pset(X + W - 3, y - 2, wood[4]);
    p.pset(X + W - 2, y - 2, wood[2]);
    if ((y - Y) % 4 === 0) p.pset(X + W - 3, y, wood[1]);
  }
  fill(p, X + W - 4, Y + H - 9, X + W - 1, Y + H - 1, wood[2]);
  vline(p, X + W - 4, Y + H - 9, Y + H - 1, wood[4]);
  vline(p, X + W - 1, Y + H - 9, Y + H - 1, OL);
  fill(p, X + W - 4, Y + H - 12, X + W - 1, Y + H - 10, wood[3]);
  p.pset(X + W - 4, Y + H - 12, wood[4]);
  hline(p, X + W - 4, X + W - 1, Y + H - 9, wood[0]);
  glow(canvas, X + W / 2 - 1, Y + 2, W / 2, 7);
};

const stairsDown: Draw = ({ p, X, Y, W, H, props }) => {
  const wood = mat(props.wood, "oak");
  // a well in the floor with a lip round it, steps going down away from you into the dark
  const x0 = X + 2;
  const x1 = X + W - 3;
  for (let y = Y + 2; y < Y + H - 1; y++) {
    const k = Y + H - 2 - y;
    const s = k % 4;
    const dark = Math.min(0.8, 0.2 + Math.floor(k / 4) * 0.16);
    for (let x = x0 + 1; x <= x1 - 1; x++) {
      let c = s === 0 ? wood[3] : s === 3 ? wood[0] : wood[2];
      c = darker(c, dark);
      if (x <= x0 + 2 || x >= x1 - 1) c = darker(c, 0.5);
      if (y < Y + 6) c = R.night[0];
      p.pset(x, y, c);
    }
  }
  for (let y = Y + 1; y < Y + H - 1; y++) {
    p.pset(x0, y, wood[3]);
    p.pset(x0 - 1, y, OL);
    p.pset(x1, y, wood[1]);
    p.pset(x1 + 1, y, OL);
  }
  hline(p, x0 - 1, x1 + 1, Y, OL);
  hline(p, x0, x1, Y + 1, wood[3]);
  hline(p, x0 - 1, x1 + 1, Y + H - 1, wood[3]);
};

/** a shop's brass scales, standing on a counter at ty */
function scales(p: Pen, sx: number, ty: number) {
  hline(p, sx - 3, sx + 3, ty - 2, R.reed[2]);
  vline(p, sx, ty - 7, ty - 2, R.reed[3]);
  hline(p, sx - 4, sx + 4, ty - 7, R.reed[3]);
  for (const dx of [-4, 4]) {
    hline(p, sx + dx - 2, sx + dx + 2, ty - 5, R.reed[3]);
    hline(p, sx + dx - 1, sx + dx + 1, ty - 4, R.reed[1]);
  }
}

const counter: Draw = (c) => {
  const { p, X, Y, W, B, props } = c;
  const top = mat(props.wood, "oak");
  const front = mat(props.tint, "green");
  const x0 = X;
  const x1 = X + W - 1;
  castShadow(p, x0, x1, Y + 2, B - 1);
  block(p, x0, x1, Y - 4, 6, B - Y + 3, top);
  // a panelled front in its paint
  for (let y = Y + 3; y <= B - 3; y++)
    for (let x = x0 + 1; x <= x1 - 1; x++) {
      const k = (x - x0) % 12;
      let col = y === Y + 3 ? front[1] : k === 0 ? front[0] : k === 1 ? front[3] : y === B - 3 ? front[1] : front[2];
      if (y === Y + 4 || y === B - 4) col = k === 0 ? front[0] : front[1];
      p.pset(x, y, col);
    }
  hline(p, x0 + 1, x1 - 1, B - 2, front[0]);
  const ty = Y + 1;
  const set = props.set ?? "shop";
  if (set === "shop") {
    // the till, brass scales, a jar of sweets, the ledger
    const tx = x0 + 3;
    block(p, tx, tx + 8, ty - 10, 3, 7, mat("iron", "iron"));
    for (let x = tx + 2; x < tx + 7; x += 2) {
      p.pset(x, ty - 6, R.bone[3]);
      p.pset(x, ty - 4, R.bone[3]);
    }
    fill(p, tx + 2, ty - 13, tx + 6, ty - 11, R.bone[4]);
    scales(p, x0 + W * 0.55, ty);
    if (W >= 48) jar(p, x1 - 10, ty, 6, 9, [R.shoe[0], R.shoe[1], R.bone[3]], R.stone[3], false);
    if (W >= 48) sheet(p, x1 - 20, ty - 5, 7, 4, 0, R.bone[4]);
  } else if (set === "chandler") {
    // what a churchyard town buys: scales, candles by the bundle, a folded black cloth
    scales(p, x0 + 12, ty);
    for (let k = 0; k < 7; k++) {
      const x = x0 + 25 + k * 2;
      const tall = 7 + (k % 3 === 1 ? 2 : 0);
      vline(p, x, ty - tall, ty - 2, R.bone[k % 2 ? 3 : 4]);
      p.pset(x, ty - tall - 1, R.night[1]);
    }
    hline(p, x0 + 24, x0 + 38, ty - 4, R.shoe[1]);
    fill(p, x1 - 17, ty - 6, x1 - 5, ty - 2, R.night[1]);
    hline(p, x1 - 17, x1 - 5, ty - 6, R.slate[2]);
    hline(p, x1 - 17, x1 - 5, ty - 4, R.slate[1]);
  } else if (set === "fish") {
    // the catch laid out on ice, the scales beside it
    scales(p, x1 - 8, ty);
    const ice = x1 - 18;
    for (let y = ty - 6; y <= ty; y++)
      for (let x = x0 + 2; x <= ice; x++)
        p.pset(x, y, hash(x, y, c.seed) < 0.3 ? R.water[4] : hash(x, y, 7) < 0.5 ? R.fog[2] : R.fog[1]);
    hline(p, x0 + 2, ice, ty + 1, R.stone[1]);
    for (let k = 0; x0 + 5 + k * 13 + 9 < ice; k++) {
      const fx = x0 + 5 + k * 13;
      const back = k % 3 === 1 ? R.wood : k % 3 === 2 ? R.slate : R.stone;
      hline(p, fx + 1, fx + 7, ty - 4, back[2]);
      hline(p, fx, fx + 8, ty - 3, back[3]);
      hline(p, fx + 1, fx + 7, ty - 2, R.bone[4]);
      p.pset(fx + 1, ty - 3, OL);
      p.pset(fx + 9, ty - 4, back[2]);
      p.pset(fx + 9, ty - 2, back[2]);
    }
  } else if (set !== "desk") throw new Error(`nothing called "${set}" can be set on a counter`);
  else {
    // reception: a bell, the visitors' book, a dead telephone
    const bx = x0 + 6;
    hline(p, bx - 2, bx + 2, ty - 2, R.stone[1]);
    for (let y = ty - 5; y < ty - 2; y++)
      hline(p, bx - 2 + (ty - 2 - y > 2 ? 1 : 0), bx + 2 - (ty - 2 - y > 2 ? 1 : 0), y, R.reed[3]);
    p.pset(bx, ty - 6, R.reed[4]);
    sheet(p, x0 + W / 2 - 4, ty - 6, 9, 5, 0, R.bone[4]);
    vline(p, x0 + W / 2 + 1, ty - 6, ty - 2, R.bone[2]);
    const px = x1 - 9;
    block(p, px, px + 6, ty - 6, 2, 4, mat("iron", "iron"));
    hline(p, px, px + 6, ty - 8, OL);
    hline(p, px + 1, px + 5, ty - 7, R.night[2]);
    p.line(px + 6, ty - 3, px + 10, ty + 6, OL);
  }
};

const crate: Draw = ({ p, X, Y, B, r, props }) => {
  const kind = props.kind ?? "crate";
  const card = [R.wood[0], R.earth[2], R.earth[3], R.earth[4], R.earth[5]];
  const wood = mat(props.wood, "pine");
  const one = (x0: number, x1: number, y: number, depth: number, h: number) => {
    if (kind === "box") {
      // a cardboard box: tape across its flaps, a label
      block(p, x0, x1, y, depth, h, card, 3, 2);
      vline(p, Math.floor((x0 + x1) / 2), y + 1, y + depth + 2, R.bone[3]);
      hline(p, x0 + 2, x0 + 5, y + depth + 3, R.bone[4]);
      hline(p, x0 + 2, x0 + 4, y + depth + 4, R.bone[2]);
      return;
    }
    // a slatted crate: planks across with dark gaps, posts at the corners, straw in the top
    block(p, x0, x1, y, depth, h, wood, 3, 2);
    for (let x = x0 + 1; x < x1; x++) {
      for (let yy = y + 1; yy < y + depth - 1; yy++) p.pset(x, yy, (yy - y) % 2 ? R.night[1] : wood[3]);
      if (r() < 0.45) p.pset(x, y + 1 + Math.floor(r() * 2), R.reed[3 + Math.floor(r() * 2)]);
    }
    for (let yy = y + depth + 3; yy < y + depth + h - 2; yy += 3) hline(p, x0 + 1, x1 - 1, yy, OL);
    for (const x of [x0 + 1, x1 - 1])
      for (let yy = y + depth; yy < y + depth + h - 1; yy++) p.pset(x, yy, x === x0 + 1 ? wood[4] : wood[1]);
    p.pset(Math.floor((x0 + x1) / 2), y + depth + 1, wood[1]);
  };
  castShadow(p, X + 1, X + 14, Y, B - 1);
  one(X + 1, X + 14, Y - 1, 5, B - Y + 1);
  const stack = props.stack ? props.stack === "true" : r() < 0.4;
  if (stack) one(X + 3, X + 13, Y - 12, 4, 9);
};

const barrel: Draw = ({ p, X, Y, B }) => {
  blob(p, X + 9, B - 1, 7, 2);
  const cx = X + 7.5;
  for (let y = Y - 3; y <= B - 2; y++) {
    const v = (y - (Y - 3)) / (B - 2 - (Y - 3));
    const half = 5 + Math.sin(v * Math.PI) * 1.5;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const u = (x - (cx - half)) / (half * 2);
      const edge = x === Math.round(cx - half) || x === Math.round(cx + half);
      const hoop = Math.abs(v - 0.3) < 0.05 || Math.abs(v - 0.75) < 0.05;
      let c: Colour =
        edge || y === B - 2
          ? OL
          : hoop
            ? u < 0.4
              ? R.stone[3]
              : R.stone[1]
            : u < 0.25
              ? R.wood[3]
              : u < 0.7
                ? R.wood[2]
                : R.wood[1];
      if (!edge && !hoop && Math.round(x - cx) % 3 === 0) c = darker(c, 0.25);
      p.pset(x, y, c);
    }
  }
  // its lid
  for (let x = X + 3; x <= X + 12; x++) {
    p.pset(x, Y - 4, OL);
    p.pset(x, Y - 3, R.wood[3]);
    p.pset(x, Y - 2, R.wood[2]);
  }
};

const workbench: Draw = (c) => {
  const { p, X, Y, W, B, r, props } = c;
  const wood = mat(props.wood, "pine");
  const x0 = X + 1;
  const x1 = X + W - 2;
  for (let y = Y + 4; y <= B; y++) for (let x = x0 + 2; x <= x1 + 1; x++) if (y < B || (x + y) % 2) p.shade(x, y, 0.4);
  castShadow(p, x0, x1, Y + 4, B - 1);
  // legs, a shelf low down with a toolbox on it
  for (const x of [x0 + 1, x1 - 3]) fill(p, x, Y + 4, x + 2, B - 1, wood[1]);
  hline(p, x0 + 1, x1 - 1, B - 5, wood[3]);
  hline(p, x0 + 1, x1 - 1, B - 4, wood[0]);
  block(p, x0 + 6, x0 + 14, B - 10, 2, 5, mat("wine", "wine"));
  block(p, x0, x1, Y - 4, 5, 4, wood);
  grain(p, x0 + 2, Y - 2, x1 - 2, Y, wood[2], c.seed);
  // the vice at the left end
  block(p, x0 - 1, x0 + 4, Y - 7, 2, 5, mat("iron", "iron"));
  hline(p, x0 - 2, x0 + 5, Y - 2, R.stone[3]);
  // tools, a coil of cable, shavings
  hline(p, x0 + 8, x0 + 14, Y - 2, R.wood[3]);
  fill(p, x0 + 14, Y - 3, x0 + 16, Y - 2, R.stone[3]);
  for (let a = 0; a < 18; a++) {
    const t = (a / 18) * Math.PI * 2;
    p.pset(Math.round(x1 - 7 + Math.cos(t) * 4), Math.round(Y - 2 + Math.sin(t) * 1.6), a % 2 ? R.shoe[0] : R.night[2]);
  }
  for (let i = 0; i < 6; i++) p.pset(x0 + 4 + Math.floor(r() * (W - 10)), B + Math.floor(r() * 2) - 0, R.reed[4]);
};

const radioSet = (p: Pen, x0: number, y: number, w: number, h: number, lit: boolean) => {
  // a wooden cabinet: a cloth grille with fretwork, a dial, two knobs
  const wood = mat("oak", "oak");
  block(p, x0, x0 + w - 1, y - h, 2, h - 2, wood);
  const gx1 = x0 + Math.floor(w * 0.55);
  for (let yy = y - h + 4; yy < y - 4; yy++)
    for (let x = x0 + 2; x < gx1; x++) p.pset(x, yy, (x + yy) % 3 === 0 ? R.wood[2] : R.earth[2]);
  for (let yy = y - h + 4; yy < y - 4; yy += 2) p.pset(x0 + 2 + ((yy >> 1) % 3), yy, R.wood[3]);
  const dx = gx1 + 2;
  fill(p, dx, y - h + 4, x0 + w - 3, y - h + 6, lit ? R.lantern[3] : R.bone[3]);
  p.pset(dx + 1, y - h + 5, OL);
  for (const kx of [dx, x0 + w - 4]) {
    p.pset(kx, y - 5, R.bone[3]);
    p.pset(kx, y - 4, R.bone[1]);
  }
};

const radio: Draw = ({ canvas, p, X, Y, B, props }) => {
  // a wireless on a little table
  const wood = mat(props.wood, "dark");
  for (const x of [X + 3, X + 12]) {
    vline(p, x, Y + 6, B - 1, wood[2]);
    p.pset(x, B - 1, OL);
  }
  castShadow(p, X + 2, X + 13, Y + 6, B - 1);
  block(p, X + 2, X + 13, Y + 1, 4, 3, wood);
  radioSet(p, X + 3, Y + 3, 10, 12, props.lit === "true");
  if (props.lit === "true") glow(canvas, X + 10, Y - 5, 5, 3);
};

const radioDesk: Draw = (c) => {
  const { canvas, p, X, Y, W, props } = c;
  desk({ ...c, props: { ...props, set: "papers" } });
  const lit = props.lit === "true";
  // the set: a steel cabinet of dials, and a microphone on its stand
  const sx = X + W - 18;
  block(p, sx, sx + 14, Y - 14, 3, 13, mat("steel", "steel"));
  for (let k = 0; k < 3; k++) {
    const cx = sx + 3 + k * 4;
    p.pset(cx, Y - 6, R.bone[4]);
    p.pset(cx + 1, Y - 6, R.bone[2]);
    p.pset(cx, Y - 5, R.bone[1]);
  }
  fill(p, sx + 2, Y - 10, sx + 12, Y - 8, lit ? R.lantern[2] : R.night[2]);
  p.pset(sx + 5, Y - 9, OL);
  if (lit) glow(canvas, sx + 7, Y - 9, 6, 3);
  const mx = X + 9;
  hline(p, mx - 2, mx + 2, Y + 1, R.stone[1]);
  vline(p, mx, Y - 8, Y, R.stone[2]);
  fill(p, mx - 2, Y - 14, mx + 2, Y - 8, R.stone[3]);
  for (let y = Y - 13; y < Y - 8; y += 2) hline(p, mx - 1, mx + 1, y, R.stone[1]);
  hline(p, mx - 2, mx + 2, Y - 14, R.stone[4]);
  // headphones left on the desk
  for (let a = 0; a <= 8; a++) {
    const t = (a / 8) * Math.PI;
    p.pset(Math.round(X + 16 + Math.cos(t) * 4), Math.round(Y - 2 - Math.sin(t) * 3), OL);
  }
  fill(p, X + 11, Y - 2, X + 12, Y, R.night[2]);
  fill(p, X + 19, Y - 2, X + 20, Y, R.night[2]);
};

const microphone: Draw = ({ p, X, Y, B }) => {
  // a ribbon microphone on a floor stand, its cable trailing
  blob(p, X + 9, B - 1, 5, 1.5);
  p.line(X + 4, B - 1, X + 8, B - 4, R.stone[1]);
  p.line(X + 12, B - 1, X + 8, B - 4, R.stone[1]);
  p.line(X + 8, B - 2, X + 8, B - 4, R.stone[1]);
  vline(p, X + 8, Y - 10, B - 4, R.stone[3]);
  vline(p, X + 9, Y - 10, B - 4, R.stone[1]);
  for (let y = Y - 19; y <= Y - 10; y++)
    for (let x = X + 5; x <= X + 11; x++) {
      const d = Math.hypot((x + 0.5 - X - 8.5) / 3.5, (y + 0.5 - (Y - 14.5)) / 5);
      if (d > 1) continue;
      p.pset(x, y, d > 0.8 ? OL : y % 2 === 0 ? R.stone[2] : x < X + 8 ? R.stone[4] : R.stone[3]);
    }
  p.line(X + 9, B - 2, X + 14, B - 1, OL);
};

const mixingDesk: Draw = (c) => {
  const { canvas, p, X, Y, W, B, r, props } = c;
  const x0 = X + 1;
  const x1 = X + W - 2;
  const lit = props.lit !== "false";
  castShadow(p, x0, x1, Y + 2, B - 1);
  // the console: wooden cheeks, a sloped panel of channels, meters along the back
  block(p, x0, x1, Y - 6, 11, B - Y - 4, mat("dark", "dark"), 3, 2);
  fill(p, x0 + 2, Y - 5, x1 - 2, Y + 3, R.stone[1]);
  hline(p, x0 + 2, x1 - 2, Y - 5, R.stone[3]);
  for (let x = x0 + 3; x < x1 - 2; x += 3) {
    // a channel: knobs, then a fader
    for (const y of [Y - 3, Y - 1]) p.pset(x, y, [R.bone[3], R.shoe[1], R.denim[2], R.reed[3]][Math.floor(r() * 4)]);
    vline(p, x, Y, Y + 3, OL);
    const f = Y + Math.floor(r() * 3);
    p.pset(x, f, R.bone[4]);
  }
  for (const mx of [x0 + 3, x1 - 9]) {
    fill(p, mx, Y - 11, mx + 6, Y - 7, mat("iron", "iron")[1]);
    fill(p, mx + 1, Y - 10, mx + 5, Y - 8, lit ? R.lantern[3] : R.bone[2]);
    p.line(mx + 1, Y - 8, mx + 3, Y - 10, OL);
  }
  if (lit) glow(canvas, (x0 + x1) / 2, Y - 8, W / 2, 4);
};

const transmitter: Draw = ({ canvas, p, X, Y, W, B, r, props }) => {
  const m = mat(props.tint, "teal");
  const x0 = X + 1;
  const x1 = X + W - 2;
  const top = Y - Number(props.rise ?? 30);
  castShadow(p, x0, x1, Y - 10, B - 1);
  // cables from its top into the wall
  for (let k = 0; k < 4; k++) {
    const x = x0 + 4 + k * Math.floor((x1 - x0 - 8) / 3);
    vline(p, x, Math.max(Y - 32, top - 10), top, k % 2 ? OL : R.night[2]);
  }
  block(p, x0, x1, top, 4, B - top - 3, m, 3, 2);
  const bays = Math.max(1, Math.round((x1 - x0) / 15));
  const bw = Math.floor((x1 - x0 - 2) / bays);
  for (let b = 0; b < bays; b++) {
    const bx0 = x0 + 2 + b * bw;
    const bx1 = bx0 + bw - 2;
    // a glass panel of valves glowing faintly
    fill(p, bx0, top + 6, bx1, top + 17, R.night[0]);
    for (let x = bx0; x <= bx1; x++) p.pset(x, top + 6, m[0]);
    for (let vx = bx0 + 2; vx < bx1 - 1; vx += 4) {
      const h = 6 + Math.floor(r() * 3);
      for (let y = top + 16 - h; y <= top + 16; y++) {
        const k = y - (top + 16 - h);
        p.pset(vx, y, k === 0 ? R.fog[0] : k < 3 ? R.night[3] : R.lantern[k > h - 3 ? 1 : 0]);
        p.pset(vx + 1, y, k === 0 ? R.fog[0] : k < 3 ? R.night[2] : R.lantern[k > h - 2 ? 2 : 0]);
      }
      p.pset(vx, top + 17 - h + 1, R.fog[1]);
    }
    // two meters with their needles, knobs, a lever
    for (const mx of [bx0 + 1, bx1 - 5]) {
      fill(p, mx, top + 20, mx + 4, top + 23, R.bone[3]);
      hline(p, mx, mx + 4, top + 20, R.bone[4]);
      p.line(mx + 2, top + 23, mx + (r() < 0.5 ? 1 : 3), top + 21, OL);
    }
    for (let kx = bx0 + 1; kx < bx1; kx += 3) {
      p.pset(kx, top + 26, R.bone[2]);
      p.pset(kx, top + 27, OL);
    }
    // louvres at the foot
    for (let y = top + 31; y < B - 5; y += 2) hline(p, bx0 + 1, bx1 - 1, y, m[0]);
    vline(p, bx1 + 1, top + 5, B - 5, m[0]);
  }
  // a speaker in the middle, cloth stretched over its grille
  const sx = Math.floor((x0 + x1) / 2) - 5;
  for (let y = top + 19; y <= top + 28; y++)
    for (let x = sx; x <= sx + 10; x++) {
      const edge = x === sx || x === sx + 10 || y === top + 19 || y === top + 28;
      p.pset(x, y, edge ? OL : (x + y) % 2 ? R.stone[1] : R.stone[2]);
    }
  // its cord, lying on the floor, plugged into nothing
  const cy = B - 1;
  p.line(x1 - 3, B - 3, x1 + 2, cy + 3, OL);
  p.line(x1 + 2, cy + 3, x1 + 9, cy + 4, OL);
  p.line(x1 + 2, cy + 2, x1 + 9, cy + 3, R.night[2]);
  fill(p, x1 + 10, cy + 2, x1 + 12, cy + 4, R.stone[1]);
  p.pset(x1 + 13, cy + 2, R.stone[3]);
  p.pset(x1 + 13, cy + 4, R.stone[3]);
  // a warning plate, and a lamp lit red on it
  fill(p, x1 - 7, top + 1, x1 - 2, top + 2, R.lantern[2]);
  p.pset(x0 + 3, top + 2, R.shoe[1]);
  if (props.lit !== "false") {
    glow(canvas, (x0 + x1) / 2, top + 12, W / 2 + 4, 14);
    glow(canvas, (x0 + x1) / 2, B + 4, W / 2 + 2, 6);
  }
};

const microscope: Draw = (c) => {
  const { p, X, Y, W, props } = c;
  table({ ...c, props: { ...props, wood: props.wood ?? "pine", set: "none" } });
  const mx = X + 9;
  const ty = Y + 2;
  // the microscope: a heavy black foot, the curved arm, the stage, the brass tube and its eyepiece
  block(p, mx - 5, mx + 3, ty - 5, 3, 3, mat("iron", "iron"));
  for (let y = ty - 16; y <= ty - 5; y++) {
    p.pset(mx + 2, y, OL);
    p.pset(mx + 1, y, R.night[2]);
    p.pset(mx + 3, y, OL);
  }
  hline(p, mx - 4, mx + 1, ty - 9, R.stone[3]);
  hline(p, mx - 4, mx + 1, ty - 8, OL);
  for (let y = ty - 21; y <= ty - 10; y++) {
    p.pset(mx - 3, y, OL);
    p.pset(mx - 2, y, R.reed[4]);
    p.pset(mx - 1, y, R.reed[3]);
    p.pset(mx, y, R.reed[1]);
    p.pset(mx + 1, y, OL);
  }
  hline(p, mx - 3, mx + 1, ty - 22, OL);
  hline(p, mx - 2, mx, ty - 21, R.stone[4]);
  hline(p, mx - 3, mx + 1, ty - 14, R.reed[1]);
  // slides, a notebook open, a jar with something in it
  for (const sx of [mx + 6, mx + 9]) {
    hline(p, sx, sx + 2, ty - 3, R.fog[2]);
    p.pset(sx + 1, ty - 3, R.shoe[1]);
  }
  if (W >= 32) {
    sheet(p, X + W - 13, ty - 7, 5, 5, 0, R.bone[4]);
    sheet(p, X + W - 8, ty - 7, 5, 5, 0, R.bone[3]);
  }
  if (W >= 48) jar(p, X + W - 22, ty - 1, 5, 7, [R.marsh[0], R.marsh[2], R.marsh[3]], R.bone[3], true);
};

const bench: Draw = ({ p, X, Y, W, B, props }) => {
  const wood = mat(props.wood, "oak");
  const x0 = X + 1;
  const x1 = X + W - 2;
  blob(p, (x0 + x1) / 2 + 2, B - 1, (x1 - x0) / 2 + 1, 1.8);
  // the back's slats behind, then the seat, iron legs
  for (const y of [Y - 8, Y - 4]) {
    hline(p, x0 + 1, x1 - 1, y - 1, wood[0]);
    hline(p, x0 + 1, x1 - 1, y, wood[3]);
    hline(p, x0 + 1, x1 - 1, y + 1, wood[2]);
    hline(p, x0 + 1, x1 - 1, y + 2, wood[0]);
  }
  for (const x of [x0 + 2, x1 - 3]) {
    vline(p, x, Y - 9, B - 1, R.stone[1]);
    vline(p, x + 1, Y - 9, B - 1, OL);
  }
  block(p, x0, x1, Y + 1, 6, 3, wood);
  for (let x = x0 + 1; x < x1; x++) p.pset(x, Y + 4, wood[2]);
};

/** a church pew: a panelled back, a long seat and carved ends */
const pew: Draw = ({ p, X, Y, W, B, props, seed }) => {
  const wood = mat(props.wood, "oak");
  const x0 = X + 1;
  const x1 = X + W - 2;
  const lost = props.broken === "true" ? X + Math.floor(W * (0.35 + hash(X, Y, seed) * 0.3)) : -99;
  castShadow(p, x0, x1, Y, B - 1);
  for (let y = Y - 9; y <= B - 1; y++)
    for (let x = x0; x <= x1; x++) {
      const v = y - Y + 9;
      const panel = (x - x0) % 14;
      // the back's top rail, its panels, the seat, then the shade under it
      let c: Colour;
      if (v === 0) c = OL;
      else if (v <= 2) c = wood[v === 1 ? 4 : 3];
      else if (v <= 9)
        c = panel === 0 ? wood[1] : v === 3 || v === 9 || panel === 1 || panel === 13 ? wood[1] : wood[2];
      else if (v === 10) c = wood[0];
      else if (v <= 14) c = v === 11 ? wood[4] : (x + y * 3) % 11 === 0 ? wood[2] : wood[3];
      else if (v <= 16) c = wood[1];
      else c = OL;
      if (Math.abs(x - lost) < 5 + (hash(x, y, seed) < 0.4 ? 1 : 0) && v > 2 + (x % 3)) {
        if (v > 9) continue;
        c = R.night[1];
      }
      p.pset(x, y, c);
    }
  // the ends stand proud, each with a carved finial
  for (const x of [x0 - 1, x1 - 2]) {
    fill(p, x, Y - 11, x + 3, B - 1, wood[2]);
    vline(p, x, Y - 11, B - 1, wood[4]);
    vline(p, x + 3, Y - 11, B - 1, OL);
    hline(p, x + 1, x + 2, Y - 13, wood[4]);
    hline(p, x, x + 3, Y - 12, wood[3]);
    p.pset(x + 1, Y - 7, wood[1]);
    p.pset(x + 2, Y - 6, wood[1]);
    p.pset(x + 1, Y - 5, wood[1]);
    hline(p, x, x + 3, B - 1, OL);
  }
};

/** an altar: a linen cloth with a worked band, a cross, and two candlesticks. bare: stripped and salt-stained */
const altar: Draw = ({ canvas, p, X, Y, W, B, props, seed }) => {
  const bare = props.bare === "true";
  const x0 = X + 1;
  const x1 = X + W - 2;
  const mid = X + Math.floor(W / 2);
  castShadow(p, x0, x1, Y, B - 1);
  block(p, x0, x1, Y - 6, 7, B - Y + 4, bare ? mat("steel", "steel") : mat(props.wood, "dark"));
  if (bare) {
    // stone, with a crack down it, weed at its foot and a row of limpets
    for (let y = Y + 2, x = mid + 7; y < B - 1; y++) {
      p.pset(x, y, R.stone[0]);
      if (hash(y, 0, seed) < 0.5) x += hash(y, 1, seed) < 0.5 ? -1 : 1;
    }
    for (let x = x0 + 1; x < x1; x++) {
      const up = Math.floor(noise(x * 0.3, 0, seed) * 6);
      for (let k = 0; k < up; k++) p.pset(x, B - 2 - k, R.marsh[k === up - 1 ? 2 : 1]);
      if (hash(x, 3, seed) < 0.09) p.pset(x, Y - 3 + (x % 3), R.bone[3]);
    }
  } else {
    const cloth = R.bone;
    for (let y = Y - 5; y <= B - 3; y++)
      for (let x = x0 + 1; x <= x1 - 1; x++) {
        const hang = y > Y + 1;
        const fold = (x - x0) % 9;
        const band = y >= B - 7 && y <= B - 5;
        const diamond = band && Math.abs(((x - x0) % 6) - 3) + Math.abs(y - (B - 6)) < 2;
        p.pset(
          x,
          y,
          diamond
            ? R.lantern[2]
            : band
              ? R.shoe[0]
              : hang
                ? cloth[fold === 0 ? 1 : fold < 3 ? 2 : 3]
                : cloth[y === Y - 5 ? 4 : 3],
        );
      }
    for (let x = x0 + 1; x < x1; x += 2) p.pset(x, B - 2, cloth[2]);
    // an open book, and the candlesticks, burning
    sheet(p, mid + 8, Y - 4, 6, 4, 0, cloth[4]);
    for (const cx of [x0 + 6, x1 - 6]) {
      hline(p, cx - 2, cx + 2, Y - 2, R.reed[2]);
      vline(p, cx, Y - 9, Y - 3, R.reed[3]);
      hline(p, cx - 1, cx + 1, Y - 9, R.reed[4]);
      vline(p, cx, Y - 14, Y - 10, cloth[4]);
      flame(p, cx, Y - 15);
      glow(canvas, cx, Y - 12, 9, 7);
    }
  }
  // the cross
  const metal = bare ? R.stone : R.reed;
  vline(p, mid, Y - 18, Y - 4, metal[4]);
  vline(p, mid + 1, Y - 18, Y - 4, metal[2]);
  hline(p, mid - 3, mid + 4, Y - 14, metal[4]);
  hline(p, mid - 3, mid + 4, Y - 13, metal[2]);
  hline(p, mid - 2, mid + 3, Y - 3, metal[1]);
};

/** a grave slab let into the floor: worn smooth, its cross and its lines of lettering nearly gone */
const graveSlab: Draw = ({ g, X, Y, W, H, seed }) => {
  const x0 = X + 2;
  const x1 = X + W - 3;
  const y0 = Y + 1;
  const y1 = Y + H - 2;
  const mid = Math.floor((x0 + x1) / 2);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      const lit = x === x0 + 1 || y === y0 + 1;
      const worn = fbm(x * 0.12, y * 0.12, 2, seed) > 0.56;
      const line =
        y > y0 + 12 && y < y1 - 3 && (y - y0) % 4 === 0 && x > x0 + 2 && x < x1 - 2 && hash(x, y, seed) < 0.7;
      const cross = (x === mid && y > y0 + 2 && y < y0 + 10) || (y === y0 + 5 && Math.abs(x - mid) < 3);
      const c = edge
        ? R.stone[0]
        : (line || cross) && !(worn && line)
          ? R.stone[1]
          : lit
            ? R.stone[4]
            : worn
              ? R.stone[4]
              : R.stone[3];
      g.pset(x, y, c);
    }
  // one corner broken off
  if (hash(seed, 1, 2) < 0.6) for (let k = 0; k < 5; k++) hline(g, x1 - 5 + k, x1 - 4 + k, y1 - k, R.stone[0]);
};

/** weed and silt the sea has left on a floor, with a puddle in the middle of it */
const weed: Draw = ({ g, X, Y, W, H, seed }) => {
  for (let y = Y; y < Y + H; y++)
    for (let x = X; x < X + W; x++) {
      const d =
        Math.hypot((x - X - W / 2) / (W / 2), (y - Y - H / 2) / (H / 2)) +
        (fbm(x * 0.13, y * 0.13, 2, seed) - 0.5) * 1.1;
      if (d < 0.35) g.pset(x, y, noise(x * 0.3, y * 1.3, seed) > 0.7 ? R.water[4] : R.water[1]);
      else if (d < 0.42) g.pset(x, y, R.stone[0]);
      else if (d < 0.8 && hash(x, y, seed) < 0.18) g.pset(x, y, R.earth[1]);
    }
  for (let i = 0; i < (W * H) / 90; i++) {
    let x = X + 3 + hash(i, 1, seed) * (W - 6);
    let y = Y + 2 + hash(i, 2, seed) * (H - 4);
    const turn = hash(i, 3, seed) * 6.28;
    for (let k = 0; k < 9; k++) {
      g.pset(Math.round(x), Math.round(y), R.marsh[k % 3 === 0 ? 3 : k % 2 ? 2 : 1]);
      g.pset(Math.round(x), Math.round(y) + 1, R.marsh[0]);
      x += Math.cos(turn + Math.sin(k * 0.9));
      y += Math.sin(turn + Math.sin(k * 0.9)) * 0.6;
    }
  }
};

/** lobster pots, stacked: barrel hoops, netting and a coil of rope */
const lobsterPots: Draw = ({ p, X, Y, W, B, seed }) => {
  const one = (x0: number, base: number, w: number) => {
    for (let y = base - 10; y <= base; y++)
      for (let x = x0; x < x0 + w; x++) {
        const k = base - y;
        const round = k > 6 ? (k - 6) * 1.1 : 0;
        if (x < x0 + round || x >= x0 + w - round) continue;
        const rim = k === 0 || x < x0 + round + 1 || x >= x0 + w - round - 1 || k === 10;
        const hoop = (x - x0) % 6 === 0;
        const net = (x + y) % 3 === 0 || (x - y + 60) % 3 === 0;
        p.pset(x, y, rim ? R.wood[0] : hoop ? R.wood[3] : net ? R.reed[2] : R.night[1]);
      }
    hline(p, x0 + 1, x0 + w - 2, base - 1, R.wood[2]);
  };
  castShadow(p, X + 1, X + W - 2, Y + 4, B - 1);
  one(X + 1, B - 1, W - 2);
  if (W > 20) one(X + 6, B - 11, W - 12);
  // a rope and its float, hanging down one side
  const rx = X + W - 6 - Math.floor(hash(seed, 0, 1) * 3);
  for (let y = B - 9; y < B - 2; y++) p.pset(rx + (y % 2), y, R.bone[2]);
  fill(p, rx - 1, B - 4, rx + 2, B - 2, R.shoe[1]);
  hline(p, rx - 1, rx + 2, B - 4, R.bone[4]);
};

/** nets hung along a wall in swags, with cork floats and glass ones */
const nets: Draw = ({ g, X, Y, W }) => {
  for (let x = X + 1; x < X + W - 1; x++) {
    const swag = Math.abs(Math.sin(((x - X) / 24) * Math.PI));
    const top = Y + 6 + Math.round(swag * 3);
    const foot = Y + 14 + Math.round(swag * 9);
    for (let y = top; y <= foot; y++)
      if ((x + y) % 4 === 0 || (x - y + 400) % 4 === 0) g.pset(x, y, y > foot - 3 ? R.reed[1] : R.reed[2]);
    g.pset(x, top - 1, R.bone[2]);
    if ((x - X) % 24 === 1) fill(g, x - 1, Y + 4, x, Y + 6, R.wood[3]);
    if ((x - X) % 8 === 4) {
      fill(g, x - 1, top - 1, x + 1, top, R.wood[4]);
      g.pset(x + 1, top, R.wood[2]);
    }
  }
  for (let i = 0; i < Math.floor(W / 24); i++) {
    const cx = X + 12 + i * 24;
    const glass = i % 2 ? R.shirt : R.water.slice(2);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d < 3.6)
          g.pset(
            cx + dx,
            Y + 20 + dy,
            d > 2.7 ? R.night[1] : dx + dy < -2 ? R.fog[2] : dx + dy < 1 ? glass[2] : glass[1],
          );
      }
    g.pset(cx, Y + 16, R.bone[2]);
    g.pset(cx, Y + 15, R.bone[2]);
  }
};

/** funeral wreaths on their nails: yew and holly, with a ribbon */
const wreaths: Draw = ({ g, X, Y, W, seed }) => {
  for (let i = 0; i < Math.floor(W / 16); i++) {
    const cx = X + 8 + i * 16;
    const cy = Y + 12 + (i % 2) * 2;
    g.pset(cx, cy - 8, R.stone[4]);
    for (let dy = -7; dy <= 7; dy++)
      for (let dx = -7; dx <= 7; dx++) {
        const d = Math.hypot(dx, dy) + (hash(cx + dx, cy + dy, seed) - 0.5) * 1.6;
        if (d > 6.6 || d < 3.2) continue;
        g.pset(
          cx + dx,
          cy + dy,
          hash(cx + dx, cy + dy, seed + 1) < 0.07 ? R.shoe[1] : R.marsh[dx + dy < -3 ? 3 : dx + dy < 3 ? 2 : 1],
        );
      }
    const ribbon = i % 2 ? R.bone : R.slate;
    hline(g, cx - 2, cx + 2, cy + 5, ribbon[3]);
    for (let k = 0; k < 5; k++) {
      g.pset(cx - 1 - (k >> 1), cy + 6 + k, ribbon[2]);
      g.pset(cx + 1 + (k >> 1), cy + 6 + k, ribbon[3]);
    }
  }
};

/** the board that gives the day's hymns, three rows of numbers on cards */
const hymnBoard: Draw = ({ g, X, Y }) => {
  fill(g, X + 1, Y + 4, X + 14, Y + 25, R.wood[0]);
  fill(g, X + 2, Y + 5, X + 13, Y + 24, R.wood[2]);
  hline(g, X + 2, X + 13, Y + 5, R.wood[4]);
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 3; k++) {
      const x = X + 3 + k * 4;
      const y = Y + 8 + row * 6;
      fill(g, x, y, x + 2, y + 3, R.bone[4]);
      g.pset(x + 1, y + 1, R.night[1]);
      g.pset(x + (hash(row, k, 5) < 0.5 ? 0 : 2), y + 2, R.night[1]);
    }
};

const piano: Draw = ({ p, X, Y, W, B }) => {
  const wood = mat("dark", "dark");
  const x0 = X + 1;
  const x1 = X + W - 2;
  castShadow(p, x0, x1, Y - 4, B - 1);
  block(p, x0, x1, Y - 24, 3, B - Y + 23, wood);
  // the fretwork panel, its candle sconces, the music on the stand
  for (let y = Y - 19; y < Y - 8; y++)
    for (let x = x0 + 4; x <= x1 - 4; x++)
      p.pset(x, y, (x + y) % 4 === 0 || (x - y + 64) % 4 === 0 ? R.wood[2] : R.wood[0]);
  for (const x of [x0 + 2, x1 - 2]) {
    p.pset(x, Y - 17, R.reed[3]);
    fill(p, x, Y - 21, x, Y - 18, R.bone[4]);
  }
  sheet(p, x0 + 9, Y - 16, 7, 6, 0, R.bone[3], R.bone[0]);
  // the keys on their ledge
  block(p, x0 - 1, x1 + 1, Y - 6, 5, 3, wood);
  for (let x = x0 + 1; x <= x1 - 1; x++) {
    p.pset(x, Y - 4, R.bone[4]);
    p.pset(x, Y - 3, x % 2 ? R.bone[2] : R.bone[3]);
    if ([1, 3, 6, 8, 10].includes((x - x0) % 12) && (x - x0) % 2) p.pset(x, Y - 4, OL);
  }
  for (const x of [x0 + Math.floor(W / 2) - 3, x0 + Math.floor(W / 2) + 1]) p.pset(x, B - 2, R.reed[3]);
};

const transformer: Draw = ({ p, X, Y, W, B }) => {
  const m = mat("teal", "teal");
  const x0 = X + 1;
  const x1 = X + W - 2;
  castShadow(p, x0, x1, Y - 8, B - 1);
  // the tank with cooling fins down its front, bushings on top, a plate
  block(p, x0 + 2, x1 - 2, Y - 18, 6, B - Y + 16, m, 3, 2);
  for (let x = x0 + 4; x < x1 - 3; x += 3) {
    vline(p, x, Y - 10, B - 4, m[3]);
    vline(p, x + 1, Y - 10, B - 4, m[1]);
  }
  for (const x of [x0, x1 - 1]) fill(p, x, Y - 8, x + 1, B - 3, m[x === x0 ? 2 : 1]);
  const n = W >= 32 ? 3 : 2;
  for (let i = 0; i < n; i++) {
    const bx = x0 + 5 + Math.floor((i * (x1 - x0 - 10)) / Math.max(1, n - 1));
    for (let k = 0; k < 4; k++) {
      const y = Y - 19 - k * 3;
      hline(p, bx - 2, bx + 2, y, R.bone[1]);
      hline(p, bx - 2, bx + 2, y - 1, R.bone[3]);
      p.pset(bx - 2, y - 1, R.bone[4]);
    }
    vline(p, bx, Y - 31, Y - 30, R.stone[3]);
  }
  fill(p, x0 + 6, Y - 6, x0 + 11, Y - 3, R.lantern[2]);
  p.line(x0 + 7, Y - 4, x0 + 9, Y - 6, OL);
};

const switchgear: Draw = ({ p, X, Y, W, B, r, props }) => {
  const m = mat(props.tint, "steel");
  const x0 = X + 1;
  const x1 = X + W - 2;
  const top = Y - Number(props.rise ?? 26);
  castShadow(p, x0, x1, Y - 8, B - 1);
  block(p, x0, x1, top, 3, B - top - 2, m, 3, 2);
  for (let x = x0 + 13; x < x1 - 1; x += 14) vline(p, x, top + 3, B - 3, m[0]);
  for (let px = x0 + 2; px < x1 - 4; px += 14) {
    // a meter, lamps, a row of breakers, a lever
    fill(p, px + 1, top + 6, px + 8, top + 11, R.bone[3]);
    hline(p, px + 1, px + 8, top + 6, R.bone[4]);
    p.line(px + 4, top + 11, px + (r() < 0.5 ? 2 : 7), top + 8, OL);
    p.pset(px + 2, top + 14, R.shoe[1]);
    p.pset(px + 5, top + 14, R.marsh[3]);
    for (let x = px + 1; x < px + 10; x += 2) {
      p.pset(x, top + 18, R.night[1]);
      p.pset(x, top + 19, R.bone[2]);
    }
    vline(p, px + 9, top + 22, top + 28, R.stone[4]);
    fill(p, px + 8, top + 28, px + 10, top + 29, R.bone[3]);
    hline(p, px + 1, px + 6, top + 24, R.bone[4]);
  }
};

const railing: Draw = ({ p, X, W, Y, B }) => {
  // a steel guard rail: posts each cell, two rails, the top one striped
  for (let x = X; x < X + W; x++) {
    const stripe = Math.floor((x - X) / 3) % 2 === 0;
    p.pset(x, Y - 1, OL);
    p.pset(x, Y, stripe ? R.lantern[2] : R.night[1]);
    p.pset(x, Y + 1, stripe ? R.lantern[1] : OL);
    p.pset(x, Y + 2, OL);
    p.pset(x, Y + 6, R.stone[3]);
    p.pset(x, Y + 7, R.stone[1]);
    p.pset(x, Y + 8, OL);
    if ((x + Y) % 2) p.shade(x + 1, B - 1, 0.3);
  }
  for (let x = X + 2; x < X + W; x += 16) {
    vline(p, x, Y - 2, B - 2, R.stone[3]);
    vline(p, x + 1, Y - 2, B - 2, R.stone[1]);
    p.pset(x, B - 1, OL);
    p.pset(x + 1, B - 1, OL);
    p.shade(x + 2, B - 1, 0.4);
  }
};

/** an inner wall running down from the back wall: its top seen from above, its end facing you */
function partition(c: Ctx, spec: RoomSpec) {
  const { g, X, Y, H } = c;
  const doors = rowsOf(c.props.doors);
  const rows = H / 16;
  const tr = spec.trim;
  const x0 = X;
  const x1 = X + 15;
  let r0 = 0;
  while (r0 < rows) {
    if (doors.includes(r0)) {
      r0++;
      continue;
    }
    let r1 = r0;
    while (r1 + 1 < rows && !doors.includes(r1 + 1)) r1++;
    const reachesFront = r1 === rows - 1;
    // the wall's end face takes its last two cells, unless it runs into the front wall
    const capEnd = reachesFront ? Y + (r1 + 1) * 16 - 6 : Y + (r1 - 1) * 16;
    for (let y = Y + r0 * 16; y < capEnd; y++)
      for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1 || (y === Y + r0 * 16 && r0 > 0);
        g.pset(x, y, edge ? OL : x <= x0 + 2 ? tr[3] : x >= x1 - 2 ? tr[1] : tr[2]);
      }
    for (let y = Y + r0 * 16; y < Y + (r1 + 1) * 16; y++) {
      g.shade(x1 + 1, y, 0.45);
      if (y % 2) g.shade(x1 + 2, y, 0.3);
    }
    if (!reachesFront) {
      const face = { ...spec, x: x0, y: capEnd };
      for (let y = capEnd; y < capEnd + 32; y++)
        for (let x = x0; x <= x1; x++) g.pset(x, y, x === x0 || x === x1 ? OL : wallAt(face, x, y));
      for (let x = x0; x <= x1 + 2; x++) {
        g.shade(x, capEnd + 32, 0.45);
        if (x % 2) g.shade(x, capEnd + 33, 0.3);
      }
    }
    r0 = r1 + 1;
  }
}

// a tank sunk in the floor, seen from in front: its far wall, tiled and stained by old water lines, then its
// floor, with a run of wet planks along one lane. `level` is how full it is, 1 to 0: as it drains the water
// slides down the far wall and thins out over the floor
const basin: Draw = ({ g, X, Y, W, H, props, seed }) => {
  const level = props.level === undefined ? (props.flooded === "true" ? 1 : 0) : Number(props.level);
  const x0 = X + 2;
  const x1 = X + W - 3;
  const y0 = Y + 2;
  const y1 = Y + H - 3;
  const wall = y0 + 13;
  fill(g, X, Y, X + W - 1, Y + H - 1, R.stone[0]);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const u = x - x0;
      let c: Colour;
      if (y < wall) {
        // glazed tiles, green with weed below the tide mark
        const v = y - y0;
        const joint = v % 4 === 3 || (u + (Math.floor(v / 4) % 2) * 3) % 6 === 0;
        const weed = v > 7 + noise(u * 0.22, 0, seed) * 6;
        const mark = v === 4 && hash(u, 0, seed) < 0.8;
        c =
          v < 2
            ? R.night[1]
            : weed
              ? R.marsh[hash(x, y, seed) < 0.4 ? 1 : 0]
              : mark
                ? R.bone[1]
                : joint
                  ? R.stone[0]
                  : R.stone[hash(Math.floor(u / 6), Math.floor(v / 4), seed) < 0.25 ? 1 : 2];
      } else {
        // the floor: big wet slabs, silt gathering in drifts and puddles left behind
        const v = y - wall;
        const joint = v % 14 === 13 || (u + (Math.floor(v / 14) % 2) * 12) % 24 === 0;
        const damp = fbm(x * 0.07, y * 0.1, 2, seed + 3);
        const puddle = damp > 0.6;
        const silt = damp < 0.37;
        c =
          v < 2
            ? R.stone[0]
            : puddle
              ? damp < 0.625
                ? R.stone[0]
                : noise(x * 0.3, y * 1.4, seed) > 0.68
                  ? R.water[3]
                  : R.water[1]
              : joint
                ? R.stone[0]
                : silt
                  ? hash(x, y, seed) < 0.35
                    ? R.earth[1]
                    : R.earth[0]
                  : hash(x, y, seed + 5) < 0.05
                    ? R.stone[2]
                    : R.stone[1];
      }
      // shut in on the left, lit on the right
      if (x < x0 + 2 && y >= y0 + 2) c = R.stone[0];
      g.pset(x, y, c);
    }
  // where it drains: a pipe's mouth in the far wall, rust below it, and a grate in the floor
  const lane = X + Number(props.lane) * 16;
  const mouth = Number(props.lane) * 16 > W / 2 ? X + 22 : X + W - 26;
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -5; dx <= 5; dx++) {
      const r = Math.hypot(dx / 5.4, dy / 4.6);
      if (r <= 1) g.pset(mouth + dx, y0 + 6 + dy, r > 0.68 ? R.stone[dy < 0 ? 4 : 2] : R.night[0]);
    }
  for (let y = y0 + 11; y < wall + 7; y++)
    for (const dx of [-1, 0, 2]) if (hash(dx, y, seed) < 0.7) g.pset(mouth + dx, y, R.wood[1]);
  const gy = Math.min(y1 - 7, wall + 14);
  fill(g, mouth - 6, gy, mouth + 6, gy + 6, R.stone[0]);
  for (let x = mouth - 5; x <= mouth + 5; x++)
    if ((x - mouth) % 2) for (let y = gy + 1; y < gy + 6; y++) g.pset(x, y, y === gy + 1 ? R.stone[4] : R.stone[2]);
  // weed left lying, and limpets
  for (let i = 0; i < Math.round((W * H) / 900); i++) {
    const wx = x0 + 6 + Math.floor(hash(i, 1, seed) * (W - 18));
    const wy = wall + 5 + Math.floor(hash(i, 2, seed) * (y1 - wall - 8));
    for (let k = 0; k < 6; k++) {
      g.pset(wx + k, wy + (k % 3 === 1 ? 1 : 0), R.marsh[k % 2 ? 2 : 1]);
      if (k % 2) g.pset(wx + k, wy + 2, R.marsh[0]);
    }
    g.pset(wx - 4, wy - 3, R.bone[3]);
    g.pset(wx - 3, wy - 3, R.bone[1]);
  }
  // the planks, down from the near edge to the far one
  for (let y = Y + 1; y < Y + H - 1; y++) {
    const k = (y - Y - 1) % 5;
    for (let x = lane + 2; x <= lane + 13; x++) {
      const end = x === lane + 2 || x === lane + 13;
      const glint = k === 1 && noise(x * 0.4, y, seed + 7) > 0.62;
      g.pset(x, y, k === 4 ? R.wood[0] : end ? R.wood[1] : glint ? R.water[4] : k === 0 ? R.wood[3] : R.wood[2]);
    }
    if (y > wall) g.shade(lane + 14, y, 0.4);
  }
  // the water: down the far wall first, then thinning over the floor
  if (level > 0) {
    const line = level > 0.4 ? y0 + 3 + Math.round((1 - level) * 16) : wall;
    for (let y = line; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const deep = level > 0.4;
        const thin = fbm(x * 0.06, y * 0.09, 2, seed + 3) + level * 0.9;
        if (!deep && thin < 0.62) continue;
        const under = lane + 2 <= x && x <= lane + 13;
        // light caught on the ripples, in broken rings
        const ring = Math.abs(noise(x * 0.09, y * 0.2, seed + 13) - 0.5) < 0.035;
        const c =
          y === line
            ? R.water[4]
            : ring
              ? R.water[deep ? 3 : 4]
              : under && (y - Y) % 5 === 1
                ? R.water[2]
                : y < line + 5 || !deep
                  ? R.water[2]
                  : R.water[1];
        g.pset(x, y, c);
      }
  }
  hline(g, X + 1, X + W - 2, Y, R.stone[4]);
  hline(g, X + 1, X + W - 2, Y + 1, R.stone[2]);
  hline(g, X + 1, X + W - 2, Y + H - 1, R.stone[2]);
};

const font: Draw = ({ p, X, Y, B }) => {
  const x = X + 8;
  fill(p, x - 5, B - 3, x + 5, B - 1, R.stone[1]);
  fill(p, x - 2, Y + 3, x + 2, B - 4, R.stone[2]);
  vline(p, x - 2, Y + 3, B - 5, R.stone[4]);
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -7; dx <= 7; dx++) {
      const edge = Math.hypot(dx / 7, dy / 4);
      if (edge > 1) continue;
      const color = edge > 0.66 ? R.stone[dy < 0 ? 4 : 2] : R.water[dy < 1 ? 2 : 1];
      p.pset(x + dx, Y + dy, color);
    }
  }
  hline(p, x - 2, x + 2, Y, R.water[3]);
};

const hagstone: Draw = ({ p, X, Y, B }) => {
  const x = X + 8;
  fill(p, x - 5, Y + 6, x + 5, B - 2, R.stone[1]);
  hline(p, x - 6, x + 6, Y + 5, R.stone[3]);
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      if (Math.hypot(dx, dy) > 5.5) continue;
      const hole = Math.hypot(dx + 1, dy) < 1.8;
      p.pset(x + dx, Y - 1 + dy, hole ? R.night[0] : R.stone[dx + dy < -2 ? 4 : 2]);
    }
  }
};

const fresnel: Draw = ({ p, X, Y, W, B }) => {
  const x = X + Math.floor(W / 2);
  const center = Y - 5;
  fill(p, x - 13, B - 9, x + 13, B - 2, R.stone[1]);
  hline(p, x - 14, x + 14, B - 10, R.wood[4]);
  hline(p, x - 14, x + 14, B - 1, R.stone[0]);
  for (let dy = -17; dy <= 17; dy++) {
    for (let dx = -15; dx <= 15; dx++) {
      const radius = Math.hypot(dx / 15, dy / 17);
      if (radius > 1) continue;
      const ring = Math.floor(radius * 7);
      const lit = dx + dy < 0;
      const glass = ring % 2 === 0 ? R.water[lit ? 4 : 2] : R.fog[lit ? 2 : 0];
      const brass = radius > 0.92 || ((dx === -12 || dx === 12) && Math.abs(dy) < 12);
      const heart = radius < 0.17;
      const color = brass ? R.wood[lit ? 4 : 1] : heart ? R.lantern[3] : glass;
      p.pset(x + dx, center + dy, color);
    }
  }
  p.pset(x - 1, center - 1, R.bone[4]);
};

const DRAW: Record<Exclude<Furniture, "partition">, Draw> = {
  bed,
  table,
  chair,
  armchair,
  sofa,
  broken_chair: brokenChair,
  shelf,
  bookcase,
  shop_shelf: shopShelf,
  record_shelves: recordShelves,
  specimens,
  hearth,
  range,
  stove,
  sink,
  cupboard,
  wardrobe,
  dresser,
  desk,
  filing_cabinet: filingCabinet,
  lamp,
  candle_stand: candleStand,
  plant,
  rug,
  mat: doormat,
  papers,
  cables,
  hazard,
  cobweb,
  window: windowItem,
  picture,
  clock,
  tall_clock: tallClock,
  notice_board: noticeBoard,
  blackboard,
  coat_hooks: coatHooks,
  map: chart,
  pegboard,
  cable_tray: cableTray,
  marks,
  switch: fuseBox,
  stairs_up: stairsUp,
  stairs_down: stairsDown,
  grave_slab: graveSlab,
  weed,
  nets,
  wreaths,
  hymn_board: hymnBoard,
  pew,
  altar,
  lobster_pots: lobsterPots,
  counter,
  crate,
  barrel,
  workbench,
  radio,
  radio_desk: radioDesk,
  microphone,
  mixing_desk: mixingDesk,
  transmitter,
  microscope,
  bench,
  piano,
  transformer,
  switchgear,
  railing,
  basin,
  font,
  hagstone,
  fresnel,
};

/** a piece of furniture on its footprint (world pixels, on the grid) */
export function furniture(
  item: Furniture,
  X: number,
  Y: number,
  W: number,
  H: number,
  seed: number,
  props: Record<string, string>,
  columns: (s: string | undefined) => number[],
): Thing {
  const flat = UNDERFOOT.includes(item) && item !== "stairs_up";
  // wall pieces go first, then what's on the floor by where it stands; rugs under everything
  const base = flat ? Y - 0.5 : ON_WALL.includes(item) ? Y + 0.5 : item === "partition" ? Y + 0.25 : Y + H - 1;
  return {
    base,
    draw(canvas) {
      const ctx: Ctx = {
        canvas,
        p: canvas.pen(flat || ON_WALL.includes(item) || item === "stairs_up" ? Number.NEGATIVE_INFINITY : Y),
        g: canvas.pen(Number.NEGATIVE_INFINITY),
        X,
        Y,
        W,
        H,
        B: Y + H - 1,
        r: P.rng(seed),
        seed,
        props,
      };
      if (item === "partition") partition(ctx, roomSpec({ x: X, y: Y, w: W, h: H }, props, seed, columns));
      else DRAW[item](ctx);
    },
  };
}
