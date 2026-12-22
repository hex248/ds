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
//   tall_grass    rectangle or polygon: wild monsters; property kind heather (on the heath)
//   heath         rectangle or polygon: heather and bracken moor, walkable
//   bog           rectangle or polygon: dark peat water (water underfoot), wet ground round it;
//                 property pool: a pool in cut-over peat or cotton grass
//   peat          rectangle or polygon: cut-over peat ground, cut out of the bog's water
//   cotton_grass  rectangle or polygon: wet ground in the bog, white tufts: the map's pool monsters
//   sunken        polyline through cell centres, straight runs: planks a hand under the bog, walkable
//   sand          rectangle or polygon: grey sand, wet where it meets the sea
//   sea           rectangle or polygon: open water with surf along its edge (water underfoot)
//   dune_grass    rectangle or polygon: marram grass on the sand: wild monsters, like tall grass
//   rock_pool     rectangle or polygon: a rocky shelf full of pools: the map's pool monsters
//   gravel        rectangle or polygon: loose grey stones
//   pines         rectangle or polygon: a forest of coastal pines
//   cliff         rectangle: a rock face (solid); property lip (grass or sand)
//   steps         rectangle: stone steps set into a bank or a cliff, walkable
//   bank          rectangle: a grassy bank broken by gritstone outcrops (solid)
//   wreck         rectangle: the beached boat (solid)
//   lighthouse    rectangle: its footprint (solid); properties door (column) and height (px)
//   radio_tower   rectangle: its footprint (solid); property height (px)
//   wire          polyline through cell centres: a pole at each point (solid), wires between
//   reeds         rectangle or polygon: reed stems, on land or in water
//   boardwalk     rectangle: planks over water, walkable; property kind bog: a plank-wide walkway
//   bridge        rectangle: a timber bridge, old planks and new, railed on both sides, walkable
//   ledge         polyline or rectangle along a row: hop down it; property kind peat (a cut peat bank)
//   fence         polyline through cell centres
//   hedge         polyline through cell centres, straight runs: a laid hedge (solid)
//   wall          polyline through cell centres, straight runs: a dry-stone wall (solid)
//   gate          point: a field gate's posts in a gap in a hedge. in a hedge running down the map,
//                 property leaf ("dx,dy", a cell diagonally beside the gap, from it): the gate swung back
//                 open there, against the hedge (solid); property hedge "across" for a hedge running across
//                 the map, and shut "true": the gate closed across the gap (solid)
//   house         rectangle on the grid; properties style (home, lab, shut, shop, substation, station, chapel,
//                 pumphouse),
//                 door and windows (columns)
//   tree, dead_tree, pine, lantern, signpost, rock, stump, gorse, yew, standing_stone, turf, gravestone,
//   oak           points: what stands in that cell (turf: a stack of drying peat; oak: a hedgerow oak)
//   room          rectangle: an interior, its back wall two tiles high (rooms.ts). properties: doors (columns
//                 on its front edge), openings (columns where a doorway goes through the back wall to a room
//                 behind; author that room first, its front row under this one's wall), windows (columns),
//                 wall (plaster, wallpaper, panelling, stone, brick, concrete, tile), wall_tint, paper
//                 (wallpaper's pattern: stripe, sprig, damask, trellis), dado (none, panelling, tile, paint)
//                 and dado_tint, floor (boards, flagstones, tiles, checker, linoleum, carpet, concrete),
//                 floor_tint (for boards a wood: oak, pine, grey, dark), trim (the skirting's wood), damp
//                 (0 to 1: stains, rising damp, peeling). tints: bone, stone, slate, wood, earth, marsh, reed,
//                 water, fog, night, green, blue, red, wine, cream, teal, mustard, plum
//   furniture     rectangle: its footprint in cells; property item (furniture.ts FURNITURE), drawn upward
//                 from it in the 3/4 view. on the floor: bed, table, chair, armchair, sofa, broken_chair,
//                 shelf, bookcase, shop_shelf, record_shelves, specimens, hearth, range, stove, sink,
//                 cupboard, wardrobe, dresser, desk, filing_cabinet, lamp, plant, counter, crate, barrel,
//                 workbench, radio, radio_desk, microphone, mixing_desk, transmitter, microscope, bench,
//                 piano, transformer, switchgear, railing, switch (a fuse box); walked over: rug, mat,
//                 papers, cables, hazard, stairs_up, stairs_down (a warp on its cell); on the back wall,
//                 leaving its cells as they are: window, picture, clock, notice_board, map, pegboard,
//                 cable_tray, marks, cobweb; partition (an inner wall down a column, property doors: rows).
//                 tables, counters, desks, the workbench, the consoles and the microscope bench are
//                 counters. per item: wood, tint, set (what's on a table, desk or counter), facing, kind
//                 (plant, rug, picture, crate), lit, view, curtains, crooked, stack, open, patch, cloth,
//                 pot, corner, rise
//   solid, walk, encounter   rectangle: overrides how the cells behave; encounter uses grass or, with table: pool, pools

import { cliff, lighthouse, marram, pine, wreck } from "./coast.ts";
import { FURNITURE, type Furniture, furniture, furnitureCell } from "./furniture.ts";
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
import {
  bank,
  bridge,
  cottonGrass,
  fishingRod,
  fossil,
  gate,
  gorse,
  gravestone,
  heather,
  hedgeCell,
  oak,
  standingStone,
  steps,
  sunken,
  turfStack,
  walkway,
  wallCell,
  yew,
} from "./moor.ts";
import { room, roomSpec, VOID } from "./rooms.ts";
import {
  birch,
  boardwalk,
  bush,
  deadTree,
  fenceCell,
  fir,
  HOUSE_STYLES,
  type HouseStyle,
  house,
  lantern,
  ledge,
  reed,
  rock,
  shrub,
  signpost,
  stump,
  type Thing,
  TILE,
  tree,
  tussock,
} from "./things.ts";
import { pole, radioTower, wires } from "./town.ts";

