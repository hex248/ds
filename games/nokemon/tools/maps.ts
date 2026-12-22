// the world: paints every map (maps/*.tmx) from its shapes and turns its objects and the scripts
// (scripts/*.nks) into the game's data.
//
// outdoor maps sit together in one world, placed by their connections, and each is painted with its
// neighbours' shapes too, in world pixels, so the margin round it (what the camera shows past its
// edges) matches the next map pixel for pixel. a map's two painted layers (ground, and over the actors)
// are cut into 8x8 tiles on palette banks shared by its family (every outdoor map is one family; each
// interior its own) and written to gen/data as binary for source/canvas_bg.cpp to stream. its
// behaviours, warps, npcs, signs, triggers and lights become c++. gen/previews gets each map's painting,
// for tiled to show under the shapes.

import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { encodePng } from "../../shared/tools/png.ts";
import { ENCOUNTERS } from "../data/encounters.ts";
import { MONSTERS } from "../data/monsters.ts";
import { TRAINERS } from "../data/trainers.ts";
import { BACKDROPS } from "./battle.ts";
import { bankPalette, decodeLayer, encodeLayer, from15, type Layer, planBanks, to15 } from "./canvas.ts";
import { colours, night, type Rgb } from "./daylight.ts";
import { SONGS } from "./music/songs/index.ts";
import { type Canvas, P, R } from "./paint/kit.ts";
import { BEHAVIOURS, type Rect, Scene, type Shape } from "./paint/scene.ts";
import { compile, DIRECTIONS, OPS } from "./script.ts";
import { type MapObject, readTmx, TILE, type TiledMap } from "./tmx.ts";

/** tiles (16 px) of margin painted round every map: more than the camera ever shows past an edge */
export const MARGIN = 8;
const MOVEMENTS = ["still", "look", "wander"];
const SIDES = ["north", "south", "west", "east"] as const;
const LOGIC = ["warp", "spot", "npc", "sign", "trigger", "light", "dark", "candle", "start"];

// saved positions and lantern checkpoints use these indices; append new maps
const MAP_ORDER = [
  "edith_house",
  "greywash_shore",
  "hollowmere",
  "home",
  "route1",
  "route2",
  "wirefield",
  "wirefield_gym",
  "wirefield_house_a",
  "wirefield_house_b",
  "wirefield_shop",
  "wirefield_station_1f",
  "wirefield_station_2f",
  "gravenhurst",
  "gravenhurst_chapel",
  "gravenhurst_school",
  "gravenhurst_shop",
  "route3",
  "brinemouth",
  "brinemouth_gym",
  "brinemouth_chapel",
  "brinemouth_shop",
  "brinemouth_widow",
  "route4",
  "lighthouse_landing",
  "lighthouse_lantern",
];

interface Paths {
  root: string;
  gen: string;
  include: string;
  source: string;
}

interface World {
  name: string;
  map: TiledMap;
  indoor: boolean;
  /** a painting part way between the map's two states */
  stage?: boolean;
  /** where the map's top left sits in the world, in pixels; interiors each have their own world */
  x: number;
  y: number;
  canvas?: Canvas;
  behaviours?: string[];
  family?: string;
}

const required = (o: MapObject, key: string, where: string) => {
  const v = o.props[key];
  if (v === undefined || v === "") throw new Error(`${where}: ${o.type} "${o.name}" needs a "${key}"`);
  return v;
};

const direction = (s: string | undefined, where: string, fallback = "down") => {
  const i = DIRECTIONS.indexOf((s || fallback) as (typeof DIRECTIONS)[number]);
  if (i < 0) throw new Error(`${where}: "${s}" isn't a direction`);
  return i;
};

const link = (w: World, side: string) => {
  const v = w.map.props[side];
  if (!v) return null;
  const [name, offset] = v.split(/\s+/);
  return { name, offset: Number(offset) };
};

