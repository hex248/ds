// paints a region of the world from its shapes, in world pixels, so maps that join paint the same
// pixels where they meet. the terrain comes first (grass, paths, water and its banks, tall grass, the
// forest floor), then everything that stands, in order of where it stands. it also works out how each
// cell of a map behaves underfoot.
//
// shapes (tiled objects on the "shapes" layer; rectangles, polygons, polylines or points):
//   forest        rectangle or polygon: packed with trees, solid
//   water         rectangle or polygon: open water with banks
//   land          rectangle or polygon: cut out of the water (an island)
//   path          polyline (property width, px, default 28) or polygon: worn earth
//   tall_grass    rectangle or polygon: wild monsters
//   reeds         rectangle or polygon: reed stems, on land or in water
//   boardwalk     rectangle: planks over water, walkable
//   ledge         polyline or rectangle along a row: hop down it
//   fence         polyline through cell centres
//   house         rectangle on the grid; properties style (home, lab, shut), door and windows (columns)
//   tree, dead_tree, lantern, signpost, rock, stump   points: what stands in that cell
//   room          rectangle: an interior, its back wall two tiles high; property doors (columns)
//   furniture     rectangle; property item (bed, table, chair, shelf, hearth, rug, plant, mat, window, clock)
//   solid, walk   rectangle: overrides how the cells behave

import {
  Canvas,
  type Colour,
  darker,
  distanceToPolyline,
  fbm,
  hash,
  insidePolygon,
  Mask,
  noise,
  type Point,
  pick,
  R,
} from "./kit.ts";
import { FURNITURE, type Furniture, furniture, furnitureBehaviour, room, VOID } from "./rooms.ts";
import {
  boardwalk,
  deadTree,
  fenceCell,
  house,
  lantern,
  ledge,
  reed,
  rock,
  sedge,
  shrub,
  signpost,
  stump,
  type Thing,
  TILE,
  tree,
} from "./things.ts";

/** how a cell behaves underfoot; the order is the game's (nk::behaviour) */
export const BEHAVIOURS = ["walk", "solid", "water", "grass", "ledge_down", "counter"] as const;
export type Behaviour = (typeof BEHAVIOURS)[number];

export const SHAPES = [
  "forest",
  "water",
  "land",
  "path",
  "tall_grass",
  "reeds",
  "boardwalk",
  "ledge",
  "fence",
  "house",
  "tree",
  "dead_tree",
  "lantern",
  "signpost",
  "rock",
  "stump",
  "room",
  "furniture",
  "solid",
  "walk",
] as const;