/** how a cell behaves underfoot; the order is the game's (nk::behaviour). meadow is grass you wade in */
export const BEHAVIOURS = [
  "walk",
  "solid",
  "water",
  "grass",
  "ledge_down",
  "counter",
  "pool",
  "slide",
  "meadow",
] as const;
export type Behaviour = (typeof BEHAVIOURS)[number];

export const SHAPES = [
  "forest",
  "water",
  "land",
  "path",
  "tall_grass",
  "heath",
  "bog",
  "peat",
  "cotton_grass",
  "sunken",
  "sand",
  "sea",
  "dune_grass",
  "rock_pool",
  "fossil",
  "fishing_rod",
  "gravel",
  "pines",
  "cliff",
  "steps",
  "bank",
  "wreck",
  "lighthouse",
  "pine",
  "radio_tower",
  "wire",
  "reeds",
  "boardwalk",
  "bridge",
  "ledge",
  "fence",
  "hedge",
  "wall",
  "gate",
  "house",
  "tree",
  "dead_tree",
  "lantern",
  "signpost",
  "rock",
  "stump",
  "gorse",
  "yew",
  "standing_stone",
  "turf",
  "gravestone",
  "oak",
  "room",
  "furniture",
  "solid",
  "walk",
  "encounter",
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
/** grey sand, damp to dry */
const SAND = [R.stone[2], R.stone[3], R.stone[4]];
const TREE_GRID = 12;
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
  /** where the forest's trees stand: it thins out raggedly at its edge, into bushes that are still solid */
  readonly woods: Mask;
  readonly sand: Mask;
  readonly sea: Mask;
  readonly dune: Mask;
  readonly pool: Mask;
  readonly gravel: Mask;
  readonly pines: Mask;
  readonly heath: Mask;
  readonly heather: Mask;
  readonly bog: Mask;
  readonly peat: Mask;
  readonly cotton: Mask;
  /** the bog's open water */
  readonly bogWater: Mask;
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
    this.sand = mask();
    this.sea = mask();
    this.dune = mask();
    this.pool = mask();
    this.gravel = mask();
    this.pines = mask();
    this.heath = mask();
    this.heather = mask();
    this.bog = mask();
    this.peat = mask();
    this.cotton = mask();
    for (const s of input.shapes)
      if (!(SHAPES as readonly string[]).includes(s.kind))
        throw new Error(`"${s.name}" has an unknown kind "${s.kind}"`);
    const outside = (x: number, y: number) =>
      !input.maps.some((m) => x >= m.x && y >= m.y && x < m.x + m.w && y < m.y + m.h);
    if (input.border === "forest") this.forest.fill(f.x, f.y, f.x + f.w, f.y + f.h, outside);
    if (input.border === "water") this.water.fill(f.x, f.y, f.x + f.w, f.y + f.h, outside);
    const area = (
      kind: string,
      m: Mask,
      amp: number,
      seed: number,
      scale = 0.07,
      value = 1,
      only = (_: Shape) => true,
    ) => {
      for (const s of input.shapes.filter((s) => s.kind === kind && only(s))) {
        if (s.closed) {
          m.fill(
            s.x - amp,
            s.y - amp,
            s.x + s.w + amp,
            s.y + s.h + amp,
            (x, y) => {
              const [jx, jy] = jitter(x, y, amp, seed, scale);
              return insidePolygon(x + 0.5 + jx, y + 0.5 + jy, s.pts);
            },
            value,
          );
        } else {
          const half = Number(s.props.width ?? 28) / 2;
          // a worn path is trodden wider in some places than others
          const wear = kind === "path" ? half * 0.28 : 0;
          const pts = smooth(s.pts, 3);
          m.fill(
            s.x - half - wear - amp,
            s.y - half - wear - amp,
            s.x + s.w + half + wear + amp,
            s.y + s.h + half + wear + amp,
            (x, y) => {
              const [jx, jy] = jitter(x, y, amp, seed, scale);
              return (
                distanceToPolyline(x + 0.5 + jx, y + 0.5 + jy, pts) <
                half + (noise(x * 0.022, y * 0.022, 25) - 0.5) * 2 * wear
              );
            },
            value,
          );
        }
      }
    };
    area("water", this.water, 4, 29);
    // the bog is water too, peat-dark; cut-over peat and the cotton grass's wet ground are cut out of it
    // the bog is water too, peat-dark; cut-over peat and the cotton grass's wet ground are cut out of it,
    // and a bog shape with property pool is a pool in them
    const isPool = (s: Shape) => s.props.pool === "true";
    area("bog", this.water, 5, 107, 0.06, 1, (s) => !isPool(s));
    area("bog", this.bog, 5, 107, 0.06, 1, (s) => !isPool(s));
    for (const [kind, m, amp] of [
      ["peat", this.peat, 4],
      ["cotton_grass", this.cotton, 7],
    ] as const) {
      area(kind, m, amp, 109, 0.09);
      area(kind, this.water, amp, 109, 0.09, 0);
    }
    area("bog", this.water, 4, 113, 0.09, 1, isPool);
    area("bog", this.bog, 4, 113, 0.09, 1, isPool);
    area("bog", this.peat, 4, 113, 0.09, 0, isPool);
    area("bog", this.cotton, 4, 113, 0.09, 0, isPool);
    // the sea's edge wanders more, and long, like a tide line
    area("sea", this.sea, 5, 37, 0.05);
    area("sea", this.water, 5, 37, 0.05);
    for (const s of input.shapes.filter((s) => s.kind === "land")) {
      for (const mask of [this.water, this.sea]) {
        mask.fill(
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
      }
    }
    area("path", this.path, 4, 23, 0.05);
    area("tall_grass", this.tall, 9, 41, 0.06);
    area("tall_grass", this.heather, 9, 41, 0.06, 1, (s) => s.props.kind === "heather");
    area("heath", this.heath, 10, 101, 0.05);
    area("forest", this.forest, 0, 0);
    area("pines", this.pines, 0, 0);
    area("pines", this.forest, 0, 0);
    this.woods = mask();
    const deepIn = this.forest.distance(16);
    this.woods.fill(f.x, f.y, f.x + f.w, f.y + f.h, (x, y) => {
      const d = deepIn.at(x, y);
      return d > 0 && (d >= 14 || d > (fbm(x * 0.05, y * 0.05, 2, 27) - 0.36) * 50);
    });
    area("sand", this.sand, 6, 53, 0.05);
    area("dune_grass", this.dune, 8, 59, 0.06);
    area("rock_pool", this.pool, 5, 61, 0.08);
    area("gravel", this.gravel, 3, 67, 0.08);
    this.bogWater = mask();
    for (let i = 0; i < this.bogWater.px.length; i++) this.bogWater.px[i] = this.water.px[i] & this.bog.px[i];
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
        case "pine":
          things.push(pine(cx * TILE + 7, cy * TILE + 13, seed));
          break;
        case "cliff":
          things.push(
            cliff(s.x, s.y, s.w, s.h, seed, s.props.lip === "sand" ? R.stone.slice(2, 6) : R.marsh.slice(1, 5)),
          );
          break;
        case "wreck":
          things.push(wreck(s.x, s.y, s.w, s.h, seed));
          break;
        case "radio_tower":
          things.push(radioTower(s.x, s.y, s.w, s.h, Number(s.props.height ?? 170)));
          break;
        case "wire": {
          const poles = s.pts.map(([x, y]) => [Math.floor(x / TILE), Math.floor(y / TILE)] as [number, number]);
          poles.forEach((p, i) => {
            things.push(pole(p[0], p[1], seed + i));
            if (i > 0) things.push(wires(poles[i - 1], p));
          });
          break;
        }
        case "lighthouse":
          things.push(lighthouse(s.x, s.y, s.w, s.h, Number(s.props.height ?? 112), Number(s.props.door ?? 1)));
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
        case "fossil":
          things.push(fossil(cx, cy));
          break;
        case "fishing_rod":
          things.push(fishingRod(cx, cy));
          break;
        case "stump":
          things.push(stump(cx, cy, seed));
          break;
        case "gorse":
          things.push(gorse(cx, cy, seed));
          break;
        case "yew":
          things.push(yew(cx * TILE + 8, cy * TILE + 13, seed));
          break;
        case "standing_stone":
          things.push(standingStone(cx, cy, seed));
          break;
        case "turf":
          things.push(turfStack(cx, cy, seed));
          break;
        case "gate":
          things.push(
            gate(cx, cy, { leaf: leafOf(s), across: s.props.hedge === "across", shut: s.props.shut === "true" }, seed),
          );
          break;
        case "bank":
          things.push(bank(s.x, s.y, s.w, s.h, seed));
          break;
        case "gravestone":
          things.push(gravestone(cx, cy, seed));
          break;
        case "oak":
          things.push(oak(cx * TILE + 8, cy * TILE + 13, seed));
          break;
        case "bridge":
          things.push(bridge(s.x, s.y, s.w, s.h, seed));
          break;
        case "steps":
          things.push(steps(s.x, s.y, s.w, s.h, seed));
          break;
        case "sunken": {
          const cells = lineCells(s);
          const has = (x: number, y: number) => cells.some(([a, b]) => a === x && b === y);
          for (const [x, y] of cells) things.push(sunken(x, y, has(x, y - 1) || has(x, y + 1), seed));
          break;
        }
        case "house": {
          const style = (s.props.style ?? "home") as HouseStyle;
          if (!HOUSE_STYLES.includes(style))
            throw new Error(`house "${s.name}" has an unknown style "${s.props.style}"`);
          things.push(
            house({
              x: s.x,
              y: s.y,
              w: s.w,
              h: s.h,
              style,
              door: Number(s.props.door ?? 1),
              windows: columns(s.props.windows),
              seed,
              name: s.name,
            }),
          );
          break;
        }
        case "fence": {
          const cells = lineCells(s);
          const has = (x: number, y: number) => cells.some(([a, b]) => a === x && b === y);
          for (const [x, y] of cells)
            things.push(fenceCell(x, y, has(x, y - 1), has(x + 1, y), has(x, y + 1), has(x - 1, y), seed));
          break;
        }
        case "boardwalk":
          things.push(s.props.kind === "bog" ? walkway(s.x, s.y, s.w, s.h, seed) : boardwalk(s.x, s.y, s.w, s.h, seed));
          break;
        case "ledge": {
          const [x0, x1, row] = ledgeCells(s);
          things.push(ledge(x0, x1, row, seed, s.props.kind === "peat" ? "peat" : "grass"));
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
          things.push(room(roomSpec({ x: s.x, y: s.y, w: s.w, h: s.h }, s.props, seed, columns)));
          break;
        case "furniture": {
          const item = s.props.item as Furniture;
          if (!FURNITURE.includes(item)) throw new Error(`furniture "${s.name}" has an unknown item "${s.props.item}"`);
          things.push(furniture(item, s.x, s.y, s.w, s.h, seed, s.props, columns));
          break;
        }
      }
    }
    // hedges and walls join wherever they meet, whichever shapes they come from
    for (const [kind, cell, seed] of [
      ["hedge", hedgeCell, 211],
      ["wall", wallCell, 223],
    ] as const) {
      const cells = new Set(
        input.shapes.filter((s) => s.kind === kind).flatMap((s) => lineCells(s).map(([x, y]) => `${x},${y}`)),
      );
      const has = (x: number, y: number) => cells.has(`${x},${y}`);
      for (const key of cells) {
        const [x, y] = key.split(",").map(Number);
        things.push(cell(x, y, has(x, y - 1), has(x + 1, y), has(x, y + 1), has(x - 1, y), seed));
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
        const inside = this.woods.at(x, y) || (this.woods.at(x, y - 5) && this.forest.at(x, y - 5) && y % TILE < 5);
        if (inside && !this.water.at(x, y) && !this.path.at(x, y)) {
          const seed = Math.floor(hash(gx, gy, 7) * 1e9);
          // firs and birches gather in stands of their own among the willows and alders
          const stand = fbm(x * 0.011, y * 0.011, 2, 33) + (hash(gx, gy, 34) - 0.5) * 0.12;
          const kind =
            this.pines.at(x, y) || this.pines.at(x, y - 5) ? pine : stand > 0.61 ? fir : stand < 0.37 ? birch : tree;
          // firs stand further apart, being darker
          if (kind === fir && hash(gx, gy, 38) < 0.3) continue;
          things.push(kind(x, y, seed));
        }
      }
    // bushes fill the bays where the trees stand back from the forest's edge
    for (let gy = Math.floor(f.y / 8); gy * 8 < f.y + f.h; gy++)
      for (let gx = Math.floor(f.x / 9); gx * 9 < f.x + f.w; gx++) {
        const x = gx * 9 + (gy % 2 ? 4 : 0) + Math.floor(hash(gx, gy, 35) * 4);
        const y = gy * 8 + Math.floor(hash(gx, gy, 36) * 4);
        if (!this.forest.at(x, y) || this.woods.at(x, y) || this.water.at(x, y) || this.path.at(x, y)) continue;
        if (!this.pines.at(x, y)) things.push(bush(x, y, Math.floor(hash(gx, gy, 37) * 1e9)));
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
    // tall grass: rows of tussocks (or of heather, on the heath), loose and uneven. the game
    // draws blades of its own over the feet of whoever wades through (heather's front row is over them here).
    // a fringe of short ones softens its edge.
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
          if (this.heather.at(x, base) || (!inside && this.heath.at(x, base)))
            things.push(heather(x, base, height, Math.floor(hash(col, id, 45) * 1e9), inside && front));
        }
    for (let row = t0y; row * TILE < f.y + f.h; row++)
      for (const [k, dy] of [5, 10, 15].entries())
        for (let col = Math.floor(f.x / 8); col * 8 < f.x + f.w; col++) {
          const id = row * 3 + k;
          const x = col * 8 + (id % 2 ? 4 : 0) + Math.round((hash(col, id, 143) - 0.5) * 6);
          // the rows wander up and down, so they don't stripe the ground
          const wander = noise(x * 0.07, id * 1.7, 141) * 6 + hash(col, id, 142) * 3 - 2;
          const base = row * TILE + dy - Math.round(wander);
          const inside = this.tall.at(x, base);
          if (this.heather.at(x, base) || this.heath.at(x, base) || this.path.at(x, base) || this.water.at(x, base))
            continue;
          if (!inside && (fringe.at(x, base) > 3 || hash(col, id, 148) < 0.4)) continue;
          // taller and paler in some drifts, short and dark in others, but never bare: that would look safe
          const growth = fbm(x * 0.045, base * 0.06, 2, 147) + (hash(col, id, 149) - 0.5) * 0.35;
          if (inside && hash(col, id, 150) < 0.05) continue;
          things.push(tussock(x, base, Math.floor(hash(col, id, 145) * 1e9), inside ? Math.max(0.1, growth) : 0));
        }
    // cotton grass on the bog's wet ground: tufts in loose rows, the moss showing between
    const cFringe = invert(this.cotton).distance(3);
    for (let row = t0y; row * TILE < f.y + f.h; row++)
      for (const [k, dy] of [5, 10, 15].entries())
        for (let col = Math.floor(f.x / 5); col * 5 < f.x + f.w; col++) {
          const id = row * 3 + k;
          const x = col * 5 + (k % 2 ? 2 : 0) + Math.round((hash(col, id, 93) - 0.5) * 3);
          const base = row * TILE + dy;
          const inside = this.cotton.at(x, base);
          if (!inside && (k === 2 || cFringe.at(x, base) > 2 || this.water.at(x, base) || hash(col, id, 98) < 0.5))
            continue;
          if (inside && hash(col, id, 97) < 0.45) continue;
          const height = inside ? 5 + Math.floor(hash(col, id, 94) * 4) : 3 + Math.floor(hash(col, id, 94) * 2);
          things.push(cottonGrass(x, base, height, Math.floor(hash(col, id, 95) * 1e9), inside && k === 2));
        }
    // marram on the dunes: sparser than tall grass, three rows a cell, sand showing between
    const dFringe = invert(this.dune).distance(5);
    for (let row = t0y; row * TILE < f.y + f.h; row++)
      for (const [k, dy] of [4, 9, 15].entries())
        for (let col = Math.floor(f.x / 6); col * 6 < f.x + f.w; col++) {
          const id = row * 3 + k;
          const front = k === 2;
          const x = col * 6 + (k % 2 ? 3 : 0) + Math.round((hash(col, id, 83) - 0.5) * 4);
          const base = row * TILE + dy;
          const inside = this.dune.at(x, base);
          if (!inside && (front || dFringe.at(x, base) > 4 || hash(col, id, 88) < 0.6)) continue;
          // in clumps, the sand showing between them
          if (inside && (hash(col, id, 87) < 0.25 || noise(x * 0.12, base * 0.12, 89) < 0.32)) continue;
          if (this.path.at(x, base) || this.water.at(x, base)) continue;
          const height = inside ? 6 + Math.floor(hash(col, id, 84) * 5) : 3 + Math.floor(hash(col, id, 84) * 2);
          things.push(marram(x, base, height, Math.floor(hash(col, id, 85) * 1e9), inside && front));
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
    const {
      region: g,
      water,
      path,
      tall,
      forest,
      sand,
      sea,
      dune,
      pool,
      gravel,
      heath,
      heather,
      bog,
      peat,
      cotton,
    } = this;
    const deep = water.distance(24);
    const nearSea = invert(sea).distance(16);
    const up = water.runUp(4);
    const land = invert(water).distance(8);
    const inPath = path.distance(10);
    const outPath = invert(path).distance(6);
    const outForest = invert(forest).distance(16);
    const outWoods = invert(this.woods).distance(16);
    const inWoods = this.woods.distance(8);
    // the heath thins out into the grass in ragged clumps, both ways across its edge
    const inHeath = heath.distance(14);
    const outHeath = invert(heath).distance(14);
    const heathy = (x: number, y: number) => {
      const ragged = fbm(x * 0.08, y * 0.08, 2, 151);
      return heath.at(x, y) ? ragged + (inHeath.at(x, y) / 12) * 0.6 : ragged - outHeath.at(x, y) * 0.03;
    };
    const inTall = tall.distance(6);
    const nearBog = invert(this.bogWater).distance(8);
    // plain grass lies in lighter and darker patches, which keep the tile grid from showing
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
        if (sea.at(x, y)) c = this._sea(x, y, deep.at(x, y));
        else if (water.at(x, y) && bog.at(x, y)) c = this._bog(x, y, deep.at(x, y), up(x, y));
        else if (water.at(x, y)) {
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
        } else if (nearSea.at(x, y) <= 4 && (sand.at(x, y) || nearSea.at(x, y) <= 1.5)) {
          // wet sand along the tide line, darkest at the water
          const d = nearSea.at(x, y);
          c = d <= 1.5 ? R.stone[1] : d <= 3 || (x + y) % 2 === 0 ? R.stone[1] : R.stone[2];
        } else if (land.at(x, y) <= 1.5) c = R.earth[1];
        else if (land.at(x, y) <= 2.5) c = hash(x, y, 3) < 0.5 ? R.earth[1] : R.marsh[1];
        else if (path.at(x, y)) {
          // packed earth, worn paler down the middle, a darker rim, grass creeping in at the edges
          const di = inPath.at(x, y);
          const v = 0.24 + (fbm(x * 0.05, y * 0.05, 3, 7) - 0.5) * 0.75 + (Math.min(di, 10) / 10) * 0.3;
          // pebbles lie thickest where nobody treads, along the sides
          const stony = (di < 6 ? 0.02 : 0.005) * (noise(x * 0.06, y * 0.06, 8) > 0.45 ? 1 : 0.2);
          const tuft = noise(x * 0.35, y * 0.35, 31);
          if (di < 3.5 && tuft > 0.5 + di * 0.13 && !sand.at(x, y) && !pool.at(x, y) && !gravel.at(x, y))
            c = di > 1 && tuft < 0.58 + di * 0.13 ? R.marsh[1] : R.marsh[2];
          else if (hash(x, y, 5) < stony) c = R.earth[1];
          else if (hash(x + 1, y + 1, 5) < stony) c = R.earth[5];
          else if (di < 1.6) c = R.earth[1];
          else if (di < 2.6) c = R.earth[2];
          else c = pick(R.earth.slice(2, 5), v, x, y, 0.16);
        } else if (pool.at(x, y)) c = this._shelf(x, y);
        else if (gravel.at(x, y)) {
          // loose stones on packed earth: mostly one grey, a pebble picked out here and there
          const v = 0.5 + (fbm(x * 0.05, y * 0.05, 2, 73) - 0.5) * 0.5;
          const r = hash(x, y, 72);
          c =
            r < 0.05
              ? R.stone[4]
              : r < 0.1
                ? R.stone[1]
                : r < 0.13
                  ? R.earth[3]
                  : pick([R.stone[2], R.stone[3]], v, x, y);
        } else if (sand.at(x, y)) {
          // grey sand going beige where it's dry, faintly rippled by the wind, darker under the marram
          const v = 0.52 + (fbm(x * 0.025, y * 0.025, 3, 51) - 0.5) * 0.55 - (dune.at(x, y) ? 0.3 : 0);
          const ripple =
            Math.sin(x * 0.2 + y * 0.55 + fbm(x * 0.05, y * 0.05, 2, 52) * 8) > 0.93 && hash(x, y, 54) < 0.75;
          const r = hash(x, y, 53);
          // the strandline: dried weed and shell left by the last high tide
          const tide = nearSea.at(x, y) - 10 - (noise(x * 0.06, 0, 55) - 0.5) * 5;
          if (Math.abs(tide) < 0.8 && hash(x, y, 56) < 0.7) c = hash(x, y, 57) < 0.8 ? R.marsh[0] : R.bone[3];
          else if (Math.abs(tide) < 1.8 && hash(x, y, 58) < 0.25) c = R.earth[1];
          else if (r < 0.004) c = R.bone[4];
          else if (r < 0.009) c = R.earth[5];
          else if (r < 0.012) c = R.stone[2];
          else c = pick(SAND, ripple ? v - 0.28 : v, x, y, 0.15);
        } else if (cotton.at(x, y)) c = this._wetMoss(x, y);
        else if (peat.at(x, y)) c = this._cutPeat(x, y);
        else if (tall.at(x, y) && (heather.at(x, y) || inTall.at(x, y) > 3))
          c = heather.at(x, y)
            ? pick([R.night[1], R.earth[0], R.earth[1]], 0.45 + (fbm(x * 0.12, y * 0.12, 2, 41) - 0.5) * 0.7, x, y)
            : pick(R.marsh.slice(0, 3), 0.35 + (fbm(x * 0.12, y * 0.12, 2, 41) - 0.5) * 0.6, x, y);
        else {
          c = heathy(x, y) > 0.55 ? this._heath(x, y) : grass(x, y);
          // wet ground along the bog's edge, sodden dark moss going over into the ground behind
          const wet = nearBog.at(x, y);
          if (wet < 7 && hash(x, y, 153) > (wet / 7) ** 2)
            c = pick(
              [R.earth[0], R.marsh[0], R.reed[1], R.marsh[1]],
              0.2 + (wet / 7) * 0.6 + (noise(x * 0.3, y * 0.3, 155) - 0.5) * 0.4,
              x,
              y,
            );
          if (this.woods.at(x, y)) {
            const d = inWoods.at(x, y);
            c = darker(c, d > 4 || (d > 2 && (x + y) % 2 === 0) ? 0.55 : 0.3);
          } else {
            // the wood's shade on the grass, its edge as uneven as the trees that cast it
            const shade = 3 + noise(x * 0.12, y * 0.12, 28) * 8 - outWoods.at(x, y);
            if (shade > 1.5 || (shade > 0 && (x + y) % 2 === 0))
              c = c === R.marsh[2] || c === R.marsh[3] ? R.marsh[1] : darker(c, 0.25);
          }
        }
        canvas.set(x, y, c);
      }
    // small things on open grass: tufts, pale flowers, stones, and toadstools near the trees
    const open = (x: number, y: number) =>
      !water.at(x, y) &&
      !sand.at(x, y) &&
      !pool.at(x, y) &&
      !gravel.at(x, y) &&
      !path.at(x, y) &&
      !tall.at(x, y) &&
      !forest.at(x, y) &&
      !heath.at(x, y) &&
      !peat.at(x, y) &&
      !cotton.at(x, y) &&
      land.at(x, y) > 4 &&
      outPath.at(x, y) > 3;
    for (let y = g.y; y < g.y + g.h; y++)
      for (let x = g.x; x < g.x + g.w; x++) {
        if (!open(x, y) || !open(x, y + 2)) continue;
        const r = hash(x, y, 3);
        const near = outForest.at(x, y);
        if (hash(x, y, 18) < 0.006) {
          // a blade or two, a shade up or down from the patch it grows in
          const here = canvas.get(x, y);
          const blade =
            here === R.marsh[2] && hash(x, y, 20) < 0.5 ? R.marsh[3] : here === R.marsh[1] ? R.marsh[2] : R.marsh[1];
          const lean = hash(x, y, 24) < 0.5 ? -1 : 1;
          for (let k = 0; k < 3; k++) canvas.set(x, y + k, blade);
          canvas.set(x + lean, y, blade);
          canvas.set(x - lean, y + 1, blade);
        } else if (r < 0.004) {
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
    // the heath's knobbly clumps of heather and bracken: a lit top, a shadow under each
    for (let gy = Math.floor(g.y / 4); gy * 4 < g.y + g.h; gy++)
      for (let gx = Math.floor(g.x / 5); gx * 5 < g.x + g.w; gx++) {
        const x = gx * 5 + (gy % 2 ? 2 : 0) + Math.floor(hash(gx, gy, 121) * 3);
        const y = gy * 4 + Math.floor(hash(gx, gy, 122) * 2);
        const bare = (px: number, py: number) =>
          heathy(px, py) > 0.55 &&
          !path.at(px, py) &&
          !tall.at(px, py) &&
          !water.at(px, py) &&
          !forest.at(px, py) &&
          !peat.at(px, py) &&
          !cotton.at(px, py);
        if (!bare(x, y) || !bare(x, y + 2) || land.at(x, y) < 3 || hash(gx, gy, 123) < 0.3) continue;
        // heather and heather gone over mostly; dead bracken at the margins and in drifts where it's drier
        const zone = fbm(x * 0.04, y * 0.04, 3, 103) + (hash(gx, gy, 126) - 0.5) * 0.2;
        const margin = !heath.at(x, y) || inHeath.at(x, y) < 8;
        const r = hash(gx, gy, 124);
        const [lit, mid, dark] =
          zone > 0.62 || (margin && r < 0.45)
            ? [R.earth[3], R.earth[2], R.earth[1]]
            : zone < 0.38 || r < 0.3
              ? [R.reed[1], R.earth[1], R.earth[0]]
              : r > 0.9
                ? [R.slate[3], R.slate[2], R.earth[0]]
                : [R.slate[2], R.slate[1], R.earth[0]];
        canvas.set(x, y, lit);
        canvas.set(x + 1, y, hash(gx, gy, 125) < 0.5 ? lit : mid);
        canvas.set(x - 1, y + 1, mid);
        canvas.set(x, y + 1, mid);
        canvas.set(x + 1, y + 1, mid);
        canvas.set(x + 2, y + 1, dark);
        canvas.set(x, y + 2, dark);
        canvas.set(x + 1, y + 2, dark);
      }
    // lily pads, dark and still, out from the banks
    for (let gy = Math.floor(g.y / 9); gy * 9 < g.y + g.h; gy++)
      for (let gx = Math.floor(g.x / 9); gx * 9 < g.x + g.w; gx++) {
        if (hash(gx, gy, 61) > 0.1) continue;
        const cx = gx * 9 + 2 + Math.floor(hash(gx, gy, 62) * 5);
        const cy = gy * 9 + 2 + Math.floor(hash(gx, gy, 63) * 5);
        const d = deep.at(cx, cy);
        if (d < 4 || d > 12 || up(cx, cy) < 4 || sea.at(cx, cy) || bog.at(cx, cy)) continue;
        for (let y = -2; y <= 2; y++)
          for (let x = -3; x <= 3; x++) {
            const e = (x / 3.4) ** 2 + (y / 2.2) ** 2;
            if (e > 1 || (x > 0 && y === 0)) continue;
            canvas.set(cx + x, cy + y, e > 0.6 ? R.marsh[0] : y < 0 ? R.marsh[2] : R.marsh[1]);
          }
      }
  }

  /** the sea at a distance d from the shore: the foam line, lace behind it, then long grey swells */
  private _sea(x: number, y: number, d: number): Colour {
    const lace = noise(x * 0.18, y * 0.9, 81) + (fbm(x * 0.04, y * 0.2, 2, 82) - 0.5) * 0.6;
    // the foam is the surf ramp's alone, which the game cycles outward from the shore
    if (d < 1.5) return R.surf[2];
    if (d < 3) return R.surf[1];
    if (d < 9 && lace > 0.5 + d * 0.035) return d < 5 ? R.surf[1] : R.surf[0];
    const swell = fbm(x * 0.012, y * 0.08, 2, 83) + Math.sin(y * 0.45 + fbm(x * 0.02, y * 0.02, 2, 84) * 5) * 0.12;
    const cap = noise(x * 0.12, y * 1.1, 85) > 0.92 && fbm(x * 0.03, y * 0.1, 2, 86) > 0.62;
    if (cap) return R.fog[0];
    const v = 0.38 + (swell - 0.5) * 1.1 - Math.min(d, 24) * 0.008;
    return pick(R.water.slice(0, 4), v, x, y, 0.12);
  }

  /** the heath's ground, between its clumps: dark, olive and brown, rougher than grass */
  private _heath(x: number, y: number): Colour {
    const v = 0.5 + (fbm(x * 0.06, y * 0.06, 2, 105) - 0.5) * 1.1 + (hash(x, y, 106) - 0.5) * 0.12;
    return pick([R.earth[0], R.marsh[1], R.earth[1], R.reed[1]], v, x, y, 0.2);
  }

  /** the bog's water: dark and still, tea-brown at its edges, a grey sky caught in long ripples */
  private _bog(x: number, y: number, d: number, run: number): Colour {
    if (run === 1 && !this.water.at(x, y - 1)) return R.earth[2];
    if (run === 2) return R.earth[0];
    if (d < 2.5) return (x + y) % 2 ? R.earth[1] : R.earth[0];
    const m = fbm(x * 0.012, y * 0.07, 2, 111) + (d < 5 ? 0.1 : 0);
    const ripple = noise(x * 0.25, y * 1.6, 113) > 0.8 && noise(x * 0.05, y * 0.4, 115) > 0.45;
    if (ripple) return m > 0.5 ? R.water[2] : R.water[1];
    if (d > 5 && noise(x * 0.15, y * 0.25, 117) > 0.88) return R.marsh[0];
    if (m > 0.62) return R.water[1];
    if (m > 0.5) return (x + y) % 2 ? R.water[1] : R.earth[0];
    if (m > 0.4) return R.earth[0];
    return (x + y) % 2 && m > 0.32 ? R.earth[0] : R.night[1];
  }

  /** the wet ground cotton grass grows on: dark sphagnum, black pools in its hollows */
  private _wetMoss(x: number, y: number): Colour {
    const hollow = fbm(x * 0.08, y * 0.1, 2, 131);
    if (hollow > 0.66) return hollow > 0.7 ? R.night[1] : R.earth[0];
    return pick([R.marsh[0], R.reed[1], R.marsh[1]], 0.5 + (noise(x * 0.3, y * 0.35, 133) - 0.5) * 0.9, x, y);
  }

  /** cut-over peat: bare and dark, moss and black puddles coming back */
  private _cutPeat(x: number, y: number): Colour {
    const puddle = fbm(x * 0.07, y * 0.12, 2, 143);
    if (puddle > 0.68) return puddle > 0.72 && noise(x * 0.4, y * 1.5, 144) > 0.7 ? R.water[1] : R.night[1];
    if (fbm(x * 0.06, y * 0.06, 2, 145) > 0.62) return pick([R.marsh[0], R.reed[1]], hash(x, y, 146), x, y);
    return pick([R.earth[0], R.earth[1], R.earth[2]], 0.55 + (noise(x * 0.25, y * 0.4, 147) - 0.5) * 0.9, x, y);
  }

  /** a rocky shelf: worn slabs with cracks between, and pools in their hollows */
  private _shelf(x: number, y: number): Colour {
    const hollow = fbm(x * 0.07, y * 0.09, 2, 65);
    if (hollow > 0.62) {
      if (hollow < 0.645) return R.stone[0];
      const glint = noise(x * 0.4, y * 1.5, 66) > 0.82;
      return glint ? R.water[4] : hollow > 0.7 ? R.water[1] : R.water[2];
    }
    if (hollow > 0.6 && hash(x, y, 67) < 0.5) return R.marsh[1];
    const crack = Math.abs(noise(x * 0.09, y * 0.09, 64) - 0.5) < 0.025;
    if (crack) return R.stone[0];
    const v = 0.5 + (noise(x * 0.11, y * 0.11, 63) - 0.5) * 0.9 - (hollow > 0.55 ? 0.2 : 0);
    const r = hash(x, y, 68);
    if (r < 0.008) return R.bone[3];
    return pick(R.stone.slice(1, 5), v, x, y);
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
          else if (this.tall.coverage(px, py, TILE, TILE) >= 0.5)
            b = this.heather.coverage(px, py, TILE, TILE) >= 0.5 ? "grass" : "meadow";
          else if (this.dune.coverage(px, py, TILE, TILE) >= 0.5) b = "grass";
          else if (this.pool.coverage(px, py, TILE, TILE) >= 0.5) b = "pool";
          else if (this.cotton.coverage(px, py, TILE, TILE) >= 0.5) b = "pool";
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
    const order = ["room", "boardwalk", "bridge", "sunken", "house", "fence", "hedge", "wall", "furniture", "ledge"];
    const ranked = [...input.shapes].sort(
      (a, b) => (order.indexOf(a.kind) + 1 || 99) - (order.indexOf(b.kind) + 1 || 99),
    );
    for (const s of ranked) {
      const [cx, cy] = cellOf(s);
      switch (s.kind) {
        case "tree":
        case "dead_tree":
        case "pine":
        case "lantern":
        case "signpost":
        case "rock":
        case "stump":
        case "gorse":
        case "yew":
        case "standing_stone":
        case "turf":
        case "gravestone":
        case "oak":
          set(cx, cy, "solid");
          break;
        case "gate": {
          const leaf = leafOf(s);
          if (leaf) set(leaf[0], leaf[1], "solid");
          if (s.props.shut === "true") set(cx, cy, "solid");
          break;
        }
        case "hedge":
        case "wall":
          for (const [x, y] of lineCells(s)) set(x, y, "solid");
          break;
        case "sunken":
          for (const [x, y] of lineCells(s)) set(x, y, "walk");
          break;
        case "house":
        case "cliff":
        case "bank":
        case "wreck":
        case "lighthouse":
        case "radio_tower":
          rect(s, () => "solid");
          break;
        case "wire":
          for (const [x, y] of s.pts) set(Math.floor(x / TILE), Math.floor(y / TILE), "solid");
          break;
        case "boardwalk":
        case "bridge":
          rect(s, () => "walk");
          break;
        case "fence":
          for (const [x, y] of lineCells(s)) set(x, y, "solid");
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
          const openings = columns(s.props.openings);
          rect(s, (x, y) =>
            (y < top + 2 && !openings.includes(x - left)) || (y === bottom && !doors.includes(x - left))
              ? "solid"
              : "walk",
          );
          break;
        }
        case "furniture": {
          const left = Math.floor(s.x / TILE);
          const top = Math.floor(s.y / TILE);
          rect(s, (x, y) => furnitureCell(s.props.item as Furniture, s.props, x - left, y - top));
          break;
        }
      }
    }
    for (const s of input.shapes) {
      if (s.kind === "encounter") rect(s, () => (s.props.table === "pool" ? "pool" : "grass"));
      if (s.kind === "solid" || s.kind === "walk") rect(s, () => s.kind as Behaviour);
    }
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

/** a gate's leaf: the cell it's swung open into, beside the gap */
function leafOf(s: Shape): Point | null {
  if (!s.props.leaf) return null;
  const [dx, dy] = s.props.leaf.split(",").map(Number);
  if (!(Math.abs(dx) === 1 && Math.abs(dy) === 1)) throw new Error(`gate "${s.name}" has a bad leaf "${s.props.leaf}"`);
  const [cx, cy] = cellOf(s);
  return [cx + dx, cy + dy];
}

/** the cells a fence's (or hedge's) polyline passes through, its points snapped to cell centres */
function lineCells(s: Shape): Point[] {
  const cells: Point[] = [];
  const add = (x: number, y: number) => {
    if (!cells.some(([a, b]) => a === x && b === y)) cells.push([x, y]);
  };
  const pts = s.pts.map(([x, y]) => [Math.floor(x / TILE), Math.floor(y / TILE)] as Point);
  if (pts.length === 1) add(...pts[0]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    if (ax !== bx && ay !== by) throw new Error(`${s.kind} "${s.name}" bends diagonally: keep its runs straight`);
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