/** places the outdoor maps in one world, from the first, by their connections */
function place(world: World[]) {
  const outdoor = world.filter((w) => !w.indoor);
  const placed = new Set<World>();
  for (const first of outdoor) {
    if (placed.has(first)) continue;
    placed.add(first);
    const queue = [first];
    while (queue.length) {
      const w = queue.shift() as World;
      for (const side of SIDES) {
        const l = link(w, side);
        if (!l) continue;
        const n = world.find((m) => m.name === l.name) as World;
        const nx =
          side === "north" || side === "south"
            ? w.x + l.offset * TILE
            : side === "west"
              ? w.x - n.map.width * TILE
              : w.x + w.map.width * TILE;
        const ny =
          side === "west" || side === "east"
            ? w.y + l.offset * TILE
            : side === "north"
              ? w.y - n.map.height * TILE
              : w.y + w.map.height * TILE;
        if (placed.has(n)) {
          if (n.x !== nx || n.y !== ny) throw new Error(`maps/${n.name}.tmx: its connections don't agree where it is`);
          continue;
        }
        n.x = nx;
        n.y = ny;
        placed.add(n);
        queue.push(n);
      }
    }
  }
}

/** a map's shapes in world pixels */
// how many paintings the water takes to creep between a map's two states, not counting either
const STAGES = 5;

/** whether a map's variant is about water, which rises and falls, rather than something that just changes */
const creeps = (w: World) => w.map.props.variant === "tide" || w.map.shapes.some((s) => s.props.item === "basin");

/** the map's shapes part of the way (0 to 1) from its normal state to its alternate one, for painting only */
function shapesBetween(w: World, t: number): Shape[] {
  const normal = shapesOf(w).map((s) =>
    s.props.item === "basin"
      ? { ...s, props: { ...s.props, level: String(s.props.flooded === "true" ? 1 - t : t) } }
      : s,
  );
  // ground the tide bares comes up along its spine and widens
  const bared = shapesOf(w, true)
    .filter((s) => s.props.state === "alternate" && ["land", "gravel"].includes(s.kind))
    .map((s) => {
      const middle = s.y + s.h / 2;
      const pts = s.pts.map(([x, y]) => [x, middle + (y - middle) * t] as [number, number]);
      return { ...s, pts, y: middle - (s.h / 2) * t, h: s.h * t };
    });
  return [...normal, ...bared];
}

function shapesOf(w: World, alternate = false): Shape[] {
  const state = alternate ? "alternate" : "normal";
  return w.map.shapes
    .filter((o) => !o.props.state || o.props.state === state)
    .map((o) => {
      const pts = o.points
        ? o.points.map(([x, y]) => [x + w.x, y + w.y] as [number, number])
        : o.shape === "point"
          ? [[o.px + w.x, o.py + w.y] as [number, number]]
          : ([
              [o.px, o.py],
              [o.px + o.pw, o.py],
              [o.px + o.pw, o.py + o.ph],
              [o.px, o.py + o.ph],
            ].map(([x, y]) => [x + w.x, y + w.y]) as [number, number][]);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return {
        kind: o.type,
        name: o.name,
        closed: o.shape === "rect" || o.shape === "polygon",
        pts,
        x,
        y,
        w: Math.max(...xs) - x,
        h: Math.max(...ys) - y,
        props: o.props,
      };
    });
}

const rectOf = (w: World): Rect => ({ x: w.x, y: w.y, w: w.map.width * TILE, h: w.map.height * TILE });