export interface Shape {
  kind: string;
  name: string;
  /** a polygon or rectangle, rather than a polyline or point */
  closed: boolean;
  /** world pixels */
  pts: Point[];
  x: number;
  y: number;
  w: number;
  h: number;
  props: Record<string, string>;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneInput {
  shapes: Shape[];
  /** what the maps cover, in world pixels; outside them is the border */
  maps: Rect[];
  border: "forest" | "water" | "void";
  indoor: boolean;
}

const PAD = 32;
const TREE_GRID = 12;
const HOUSES: Record<string, { roof: Colour[]; walls: Colour[]; lit: boolean }> = {
  home: { roof: R.slate, walls: R.stone, lit: true },
  lab: { roof: R.wood, walls: R.stone, lit: true },
  shut: { roof: R.slate, walls: R.stone, lit: false },
};

/** a shape's own seed, from where it is, so every map that paints it paints it alike */
const seedOf = (s: Shape) => Math.floor(hash(s.x * 7 + s.w, s.y * 13 + s.h, 99) * 1e9);
const cellOf = (s: Shape): Point => [Math.floor(s.x / TILE), Math.floor(s.y / TILE)];
const columns = (s: string | undefined) =>
  (s ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
    .map(Number);

/** an organic edge: a shape is tested a little off from each pixel, by smooth noise */
const jitter = (x: number, y: number, amp: number, seed: number, scale = 0.07): Point =>
  amp
    ? [(fbm(x * scale, y * scale, 3, seed) - 0.5) * amp * 2, (fbm(x * scale, y * scale, 3, seed + 50) - 0.5) * amp * 2]
    : [0, 0];

export class Scene {
  readonly water: Mask;
  readonly path: Mask;
  readonly tall: Mask;
  readonly forest: Mask;
  private readonly things: Thing[] = [];
  private readonly field: Rect;

  constructor(
    readonly input: SceneInput,
    readonly region: Rect,
  ) {
    const f = { x: region.x - PAD, y: region.y - PAD, w: region.w + PAD * 2, h: region.h + PAD * 2 };
    this.field = f;
    const mask = () => new Mask(f.x, f.y, f.w, f.h);
    this.water = mask();
    this.path = mask();
    this.tall = mask();
    this.forest = mask();
    for (const s of input.shapes)
      if (!(SHAPES as readonly string[]).includes(s.kind))
        throw new Error(`"${s.name}" has an unknown kind "${s.kind}"`);
    const outside = (x: number, y: number) =>
      !input.maps.some((m) => x >= m.x && y >= m.y && x < m.x + m.w && y < m.y + m.h);
    if (input.border === "forest") this.forest.fill(f.x, f.y, f.x + f.w, f.y + f.h, outside);
    if (input.border === "water") this.water.fill(f.x, f.y, f.x + f.w, f.y + f.h, outside);
    const area = (kind: string, m: Mask, amp: number, seed: number, scale = 0.07) => {
      for (const s of input.shapes.filter((s) => s.kind === kind)) {
        if (s.closed) {
          m.fill(s.x - amp, s.y - amp, s.x + s.w + amp, s.y + s.h + amp, (x, y) => {
            const [jx, jy] = jitter(x, y, amp, seed, scale);
            return insidePolygon(x + 0.5 + jx, y + 0.5 + jy, s.pts);
          });
        } else {
          const half = Number(s.props.width ?? 28) / 2;
          const pts = smooth(s.pts, 3);
          m.fill(s.x - half - amp, s.y - half - amp, s.x + s.w + half + amp, s.y + s.h + half + amp, (x, y) => {
            const [jx, jy] = jitter(x, y, amp, seed, scale);
            return distanceToPolyline(x + 0.5 + jx, y + 0.5 + jy, pts) < half;
          });
        }
      }
    };
    area("water", this.water, 4, 29);
    for (const s of input.shapes.filter((s) => s.kind === "land"))
      this.water.fill(
        s.x - 4,
        s.y - 4,
        s.x + s.w + 4,
        s.y + s.h + 4,
        (x, y) => {
          const [jx, jy] = jitter(x, y, 4, 31);
          return insidePolygon(x + 0.5 + jx, y + 0.5 + jy, s.pts);
        },
        0,
      );
    area("path", this.path, 4, 23, 0.05);
    area("tall_grass", this.tall, 9, 41, 0.06);
    area("forest", this.forest, 0, 0);
    this._gatherThings();
  }

  private _gatherThings() {
    const { input, field: f, things } = this;
    for (const s of input.shapes) {
      const seed = seedOf(s);
      const [cx, cy] = cellOf(s);
      switch (s.kind) {
        case "tree":
          things.push(tree(cx * TILE + 8, cy * TILE + 13, seed));
          break;
        case "dead_tree":
          things.push(deadTree(cx * TILE + 7, cy * TILE + 13, seed));
          break;
        case "lantern":
          things.push(lantern(cx, cy));
          break;
        case "signpost":
          things.push(signpost(cx, cy, seed));
          break;
        case "rock":
          things.push(rock(cx, cy, seed));
          break;
        case "stump":
          things.push(stump(cx, cy, seed));
          break;
        case "house": {
          const style = HOUSES[s.props.style ?? "home"];
          if (!style) throw new Error(`house "${s.name}" has an unknown style "${s.props.style}"`);
          things.push(
            house({
              x: s.x,
              y: s.y,
              w: s.w,
              h: s.h,
              door: Number(s.props.door ?? 1),
              windows: columns(s.props.windows),
              ...style,
              seed,
            }),
          );
          break;
        }
        case "fence": {
          const cells = fenceCells(s);
          const has = (x: number, y: number) => cells.some(([a, b]) => a === x && b === y);
          for (const [x, y] of cells)
            things.push(fenceCell(x, y, has(x, y - 1), has(x + 1, y), has(x, y + 1), has(x - 1, y), seed));
          break;
        }
        case "boardwalk":
          things.push(boardwalk(s.x, s.y, s.w, s.h, seed));
          break;
        case "ledge": {
          const [x0, x1, row] = ledgeCells(s);
          things.push(ledge(x0, x1, row, seed));
          break;
        }
        case "reeds":
          for (let y = Math.floor(s.y); y < s.y + s.h; y += 3)
            for (let x = Math.floor(s.x); x < s.x + s.w; x += 3) {
              const px = x + Math.floor(hash(x, y, seed) * 3);
              const py = y + Math.floor(hash(x, y, seed + 1) * 3);
              if (hash(x, y, seed + 2) < 0.45 && insidePolygon(px + 0.5, py + 0.5, s.pts))
                things.push(reed(px, py, Math.floor(hash(px, py, seed + 3) * 1e9)));
            }
          break;
        case "room":
          things.push(room({ x: s.x, y: s.y, w: s.w, h: s.h, doors: columns(s.props.doors), seed }));
          break;
        case "furniture": {
          const item = s.props.item as Furniture;
          if (!FURNITURE.includes(item)) throw new Error(`furniture "${s.name}" has an unknown item "${s.props.item}"`);
          things.push(furniture(item, s.x, s.y, s.w, s.h, seed));
          break;
        }
      }
    }
    // the forest: a tree on a jittered grid wherever its trunk lands in the forest. along its bottom
    // edge a trunk may stand a little into the open row below, which breaks up the line; anyone in
    // that row stands lower, so in front of it, as they should
    const g0x = Math.floor(f.x / TREE_GRID);
    const g0y = Math.floor(f.y / TREE_GRID);
    for (let gy = g0y; gy * TREE_GRID < f.y + f.h; gy++)
      for (let gx = g0x; gx * TREE_GRID < f.x + f.w; gx++) {
        const x = gx * TREE_GRID + 2 + Math.floor(hash(gx, gy, 5) * 8);
        const y = gy * TREE_GRID + 2 + Math.floor(hash(gx, gy, 6) * 8);
        const inside = this.forest.at(x, y) || (this.forest.at(x, y - 5) && y % TILE < 5);
        if (inside && !this.water.at(x, y) && !this.path.at(x, y))
          things.push(tree(x, y, Math.floor(hash(gx, gy, 7) * 1e9)));
      }
    // undergrowth where the forest meets the open: low shrubs, in front of the edge trees
    const edge = invert(this.forest).distance(4);
    const inner = this.forest.distance(6);
    for (let gy = Math.floor(f.y / 6); gy * 6 < f.y + f.h; gy++)
      for (let gx = Math.floor(f.x / 6); gx * 6 < f.x + f.w; gx++) {
        const x = gx * 6 + Math.floor(hash(gx, gy, 71) * 6);
        const y = gy * 6 + Math.floor(hash(gx, gy, 72) * 6);
        const near = this.forest.at(x, y) ? inner.at(x, y) <= 5 : edge.at(x, y) <= 2;
        if (!near || hash(gx, gy, 73) > 0.55 || this.water.at(x, y) || this.path.at(x, y) || this.tall.at(x, y))
          continue;
        things.push(shrub(x, y, Math.floor(hash(gx, gy, 74) * 1e9)));
      }
    // tall grass: four rows of sedge a cell, packed so the bed barely shows; the front row, on the
    // cell's bottom edge, is over whoever stands in it too. a fringe of short sedge softens its edge.
    const fringe = invert(this.tall).distance(4);
    const t0x = Math.floor(f.x / 5);
    const t0y = Math.floor(f.y / TILE);
    for (let row = t0y; row * TILE < f.y + f.h; row++)
      for (const [k, dy] of [3, 7, 11, 15].entries())
        for (let col = t0x; col * 5 < f.x + f.w; col++) {
          const id = row * 4 + k;
          const front = k === 3;
          const x = col * 5 + (k % 2 ? 2 : 0) + Math.round((hash(col, id, 43) - 0.5) * 3);
          const base = row * TILE + dy - (front ? 0 : Math.floor(hash(col, id, 46) * 2));
          const inside = this.tall.at(x, base);
          if (!inside && (front || fringe.at(x, base) > 3 || hash(col, id, 48) < 0.5)) continue;
          if (inside && hash(col, id, 47) < (front ? 0.04 : 0.1)) continue;
          if (!inside && (this.path.at(x, base) || this.water.at(x, base))) continue;
          const height = inside ? 6 + Math.floor(hash(col, id, 44) * 4) : 3 + Math.floor(hash(col, id, 44) * 2);
          things.push(sedge(x, base, height, Math.floor(hash(col, id, 45) * 1e9), inside && front));
        }
  }

  paint(): Canvas {
    const { region: g, input } = this;
    const canvas = new Canvas(g.x, g.y, g.w, g.h);
    if (input.indoor) canvas.ground.fill(VOID);
    else this._terrain(canvas);
    for (const t of [...this.things].sort((a, b) => a.base - b.base)) t.draw(canvas);
    return canvas;
  }

  private _terrain(canvas: Canvas) {
    const { region: g, water, path, tall, forest } = this;
    const deep = water.distance(24);
    const up = water.runUp(4);
    const land = invert(water).distance(8);
    const inPath = path.distance(10);
    const outPath = invert(path).distance(6);
    const outForest = invert(forest).distance(16);
    const inForest = forest.distance(8);
    const grass = (x: number, y: number) =>
      pick(
        R.marsh.slice(1, 4),
        0.48 + (fbm(x * 0.035, y * 0.035, 3, 17) - 0.5) * 1.3 + (fbm(x * 0.15, y * 0.15, 2, 19) - 0.5) * 0.16,
        x,
        y,
      );
    for (let y = g.y; y < g.y + g.h; y++)
      for (let x = g.x; x < g.x + g.w; x++) {
        let c: Colour;
        if (water.at(x, y)) {
          const run = up(x, y);
          const d = deep.at(x, y);
          if (run === 1 && !water.at(x, y - 1)) c = R.earth[1];
          else if (run === 2) c = R.water[4];
          else {
            const m = fbm(x * 0.012, y * 0.07, 2, 9);
            let level = m + (d < 6 ? 0.08 : 0) > 0.56 ? 2 : m > 0.42 ? 1 : 0;
            if (d > 14 && fbm(x * 0.03, y * 0.05, 2, 10) < 0.5) level = Math.max(0, level - 1);
            const ripple = noise(x * 0.25, y * 1.6, 11) > 0.8 && noise(x * 0.05, y * 0.4, 13) > 0.45;
            c = ripple ? R.water[Math.min(4, level + 2)] : R.water[1 + level];
          }
        } else if (land.at(x, y) <= 1.5) c = R.earth[1];
        else if (land.at(x, y) <= 2.5) c = hash(x, y, 3) < 0.5 ? R.earth[1] : R.marsh[1];
        else if (path.at(x, y)) {
          // packed earth, worn paler down the middle, a darker rim, grass creeping in at the edges
          const di = inPath.at(x, y);
          const v = 0.36 + (fbm(x * 0.035, y * 0.035, 3, 7) - 0.5) * 0.5 + (Math.min(di, 10) / 10) * 0.22;
          if ((di < 1.2 && hash(x, y, 31) < 0.35) || (di < 2.5 && hash(x, y, 32) < 0.1)) c = R.marsh[2];
          else if (hash(x, y, 5) < 0.012) c = R.earth[1];
          else if (hash(x + 1, y + 1, 5) < 0.012) c = R.earth[4];
          else if (di < 1.6) c = (x + y) % 2 ? R.earth[2] : R.earth[1];
          else c = pick(R.earth.slice(2, 5), v, x, y);
        } else if (tall.at(x, y))
          c = pick(R.marsh.slice(0, 3), 0.35 + (fbm(x * 0.12, y * 0.12, 2, 41) - 0.5) * 0.6, x, y);
        else {
          c = grass(x, y);
          if (forest.at(x, y)) {
            const d = inForest.at(x, y);
            c = darker(c, d > 4 || (d > 2 && (x + y) % 2 === 0) ? 0.55 : 0.3);
          } else {
            const near = outForest.at(x, y);
            if (near < 6 || (near < 11 && (x + y) % 2 === 0)) c = darker(c, 0.25);
          }
        }
        canvas.set(x, y, c);
      }
    // small things on open grass: tufts, pale flowers, stones, and toadstools near the trees
    const open = (x: number, y: number) =>
      !water.at(x, y) &&
      !path.at(x, y) &&
      !tall.at(x, y) &&
      !forest.at(x, y) &&
      land.at(x, y) > 4 &&
      outPath.at(x, y) > 3;
    for (let y = g.y; y < g.y + g.h; y++)
      for (let x = g.x; x < g.x + g.w; x++) {
        if (!open(x, y) || !open(x, y + 2)) continue;
        const r = hash(x, y, 3);
        const near = outForest.at(x, y);
        if (r < 0.004) {
          canvas.set(x, y + 1, R.marsh[1]);
          canvas.set(x, y, R.marsh[4]);
          if (hash(x, y, 4) < 0.5) canvas.set(x + 1, y, R.marsh[3]);
        } else if (r < 0.007 && fbm(x * 0.025, y * 0.025, 2, 77) > 0.66) {
          canvas.set(x, y + 1, R.marsh[1]);
          canvas.set(x, y, R.bone[4]);
          canvas.set(x - 1, y, R.bone[2]);
          canvas.set(x + 1, y, R.bone[3]);
          canvas.set(x, y - 1, R.bone[3]);
        } else if (r >= 0.007 && r < 0.0072) {
          canvas.set(x, y, R.stone[3]);
          canvas.set(x + 1, y, R.stone[2]);
          canvas.set(x, y + 1, R.stone[1]);
          canvas.set(x + 1, y + 1, R.stone[1]);
          canvas.shade(x, y + 2, 0.4);
          canvas.shade(x + 1, y + 2, 0.4);
        } else if (r >= 0.0072 && r < 0.008 && near > 2 && near < 14) {
          canvas.set(x, y + 1, R.bone[1]);
          canvas.set(x, y, R.bone[3]);
          canvas.set(x + 1, y, R.earth[3]);
          canvas.set(x - 1, y, R.bone[2]);
        }
      }
    // lily pads, dark and still, out from the banks
    for (let gy = Math.floor(g.y / 9); gy * 9 < g.y + g.h; gy++)
      for (let gx = Math.floor(g.x / 9); gx * 9 < g.x + g.w; gx++) {
        if (hash(gx, gy, 61) > 0.1) continue;
        const cx = gx * 9 + 2 + Math.floor(hash(gx, gy, 62) * 5);
        const cy = gy * 9 + 2 + Math.floor(hash(gx, gy, 63) * 5);
        const d = deep.at(cx, cy);
        if (d < 4 || d > 12 || up(cx, cy) < 4) continue;
        for (let y = -2; y <= 2; y++)
          for (let x = -3; x <= 3; x++) {
            const e = (x / 3.4) ** 2 + (y / 2.2) ** 2;
            if (e > 1 || (x > 0 && y === 0)) continue;
            canvas.set(cx + x, cy + y, e > 0.6 ? R.marsh[0] : y < 0 ? R.marsh[2] : R.marsh[1]);
          }
      }
  }

  /** how each cell of a map (world pixels, on the grid) behaves underfoot, row by row */
  behaviours(map: Rect): Behaviour[] {
    const { input } = this;
    const W = map.w / TILE;
    const H = map.h / TILE;
    const ox = map.x / TILE;
    const oy = map.y / TILE;
    const out: Behaviour[] = [];
    for (let cy = 0; cy < H; cy++)
      for (let cx = 0; cx < W; cx++) {
        const px = map.x + cx * TILE;
        const py = map.y + cy * TILE;
        let b: Behaviour = input.indoor ? "solid" : "walk";
        if (!input.indoor) {
          if (this.forest.coverage(px, py, TILE, TILE) >= 0.5) b = "solid";
          else if (this.water.coverage(px, py, TILE, TILE) >= 0.5) b = "water";
          else if (this.tall.coverage(px, py, TILE, TILE) >= 0.5) b = "grass";
        }
        out.push(b);
      }
    const set = (x: number, y: number, b: Behaviour) => {
      const cx = x - ox;
      const cy = y - oy;
      if (cx >= 0 && cy >= 0 && cx < W && cy < H) out[cy * W + cx] = b;
    };
    const rect = (s: Shape, fn: (x: number, y: number) => Behaviour | null) => {
      for (let y = Math.floor(s.y / TILE); y < Math.ceil((s.y + s.h) / TILE); y++)
        for (let x = Math.floor(s.x / TILE); x < Math.ceil((s.x + s.w) / TILE); x++) {
          const b = fn(x, y);
          if (b) set(x, y, b);
        }
    };
    const order = ["room", "boardwalk", "house", "fence", "furniture", "ledge"];
    const ranked = [...input.shapes].sort(
      (a, b) => (order.indexOf(a.kind) + 1 || 99) - (order.indexOf(b.kind) + 1 || 99),
    );
    for (const s of ranked) {
      const [cx, cy] = cellOf(s);
      switch (s.kind) {
        case "tree":
        case "dead_tree":
        case "lantern":
        case "signpost":
        case "rock":
        case "stump":
          set(cx, cy, "solid");
          break;
        case "house":
          rect(s, () => "solid");
          break;
        case "boardwalk":
          rect(s, () => "walk");
          break;
        case "fence":
          for (const [x, y] of fenceCells(s)) set(x, y, "solid");
          break;
        case "ledge": {
          const [x0, x1, row] = ledgeCells(s);
          for (let x = x0; x <= x1; x++) set(x, row, "ledge_down");
          break;
        }
        case "room": {
          const top = Math.floor(s.y / TILE);
          const bottom = Math.ceil((s.y + s.h) / TILE) - 1;
          const left = Math.floor(s.x / TILE);
          const doors = columns(s.props.doors);
          rect(s, (x, y) => (y < top + 2 || (y === bottom && !doors.includes(x - left)) ? "solid" : "walk"));
          break;
        }
        case "furniture":
          rect(s, () => furnitureBehaviour(s.props.item as Furniture));
          break;
      }
    }
    for (const s of input.shapes) if (s.kind === "solid" || s.kind === "walk") rect(s, () => s.kind as Behaviour);
    return out;
  }
}

/** a polyline with its corners rounded off (chaikin's cutting), keeping its ends */
function smooth(pts: Point[], rounds: number): Point[] {
  let out = pts;
  for (let r = 0; r < rounds; r++) {
    const next: Point[] = [out[0]];
    for (let i = 0; i + 1 < out.length; i++) {
      const [ax, ay] = out[i];
      const [bx, by] = out[i + 1];
      if (i > 0) next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]);
      if (i + 2 < out.length) next.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(out[out.length - 1]);
    out = next;
  }
  return out;
}

function invert(m: Mask) {
  const out = new Mask(m.x0, m.y0, m.w, m.h);
  for (let i = 0; i < m.px.length; i++) out.px[i] = m.px[i] ? 0 : 1;
  return out;
}

/** the cells a fence's polyline passes through, its points snapped to cell centres */
function fenceCells(s: Shape): Point[] {
  const cells: Point[] = [];
  const add = (x: number, y: number) => {
    if (!cells.some(([a, b]) => a === x && b === y)) cells.push([x, y]);
  };
  const pts = s.pts.map(([x, y]) => [Math.floor(x / TILE), Math.floor(y / TILE)] as Point);
  if (pts.length === 1) add(...pts[0]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    if (ax !== bx && ay !== by) throw new Error(`fence "${s.name}" bends diagonally: keep its runs straight`);
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let k = 0; k <= n; k++) add(ax + Math.sign(bx - ax) * k, ay + Math.sign(by - ay) * k);
  }
  return cells;
}

/** a ledge's first and last columns and its row */
function ledgeCells(s: Shape): [number, number, number] {
  const row = Math.floor((s.closed ? s.y : s.pts[0][1]) / TILE);
  const x0 = Math.floor(s.x / TILE);
  const x1 = Math.ceil((s.x + Math.max(s.w, 1)) / TILE) - 1;
  return [x0, x1, row];
}