function paintMap(world: World[], w: World, alternate = false, between?: number) {
  const neighbours = SIDES.flatMap((side) => {
    const l = link(w, side);
    if (!l) return [];
    const map = world.find((m) => m.name === l.name) as World;
    const gate = w.map.props[`${side}_locked`];
    // when a connection itself requires a flag, the neighbour is seen with that flag set
    return [{ map, alternate: Boolean(gate && map.map.props.variant === gate) }];
  });
  const border = (w.map.props.border ?? (w.indoor ? "void" : "forest")) as "forest" | "water" | "void";
  if (!["forest", "water", "void"].includes(border))
    throw new Error(`maps/${w.name}.tmx: the border "${border}" isn't forest, water or void`);
  const m = MARGIN * TILE;
  const rect = rectOf(w);
  const scene = new Scene(
    {
      shapes: [
        ...(between === undefined ? shapesOf(w, alternate) : shapesBetween(w, between)),
        ...neighbours.flatMap((n) => shapesOf(n.map, n.alternate)),
      ],
      maps: [w, ...neighbours.map((n) => n.map)].map(rectOf),
      border,
      indoor: w.indoor,
    },
    { x: rect.x - m, y: rect.y - m, w: rect.w + m * 2, h: rect.h + m * 2 },
  );
  w.canvas = scene.paint();
  w.behaviours = scene.behaviours(rect);
}

/** a canvas's layers in gba colours */
function layersOf(c: Canvas): [Layer, Layer | null] {
  const ground = Int32Array.from(c.ground, (v) => to15(P.unpack(v)));
  let any = false;
  const over = Int32Array.from(c.over, (v) => {
    if (!v) return -1;
    any = true;
    return to15(P.unpack(v));
  });
  return [{ w: c.w, h: c.h, px: ground }, any ? { w: c.w, h: c.h, px: over } : null];
}

/** the map as the game shows it (its margin cut off), its layers on top of each other, for tiled */
function writePreview(file: string, layers: Layer[], w: number, h: number) {
  const m = MARGIN * TILE;
  const rgba = new Uint8Array(w * h * 4);
  for (const layer of layers)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = layer.px[(y + m) * layer.w + x + m];
        if (c >= 0) rgba.set([...from15(c), 255], (y * w + x) * 4);
      }
  writeFileSync(file, encodePng(w, h, rgba));
}

// how the walk preview tints each behaviour: clear where you can walk
const WALK_TINTS: Record<string, number[]> = {
  walk: [0, 0, 0, 0],
  solid: [220, 40, 40, 110],
  water: [40, 90, 230, 110],
  grass: [240, 220, 40, 90],
  ledge_down: [240, 140, 20, 140],
  counter: [200, 40, 200, 110],
  pool: [40, 220, 220, 90],
  slide: [85, 155, 255, 135],
  meadow: [240, 220, 40, 90],
};

/** how each cell behaves, as a tint to lay over the preview in tiled */
function writeWalkPreview(file: string, behaviours: string[], w: number, h: number) {
  const W = w * TILE;
  const rgba = new Uint8Array(W * h * TILE * 4);
  behaviours.forEach((b, i) => {
    const tint = WALK_TINTS[b];
    const cx = (i % w) * TILE;
    const cy = Math.floor(i / w) * TILE;
    for (let y = 0; y < TILE; y++)
      for (let x = 0; x < TILE; x++) {
        const edge = x === 0 || y === 0;
        rgba.set(edge && tint[3] ? [...tint.slice(0, 3), 200] : tint, ((cy + y) * W + cx + x) * 4);
      }
  });
  writeFileSync(file, encodePng(W, h * TILE, rgba));
}

export function buildWorld(paths: Paths, sprites: string[]) {
  const data = join(paths.gen, "data");
  const previews = join(paths.gen, "previews");
  for (const dir of [data, previews]) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  }
  mkdirSync(paths.source, { recursive: true });

  const mapDir = join(paths.root, "maps");
  const mapRank = (file: string) => {
    const rank = MAP_ORDER.indexOf(basename(file, ".tmx"));
    return rank < 0 ? MAP_ORDER.length : rank;
  };
  const world: World[] = readdirSync(mapDir)
    .filter((f) => f.endsWith(".tmx"))
    .sort()
    .sort((a, b) => mapRank(a) - mapRank(b))
    .map((f) => {
      const map = readTmx(readFileSync(join(mapDir, f), "utf8"));
      return { name: basename(f, ".tmx"), map, indoor: map.props.indoor === "true", x: 0, y: 0 };
    });
  for (const w of world) {
    const where = `maps/${w.name}.tmx`;
    for (const side of SIDES) {
      const l = link(w, side);
      if (!l) continue;
      const other = world.find((m) => m.name === l.name);
      if (!other) throw new Error(`${where}: ${side} goes to a map "${l.name}" that doesn't exist`);
      if (other.indoor || w.indoor) throw new Error(`${where}: only outdoor maps connect at their edges`);
      const back = { north: "south", south: "north", west: "east", east: "west" }[side] as string;
      const b = link(other, back);
      if (b?.name !== w.name || b.offset !== -l.offset)
        throw new Error(
          `${where}: ${side} to ${l.name} at ${l.offset}, but ${l.name}'s ${back} isn't back here at ${-l.offset}`,
        );
    }
    for (const o of w.map.objects)
      if (!LOGIC.includes(o.type)) throw new Error(`${where}: object "${o.name}" has an unknown type "${o.type}"`);
  }
  place(world);

  // a spot is somewhere only scripts warp to: it goes nowhere itself, so it follows the real warps
  const warpsOf = (w: World) => [
    ...w.map.objects.filter((o) => o.type === "warp"),
    ...w.map.objects.filter((o) => o.type === "spot"),
  ];
  const scriptDir = join(paths.root, "scripts");
  const scripts = compile(
    readdirSync(scriptDir)
      .filter((f) => f.endsWith(".nks"))
      .sort()
      .map((f) => ({ file: `scripts/${f}`, text: readFileSync(join(scriptDir, f), "utf8") })),
    world.map((w) => ({
      name: w.name,
      warps: warpsOf(w).map((o) => o.name),
      actors: w.map.objects.filter((o) => o.type === "npc").map((o) => o.name),
    })),
    sprites,
  );
  const script = (name: string | undefined, where: string) => {
    if (!name) return -1;
    const id = scripts.ids.get(name);
    if (id === undefined) throw new Error(`${where}: no script "${name}"`);
    return id;
  };
  const flag = (name: string | undefined, where: string) => {
    if (!name) return -1;
    const id = scripts.flags.indexOf(name);
    if (id < 0) throw new Error(`${where}: no script uses the flag "${name}"`);
    return id;
  };

  // paint, then cut each family's layers on its own palette banks
  const painted: World[] = [];
  const variants = new Map<string, World>();
  for (const w of world) {
    const started = performance.now();
    paintMap(world, w);
    w.family = w.indoor ? w.name : "outdoor";
    painted.push(w);
    writeWalkPreview(join(previews, `${w.name}-walk.png`), w.behaviours as string[], w.map.width, w.map.height);
    for (const shape of w.map.shapes) {
      const state = shape.props.state;
      if (state && (!w.map.props.variant || !["normal", "alternate"].includes(state))) {
        throw new Error(`maps/${w.name}.tmx: invalid state "${state}" for "${shape.name}"`);
      }
    }
    if (w.map.props.variant) {
      const alt = { ...w, name: `${w.name}_alt` };
      paintMap(world, alt, true);
      variants.set(w.name, alt);
      painted.push(alt);
      if (creeps(w))
        for (let k = 1; k <= STAGES; k++) {
          const stage = { ...w, name: `${w.name}_stage${k}`, stage: true };
          paintMap(world, stage, false, k / (STAGES + 1));
          painted.push(stage);
        }
      writeWalkPreview(join(previews, `${alt.name}-walk.png`), alt.behaviours as string[], w.map.width, w.map.height);
    }
    console.log(`  painted ${w.name}: ${w.map.width}x${w.map.height} in ${Math.round(performance.now() - started)} ms`);
  }
  const families = [...new Set(world.map((w) => w.family as string))];
  const lights = R.lantern.map((c: number) => P.unpack(c) as Rgb);
  const headers: string[] = [];
  const palettes: string[] = [];
  const paletteEntries: string[] = [];
  const layerOf = new Map<string, string>();
  for (const [fi, family] of families.entries()) {
    const members = painted.filter((w) => w.family === family);
    const layers = members.map((w) => layersOf(w.canvas as Canvas));
    const banks = planBanks(
      layers.flat().filter((l) => l !== null),
      family,
    );
    const palette = bankPalette(banks);
    const day = palette.map(from15);
    palettes.push(`alignas(int) constexpr bn::color palette_${family}[] = { ${colours(day)} };`);
    const indoor = members[0].indoor;
    if (!indoor)
      palettes.push(
        `constexpr bn::color palette_${family}_night[] = { ${colours(day.map((c) => night(c, lights)))} };`,
      );
    paletteEntries.push(
      `    { bn::span<const bn::color>(palette_${family}), ${indoor ? "nullptr" : `palette_${family}_night`} }`,
    );
    members.forEach((w, i) => {
      const counts: string[] = [];
      const shown: Layer[] = [];
      for (const [k, layer] of (["ground", "over"] as const).entries()) {
        const l = layers[i][k];
        // only the ground differs part way
        if (!l || (w.stage && layer === "over")) {
          layerOf.set(`${w.name}_${layer}`, "{ nullptr, nullptr }");
          continue;
        }
        const { tiles, cells, count, lossy } = encodeLayer(l, banks);
        shown.push(decodeLayer(tiles, cells, l.w, l.h, palette));
        const name = `map_${w.name}_${layer}`;
        writeFileSync(join(data, `${name}_tiles.bin`), tiles);
        writeFileSync(join(data, `${name}_cells.bin`), new Uint8Array(cells.buffer));
        headers.push(`#include "${name}_tiles_bin.h"`, `#include "${name}_cells_bin.h"`);
        layerOf.set(
          `${w.name}_${layer}`,
          `{ reinterpret_cast<const uint32_t*>(${name}_tiles_bin), reinterpret_cast<const uint32_t*>(${name}_cells_bin) }`,
        );
        counts.push(`${count} ${layer} tiles${lossy ? ` (${lossy} off-palette)` : ""}`);
      }
      console.log(`  map ${w.name}: ${counts.join(", ")}, palette ${fi}`);
      writePreview(join(previews, `${w.name}.png`), shown, w.map.width * TILE, w.map.height * TILE);
    });
  }

  const cpp: string[] = [];
  const entries: string[] = [];
  let start = "";
  for (const w of world) {
    const where = `maps/${w.name}.tmx`;
    const { map } = w;
    const of = (type: string) => map.objects.filter((o) => o.type === type);
    const warps = warpsOf(w).map((o) => {
      if (o.type === "spot") {
        // arriving steps once the way it faces, so it's stored a step back
        const facing = o.props.facing || "down";
        const [dx, dy] = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[facing] ?? [0, 0];
        return `{ ${o.x - dx}, ${o.y - dy}, -1, 0, direction(${direction(facing, where)}), -1 }`;
      }
      const to = required(o, "to", where);
      const target = world.findIndex((m) => m.name === to);
      if (target < 0) throw new Error(`${where}: warp "${o.name}" goes to a map "${to}" that doesn't exist`);
      const dest = warpsOf(world[target]).findIndex((d) => d.name === required(o, "dest", where));
      if (dest < 0) throw new Error(`${where}: warp "${o.name}" goes to a warp "${o.props.dest}" that isn't in ${to}`);
      return `{ ${o.x}, ${o.y}, ${target}, ${dest}, direction(${direction(o.props.exit, where)}), ${flag(o.props.locked, where)} }`;
    });
    const npcs = of("npc").map((o) => {
      const sprite = sprites.indexOf(required(o, "sprite", where));
      if (sprite < 0) throw new Error(`${where}: npc "${o.name}" has an unknown sprite "${o.props.sprite}"`);
      const move = MOVEMENTS.indexOf(o.props.move || "still");
      if (move < 0) throw new Error(`${where}: npc "${o.name}" moves "${o.props.move}": still, look or wander`);
      const trainer = o.props.trainer ? Object.keys(TRAINERS).indexOf(o.props.trainer) : -1;
      if (trainer < 0 && o.props.trainer)
        throw new Error(`${where}: npc "${o.name}" is an unknown trainer "${o.props.trainer}"`);
      const sight = Number(o.props.sight ?? 4);
      return `{ ${o.x}, ${o.y}, ${sprite}, direction(${direction(o.props.facing, where)}), movement(${move}), ${scripts.actors.indexOf(o.name) + 2}, ${script(o.props.script, where)}, ${o.props.hidden === "true" ? -2 : flag(o.props.show_if, where)}, ${flag(o.props.hide_if, where)}, ${trainer}, ${sight}, ${o.props.night_only === "true"}, ${o.props.remains === "true"} }`;
    });
    const signs = of("sign").map((o) => `{ ${o.x}, ${o.y}, ${script(required(o, "script", where), where)} }`);
    const triggers = of("trigger").map(
      (o) =>
        `{ ${o.x}, ${o.y}, ${o.w}, ${o.h}, ${script(required(o, "script", where), where)}, ${flag(o.props.unless, where)}, ${flag(o.props.needs, where)} }`,
    );
    const lights = of("light").map((o) => `{ ${o.x * TILE + 8}, ${o.y * TILE + 8} }`);
    const darks = of("dark").map(
      (o) => `{ ${o.x}, ${o.y}, ${o.w}, ${o.h}, ${flag(required(o, "unless", where), where)} }`,
    );
    const candles = of("candle").map((o) => `{ ${o.x}, ${o.y} }`);
    const candlelit = map.props.candlelit === "true";
    if (candlelit && (!w.indoor || darks.length))
      throw new Error(`${where}: candlelight requires an indoor map without dark areas`);
    if (candlelit ? candles.length < 1 || candles.length > 8 : candles.length > 0)
      throw new Error(`${where}: place 1 to 8 candles on a candlelit map only`);
    for (const o of of("start")) start = `${world.indexOf(w)}, ${o.x}, ${o.y}`;
    const array = (type: string, name: string, items: string[]) => {
      if (!items.length) return `bn::span<const ${type}>()`;
      cpp.push(`constexpr ${type} ${w.name}_${name}[] = { ${items.join(", ")} };`);
      return `bn::span<const ${type}>(${w.name}_${name})`;
    };
    const writeBehaviours = (map: World) => {
      const cells = (map.behaviours as (typeof BEHAVIOURS)[number][]).map((b) => `behaviour(${BEHAVIOURS.indexOf(b)})`);
      cpp.push(`constexpr behaviour ${map.name}_behaviours[] = { ${cells.join(", ")} };`);
    };
    writeBehaviours(w);
    const variant = variants.get(w.name);
    if (variant) {
      writeBehaviours(variant);
      const condition = map.props.variant === "tide" ? -2 : flag(map.props.variant, where);
      const stages = creeps(w)
        ? Array.from({ length: STAGES }, (_, k) => layerOf.get(`${w.name}_stage${k + 1}_ground`) as string)
        : [];
      if (stages.length) cpp.push(`const canvas_layer ${w.name}_stages[] = { ${stages.join(", ")} };`);
      const between = stages.length ? `${w.name}_stages` : "{}";
      cpp.push(
        `const map_variant ${w.name}_variant = { ${layerOf.get(`${variant.name}_ground`)}, ${layerOf.get(`${variant.name}_over`)}, ${variant.name}_behaviours, ${condition}, ${between} };`,
      );
    }
    const connection = (side: string) => {
      const l = link(w, side);
      const gate = flag(map.props[`${side}_locked`], where);
      if (!l && gate >= 0) throw new Error(`${where}: ${side}_locked has no connection`);
      return l ? `{ ${world.findIndex((m) => m.name === l.name)}, ${l.offset}, ${gate} }` : "{ -1, 0, -1 }";
    };
    const music = map.props.music;
    if (!SONGS.some((s) => s.name === music)) throw new Error(`${where}: no song "${music}"`);
    const display = map.props.display ? `"${map.props.display}"` : "nullptr";
    const encounters = map.props.encounters ? Object.keys(ENCOUNTERS).indexOf(map.props.encounters) : -1;
    if (map.props.encounters && encounters < 0)
      throw new Error(`${where}: no encounter table "${map.props.encounters}"`);
    const backdrop = BACKDROPS.indexOf((map.props.backdrop ?? "marsh") as (typeof BACKDROPS)[number]);
    if (backdrop < 0) throw new Error(`${where}: no battle backdrop "${map.props.backdrop}"`);
    const pools = map.props.pool_encounters ? Object.keys(ENCOUNTERS).indexOf(map.props.pool_encounters) : -1;
    if (map.props.pool_encounters && pools < 0)
      throw new Error(`${where}: no encounter table "${map.props.pool_encounters}"`);
    entries.push(
      [
        `    { ${display}, ${map.width}, ${map.height},`,
        `      ${layerOf.get(`${w.name}_ground`)}, ${layerOf.get(`${w.name}_over`)},`,
        `      ${w.x / 8}, ${w.y / 8}, ${families.indexOf(w.family as string)},`,
        `      ${w.name}_behaviours,`,
        `      ${array("warp_data", "warps", warps)},`,
        `      ${array("npc_data", "npcs", npcs)},`,
        `      ${array("sign_data", "signs", signs)},`,
        `      ${array("trigger_data", "triggers", triggers)},`,
        `      ${array("light_data", "lights", lights)},`,
        `      ${array("dark_data", "darks", darks)},`,
        `      ${array("candle_data", "candles", candles)}, ${candlelit},`,
        `      ${SIDES.map(connection).join(", ")},`,
        `      ${w.indoor}, ${encounters}, ${pools}, ${backdrop}, ${variant ? `&${w.name}_variant` : "nullptr"},`,
        `      ${map.props.sleeper ? map.props.sleeper.split(" ").map(Number).join(", ") : "-1, -1"}, music::track::${music} }`,
      ].join("\n"),
    );
  }
  if (!start) throw new Error("no map has a start object");

  // the dex's habitats come from encounter tables, or a map's rare list for scripted encounters
  const habitats = Object.keys(MONSTERS).map((monster) => {
    const places: string[] = [];
    for (const w of world) {
      const { props } = w.map;
      if (!props.display) continue;
      if (props.rare?.split(/\s+/).includes(monster)) places.push(props.display);
      for (const table of [props.encounters, props.pool_encounters]) {
        if (!table) continue;
        const { day, night } = ENCOUNTERS[table];
        const byDay = day.some((s) => s.monster === monster);
        const byNight = night.some((s) => s.monster === monster);
        if (!byDay && !byNight) continue;
        const place = byDay ? props.display : `${props.display} (night)`;
        if (!places.includes(place) && !places.includes(props.display)) places.push(place);
      }
    }
    return places.join(", ");
  });

  const generated = "// generated by tools/maps.ts; do not edit";
  writeFileSync(
    join(paths.include, "nk_maps.h"),
    [
      generated,
      "#ifndef NK_MAPS_H",
      "#define NK_MAPS_H",
      "",
      '#include "bn_color.h"',
      '#include "map_data.h"',
      "",
      "namespace nk::maps",
      "{",
      "",
      "// tiles (16 px) of margin painted round each map",
      `constexpr int margin = ${MARGIN};`,
      `constexpr int count = ${world.length};`,
      "",
      "enum id : uint8_t",
      "{",
      ...world.map((w) => `    ${w.name},`),
      "};",
      "",
      "extern const map_data all[];",
      "// each monster's places for the dex (data::monsters' order), empty where it's unknown",
      "extern const char* const habitats[];",
      "// each family's palette: every outdoor map shares one, each interior has its own",
      "extern const palette_data palettes[];",
      "",
      "// the surf's three foam colours (and nothing else's): the field cycles them outdoors",
      `constexpr bn::color surf[] = { ${colours(R.surf.map((c: number) => P.unpack(c) as Rgb))} };`,
      "",
      "// where a new game starts: map, column, row",
      "struct start_data",
      "{",
      "    int map;",
      "    int x;",
      "    int y;",
      "};",
      "",
      `constexpr start_data start = { ${start} };`,
      "",
      "}",
      "",
      "#endif",
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(paths.source, "nk_maps.cpp"),
    [
      generated,
      '#include "nk_maps.h"',
      "",
      ...headers,
      "",
      "namespace nk::maps",
      "{",
      "",
      "namespace",
      "{",
      ...palettes,
      ...cpp,
      "}",
      "",
      "const palette_data palettes[] = {",
      `${paletteEntries.join(",\n")},`,
      "};",
      "",
      "const char* const habitats[] = {",
      ...habitats.map((h) => `    ${JSON.stringify(h)},`),
      "};",
      "",
      "const map_data all[] = {",
      `${entries.join(",\n")},`,
      "};",
      "",
      "}",
      "",
    ].join("\n"),
  );

  const quote = (s: string) => JSON.stringify(s).replace(/\\f/g, "\\f");
  writeFileSync(
    join(paths.include, "nk_script_data.h"),
    [
      "// generated by tools/script.ts from scripts/*.nks; do not edit",
      "#ifndef NK_SCRIPT_DATA_H",
      "#define NK_SCRIPT_DATA_H",
      "",
      '#include "bn_common.h"',
      "",
      "namespace nk::script_data",
      "{",
      "",
      "enum class op : uint8_t",
      "{",
      ...OPS.map((o) => `    ${o}_,`),
      "};",
      "",
      "// rounded up to whole bytes, for bn::bitset",
      `constexpr int flags_count = ${Math.max(8, Math.ceil(scripts.flags.length / 8) * 8)};`,
      `constexpr int vars_count = ${Math.max(1, scripts.vars.length)};`,
      "",
      "namespace flag",
      "{",
      ...scripts.flags.map((f, i) => `    constexpr int ${f} = ${i};`),
      "}",
      "",
      "namespace var",
      "{",
      ...scripts.vars.map((v, i) => `    constexpr int ${v} = ${i};`),
      "}",
      "",
      "extern const uint8_t code[];",
      "extern const uint16_t starts[];",
      "// text box pages: lines split by \\n, pages by \\f",
      "extern const char* const strings[];",
      "",
      "}",
      "",
      "#endif",
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(paths.source, "nk_script_data.cpp"),
    [
      "// generated by tools/script.ts from scripts/*.nks; do not edit",
      '#include "nk_script_data.h"',
      "",
      "namespace nk::script_data",
      "{",
      "",
      `const uint8_t code[] = { ${scripts.code.join(", ")} };`,
      `const uint16_t starts[] = { ${scripts.starts.join(", ")} };`,
      "const char* const strings[] = {",
      ...scripts.strings.map((s) => `    ${quote(s)},`),
      "};",
      "",
      "}",
      "",
    ].join("\n"),
  );
  console.log(`  scripts: ${scripts.ids.size}, ${scripts.flags.length} flags, ${scripts.strings.length} strings`);
}
