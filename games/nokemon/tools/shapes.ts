// authors every map as shapes (maps/*.tmx): `bun tools/shapes.ts` rewrites them all. the .tmx files
// are what the game builds from; this is how they're made. units are cells unless noted.
import { writeFileSync } from "node:fs";
import { writeTmx } from "./tmx.ts";

const ROOT = new URL("..", import.meta.url).pathname;

type P2 = [number, number];
type Obj = {
  name: string;
  type: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  props?: Record<string, string>;
};

class Map_ {
  shapes: any[] = [];
  objects: any[] = [];
  n = new Map<string, number>();
  constructor(
    public W: number,
    public H: number,
  ) {}
  name(kind: string) {
    const i = (this.n.get(kind) ?? 0) + 1;
    this.n.set(kind, i);
    return `${kind}_${i}`;
  }
  base(kind: string, props: Record<string, string> = {}, name?: string) {
    return { id: 0, name: name ?? this.name(kind), type: kind, x: 0, y: 0, w: 1, h: 1, props };
  }
  /** a rectangle of cells, inclusive */
  rect(
    kind: string,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    props: Record<string, string> = {},
    name?: string,
  ) {
    this.shapes.push({
      ...this.base(kind, props, name),
      shape: "rect",
      px: x0 * 16,
      py: y0 * 16,
      pw: (x1 - x0 + 1) * 16,
      ph: (y1 - y0 + 1) * 16,
    });
  }
  /** a polygon, its points in cells (fractions allowed) */
  poly(kind: string, pts: P2[], props: Record<string, string> = {}) {
    const p = pts.map(([x, y]) => [Math.round(x * 16), Math.round(y * 16)] as P2);
    this.shapes.push({
      ...this.base(kind, props),
      shape: "polygon",
      px: p[0][0],
      py: p[0][1],
      pw: 0,
      ph: 0,
      points: p,
    });
  }
  /** a polyline through points in cells */
  line(kind: string, pts: P2[], props: Record<string, string> = {}) {
    const p = pts.map(([x, y]) => [Math.round(x * 16), Math.round(y * 16)] as P2);
    this.shapes.push({
      ...this.base(kind, props),
      shape: "polyline",
      px: p[0][0],
      py: p[0][1],
      pw: 0,
      ph: 0,
      points: p,
    });
  }
  /** a thing standing in a cell */
  at(kind: string, x: number, y: number, props: Record<string, string> = {}) {
    this.shapes.push({ ...this.base(kind, props), shape: "point", px: x * 16 + 8, py: y * 16 + 8, pw: 0, ph: 0 });
  }
  /** a fence through cell centres */
  fence(cells: P2[]) {
    this.line(
      "fence",
      cells.map(([x, y]) => [x + 0.5, y + 0.5] as P2),
    );
  }
  obj(o: Obj) {
    const w = o.w ?? 1;
    const h = o.h ?? 1;
    this.objects.push({
      id: 0,
      name: o.name,
      type: o.type,
      x: o.x,
      y: o.y,
      w,
      h,
      px: o.x * 16,
      py: o.y * 16,
      pw: w * 16,
      ph: h * 16,
      shape: "rect",
      props: o.props ?? {},
    });
  }
  write(file: string, props: Record<string, string>) {
    const xml = writeTmx({
      width: this.W,
      height: this.H,
      props,
      shapes: this.shapes,
      objects: this.objects,
      preview: { source: `../gen/previews/${file}.png`, x: 0, y: 0, w: this.W * 16, h: this.H * 16 },
    });
    writeFileSync(`${ROOT}maps/${file}.tmx`, xml);
    console.log("wrote", file);
  }
}

// --- hollowmere: 30x26 ------------------------------------------------------------------------
{
  const m = new Map_(30, 26);
  // forest round the edges, open to the north at 13..16
  m.rect("forest", 0, 0, 12, 1);
  m.rect("forest", 17, 0, 29, 1);
  m.rect("forest", 0, 2, 1, 25);
  m.rect("forest", 28, 2, 29, 11);
  m.rect("forest", 2, 22, 8, 25);
  // the marsh: east and south-east, an inlet to the north, the flood across the south path
  m.poly("water", [
    [24.2, 12.7],
    [25.6, 12.5],
    [26.8, 13.1],
    [27.1, 14.6],
    [28.4, 14.9],
    [31, 14.6],
    [31, 27.5],
    [9.6, 27.5],
    [9.8, 23.4],
    [11.6, 22.8],
    [13.4, 23.1],
    [15.2, 22.7],
    [17.1, 23.0],
    [18.7, 22.6],
    [19.1, 20.8],
    [18.8, 18.9],
    [19.2, 16.9],
    [18.9, 15.2],
    [20.6, 14.8],
    [22.4, 15.1],
    [24.0, 14.7],
  ]);
  // an island, with a dead tree on it
  m.poly("land", [
    [25.1, 21.2],
    [26.6, 20.8],
    [28.0, 21.4],
    [28.1, 23.4],
    [27.2, 25.0],
    [25.6, 24.8],
    [24.9, 23.1],
  ]);
  // paths: north out of the village to the square and on south to the flood; branches to the houses
  m.line(
    "path",
    [
      [15, -1.5],
      [15, 11],
      [14.4, 13.2],
      [15, 15],
      [15, 21.6],
    ],
    { width: "30" },
  );
  m.poly("path", [
    [11.2, 11.1],
    [13.5, 10.8],
    [16.6, 11.2],
    [17.1, 12.4],
    [16.8, 14.0],
    [13.8, 14.2],
    [11.0, 13.9],
    [10.8, 12.4],
  ]);
  m.line(
    "path",
    [
      [6.5, 6.9],
      [6.6, 8.4],
      [9.5, 8.6],
      [15, 8.4],
    ],
    { width: "26" },
  );
  m.line(
    "path",
    [
      [15, 9],
      [19, 9.2],
      [23, 8.8],
      [25.5, 9],
      [25.5, 6.9],
    ],
    { width: "26" },
  );
  m.line(
    "path",
    [
      [5.5, 18.9],
      [5.6, 20.4],
      [9.5, 20.6],
      [15, 20.3],
    ],
    { width: "24" },
  );
  // houses: home with its door at (6,6); the lab, door at (25,6); the shut house, door at (5,18)
  m.rect("house", 5, 3, 9, 6, { style: "home", door: "1", windows: "3" }, "home");
  m.rect("house", 22, 3, 27, 6, { style: "lab", door: "3", windows: "1,4" }, "lab");
  m.rect("house", 3, 15, 6, 18, { style: "shut", door: "2", windows: "0" }, "shut_house");
  // the home yard's fence, with a gap for the path
  m.fence([
    [3, 3],
    [3, 10],
    [5, 10],
  ]);
  m.fence([
    [8, 10],
    [9, 10],
  ]);
  m.at("lantern", 20, 12);
  m.at("signpost", 12, 2);
  m.at("signpost", 17, 20);
  m.rect("boardwalk", 18, 19, 26, 19);
  // edith's deck, and the boardwalk south over the flood to greywash shore
  m.rect("boardwalk", 21, 7, 27, 7);
  m.rect("boardwalk", 14, 21, 15, 25);
  // reeds along the banks
  m.poly("reeds", [
    [19.2, 14.5],
    [22.6, 14.4],
    [22.8, 15.8],
    [19.6, 15.9],
  ]);
  m.poly("reeds", [
    [22.8, 15.6],
    [24.4, 15.5],
    [24.2, 16.8],
    [22.9, 16.7],
  ]);
  m.poly("reeds", [
    [26.6, 13.6],
    [28.3, 13.9],
    [28.2, 15.4],
    [26.9, 15.2],
  ]);
  m.poly("reeds", [
    [18.6, 21.4],
    [20.2, 21.2],
    [20.4, 23.6],
    [18.8, 23.5],
  ]);
  m.poly("reeds", [
    [21.4, 20.6],
    [23.2, 20.9],
    [22.9, 23.8],
    [21.3, 23.5],
  ]);
  m.poly("reeds", [
    [10.4, 22.6],
    [12.4, 22.4],
    [12.2, 24.0],
    [10.6, 23.8],
  ]);
  m.poly("reeds", [
    [16.4, 22.5],
    [18.2, 22.4],
    [18.0, 23.8],
    [16.6, 23.9],
  ]);
  m.poly("reeds", [
    [19.8, 12.8],
    [21.0, 12.7],
    [20.9, 13.9],
    [19.9, 13.8],
  ]);
  m.poly("reeds", [
    [2.2, 19.7],
    [3.8, 19.6],
    [3.6, 20.9],
    [2.4, 20.8],
  ]);
  m.at("stump", 9, 12);
  m.at("rock", 22, 13);
  m.at("dead_tree", 4, 13);
  m.at("dead_tree", 26, 23);

  m.obj({ name: "home_door", type: "warp", x: 6, y: 6, props: { to: "home", dest: "home_exit", exit: "down" } });
  // edith on her deck with the three jars, until she's walked the player to the shore
  m.obj({
    name: "edith",
    type: "npc",
    x: 24,
    y: 7,
    props: { sprite: "edith", facing: "down", script: "edith", hide_if: "chose_starter" },
  });
  m.obj({
    name: "jar_mossling",
    type: "npc",
    x: 21,
    y: 7,
    props: { sprite: "jar", facing: "down", script: "jar_mossling", hide_if: "chose_starter" },
  });
  m.obj({
    name: "jar_ashling",
    type: "npc",
    x: 22,
    y: 7,
    props: { sprite: "jar", facing: "down", script: "jar_ashling", hide_if: "chose_starter" },
  });
  m.obj({
    name: "jar_fogling",
    type: "npc",
    x: 23,
    y: 7,
    props: { sprite: "jar", facing: "down", script: "jar_fogling", hide_if: "chose_starter" },
  });
  m.obj({
    name: "edith_call",
    type: "trigger",
    x: 20,
    y: 2,
    w: 1,
    h: 12,
    props: { script: "edith_call", unless: "edith_explained" },
  });
  m.obj({
    name: "edith_door",
    type: "warp",
    x: 25,
    y: 6,
    props: { to: "edith_house", dest: "edith_exit", exit: "down" },
  });
  // the gates: north until edith has given the jars, south until she's walked the player there
  m.obj({
    name: "gate_north",
    type: "npc",
    x: 13,
    y: 2,
    props: { sprite: "villager", facing: "right", script: "gate_north", hide_if: "got_jars" },
  });
  m.obj({
    name: "north_gate",
    type: "trigger",
    x: 14,
    y: 2,
    w: 3,
    h: 1,
    props: { script: "north_gate", unless: "got_jars" },
  });
  m.obj({
    name: "gate_south",
    type: "npc",
    x: 13,
    y: 21,
    props: { sprite: "townsfolk_a", facing: "right", script: "gate_south", hide_if: "chose_starter" },
  });
  m.obj({
    name: "south_gate",
    type: "trigger",
    x: 14,
    y: 22,
    w: 2,
    h: 1,
    props: { script: "south_gate", unless: "chose_starter" },
  });
  m.obj({ name: "cloak", type: "npc", x: 4, y: 5, props: { sprite: "cloak", facing: "up", script: "cloak_home" } });
  m.obj({ name: "town_sign", type: "sign", x: 12, y: 2, props: { script: "town_sign" } });
  m.obj({ name: "flood_sign", type: "sign", x: 17, y: 20, props: { script: "flood_sign" } });
  m.obj({ name: "jetty", type: "sign", x: 27, y: 19, props: { script: "jetty" } });
  m.obj({ name: "lantern", type: "sign", x: 20, y: 12, props: { script: "lantern" } });
  m.obj({ name: "shut_door", type: "sign", x: 5, y: 18, props: { script: "shut_house" } });
  m.obj({
    name: "fog_thicker",
    type: "trigger",
    x: 6,
    y: 8,
    w: 2,
    h: 1,
    props: { script: "fog_thicker", unless: "seen_fog" },
  });
  m.obj({ name: "lantern_light", type: "light", x: 20, y: 11 });
  m.obj({ name: "home_window", type: "light", x: 8, y: 6 });
  m.obj({ name: "lab_window_1", type: "light", x: 23, y: 6 });
  m.obj({ name: "lab_window_2", type: "light", x: 26, y: 6 });
  m.write("hollowmere", { display: "Hollowmere", border: "forest", north: "route1 3", south: "greywash_shore -4" });
}

// --- route 1: 24x40, north of hollowmere ------------------------------------------------------
{
  const m = new Map_(24, 40);
  m.rect("forest", 0, 0, 2, 39);
  m.rect("forest", 21, 0, 23, 39);
  m.rect("forest", 3, 0, 9, 1);
  m.rect("forest", 13, 0, 20, 1);
  m.rect("forest", 3, 34, 8, 39);
  m.rect("forest", 15, 35, 20, 39);
  m.rect("forest", 17, 3, 20, 10);
  // the road, winding up from hollowmere to wirefield
  m.line(
    "path",
    [
      [12, 41.5],
      [12, 34],
      [11.6, 32.2],
      [9.5, 32],
      [8, 31],
      [8.1, 23],
      [8.4, 21.4],
      [11, 21],
      [14.6, 21.2],
      [15, 19],
      [15, 10],
      [14.6, 8.4],
      [12, 8],
      [11, 6.5],
      [11, -1.5],
    ],
    { width: "30" },
  );
  m.rect("tall_grass", 10, 24, 16, 29);
  m.rect("tall_grass", 3, 11, 9, 17);
  m.rect("tall_grass", 17, 12, 20, 15);
  m.line("ledge", [
    [8, 18.5],
    [13, 18.5],
  ]);
  m.line("ledge", [
    [16, 30.5],
    [21, 30.5],
  ]);
  m.at("signpost", 14, 37);
  m.at("signpost", 13, 3);
  m.at("rock", 5, 25);
  m.at("rock", 18, 22);
  m.at("stump", 4, 20);
  m.at("dead_tree", 5, 7);
  m.at("dead_tree", 16, 34);
  m.obj({ name: "route_sign", type: "sign", x: 14, y: 37, props: { script: "route1_sign" } });
  m.obj({ name: "north_sign", type: "sign", x: 13, y: 3, props: { script: "route1_north_sign" } });
  // trainers: wren off the road's west side (walk the east edge to slip past), hal and alma by the bends
  m.obj({
    name: "wren",
    type: "npc",
    x: 4,
    y: 28,
    props: { sprite: "moth_catcher", facing: "right", script: "wren", trainer: "wren" },
  });
  m.obj({
    name: "hal",
    type: "npc",
    x: 12,
    y: 12,
    props: { sprite: "rambler", facing: "right", script: "hal", trainer: "hal" },
  });
  m.obj({
    name: "alma",
    type: "npc",
    x: 19,
    y: 17,
    props: { sprite: "birdwatcher", facing: "left", script: "alma", trainer: "alma" },
  });
  m.write("route1", {
    display: "Route 1",
    encounters: "route1",
    border: "forest",
    south: "hollowmere -3",
    north: "wirefield -4",
  });
}

// --- greywash shore: 40x26, south of hollowmere. the flood and the boardwalk come down from the
// village; a low cliff with a gap for the path; grey sand and dunes; the sea along the south, which
// has cut the east off at the lighthouse; rock pools to the west, and the wreck ---------------------
{
  const m = new Map_(40, 26);
  m.rect("pines", 0, 0, 12, 4);
  m.rect("pines", 34, 0, 39, 7);
  m.rect("pines", 0, 5, 1, 14);
  // the flood, carried on from hollowmere, with the boardwalk over it
  m.poly("water", [
    [12.5, -1],
    [34.5, -1],
    [34.5, 2.6],
    [30.2, 3.2],
    [26.4, 2.7],
    [22.1, 3.4],
    [17.6, 2.9],
    [14.2, 3.5],
    [12.5, 2.4],
  ]);
  m.rect("boardwalk", 18, 0, 19, 3);
  m.poly("reeds", [
    [22.6, 3.6],
    [24.8, 3.5],
    [24.6, 4.8],
    [22.8, 4.8],
  ]);
  m.poly("reeds", [
    [14.6, 3.6],
    [16.4, 3.7],
    [16.2, 4.8],
    [14.8, 4.8],
  ]);
  m.poly("reeds", [
    [28.6, 3.4],
    [31.2, 3.3],
    [31.0, 4.6],
    [28.8, 4.5],
  ]);
  // the cliff between the grass and the beach, open where the path comes down
  m.rect("cliff", 2, 7, 16, 8, { lip: "grass" });
  m.rect("cliff", 22, 7, 33, 8, { lip: "grass" });
  m.line(
    "path",
    [
      [19, 3.5],
      [19.1, 6.4],
      [18.8, 8.6],
      [19, 10.5],
    ],
    { width: "28" },
  );
  // the beach: grey sand from the cliff to the sea, dunes, the sea, and the shelf of rock pools
  m.poly("sand", [
    [-1, 8.6],
    [41, 8.6],
    [41, 22],
    [-1, 22],
  ]);
  m.poly("dune_grass", [
    [3.2, 9.4],
    [11.8, 9.2],
    [12.4, 12.6],
    [9.6, 13.6],
    [3.6, 13.2],
  ]);
  m.poly("dune_grass", [
    [24.6, 9.3],
    [32.6, 9.4],
    [32.2, 12.8],
    [27.4, 13.4],
    [24.4, 12.0],
  ]);
  m.poly("dune_grass", [
    [14.2, 9.4],
    [16.6, 9.3],
    [16.4, 11.6],
    [14.4, 11.8],
  ]);
  m.poly("sea", [
    [-1, 20.6],
    [3.2, 20.2],
    [8.6, 19.6],
    [13.4, 20.1],
    [18.8, 19.5],
    [24.2, 20.2],
    [29.6, 19.4],
    [33.8, 18.2],
    [36.4, 15.6],
    [37.2, 12.4],
    [37.8, 8.6],
    [41, 8.2],
    [41, 27],
    [-1, 27],
  ]);
  m.poly("rock_pool", [
    [1.4, 15.6],
    [6.8, 15.2],
    [8.2, 17.4],
    [7.6, 21.6],
    [1.2, 21.8],
    [0.6, 18.2],
  ]);
  m.rect("wreck", 9, 15, 14, 17);
  m.rect("lighthouse", 34, 9, 36, 11, { door: "1", height: "120" });
  m.at("rock", 16, 17);
  m.at("rock", 30, 17);
  m.at("rock", 22, 18);
  m.at("pine", 4, 5);
  m.at("pine", 33, 5);

  m.obj({ name: "beach_sign", type: "sign", x: 21, y: 5, props: { script: "beach_sign" } });
  m.at("signpost", 21, 5);
  m.obj({ name: "lighthouse_door", type: "sign", x: 35, y: 11, props: { script: "lighthouse_door" } });
  m.obj({ name: "wreck_bow", type: "sign", x: 11, y: 17, props: { script: "wreck" } });
  m.obj({ name: "wreck_stern", type: "sign", x: 13, y: 17, props: { script: "wreck" } });
  // edith, a step ahead of the player as they come off the boardwalk; the cloak down the beach
  m.obj({
    name: "edith",
    type: "npc",
    x: 19,
    y: 1,
    props: { sprite: "edith", facing: "down", script: "shore_battle", show_if: "chose_starter", hide_if: "shore_done" },
  });
  m.obj({
    name: "cloak_beach",
    type: "npc",
    x: 24,
    y: 16,
    props: { sprite: "cloak", facing: "left", script: "cloak_beach", show_if: "chose_starter", hide_if: "shore_done" },
  });
  m.write("greywash_shore", {
    display: "Greywash Shore",
    encounters: "greywash_dunes",
    pool_encounters: "greywash_pools",
    backdrop: "shore",
    border: "forest",
    north: "hollowmere 4",
  });
}

// --- edith's house: 11x10, a retired researcher's cottage-lab: limewashed stone, flagstones, shelves of
// specimen jars, a microscope bench, her charts pinned up, a stove, plants everywhere -------------------
{
  const m = new Map_(11, 10);
  m.rect(
    "room",
    1,
    0,
    9,
    9,
    { doors: "4", windows: "3", wall: "stone", wall_tint: "bone", floor: "flagstones", trim: "dark", damp: "0.35" },
    "room",
  );
  m.rect("furniture", 1, 2, 2, 2, { item: "specimens" });
  m.rect("furniture", 3, 2, 3, 2, { item: "bookcase", wood: "oak" });
  m.rect("furniture", 5, 0, 6, 1, { item: "map" });
  m.rect("furniture", 7, 2, 7, 2, { item: "stove" });
  m.rect("furniture", 8, 2, 8, 2, { item: "plant", kind: "palm" });
  m.rect("furniture", 9, 2, 9, 2, { item: "plant", kind: "fern" });
  m.rect("furniture", 9, 0, 9, 1, { item: "marks" });
  m.rect("furniture", 1, 0, 1, 1, { item: "cobweb" });
  m.rect("furniture", 1, 4, 3, 4, { item: "microscope" });
  m.rect("furniture", 2, 5, 2, 5, { item: "chair", facing: "up", wood: "pine" });
  m.rect("furniture", 7, 4, 8, 4, { item: "table", set: "papers", wood: "oak" });
  m.rect("furniture", 8, 5, 8, 5, { item: "chair", facing: "up" });
  m.rect("furniture", 4, 6, 6, 7, { item: "rug", kind: "oriental", tint: "green" });
  m.rect("furniture", 1, 6, 1, 6, { item: "plant", kind: "rubber" });
  m.rect("furniture", 9, 4, 9, 4, { item: "plant", kind: "herb" });
  m.rect("furniture", 1, 8, 1, 8, { item: "plant", kind: "herb" });
  m.rect("furniture", 2, 8, 2, 8, { item: "crate", stack: "false" });
  m.rect("furniture", 9, 7, 9, 7, { item: "plant", kind: "spike" });
  m.rect("furniture", 9, 8, 9, 8, { item: "plant", kind: "ivy" });
  m.rect("furniture", 5, 8, 5, 8, { item: "mat" });
  m.obj({ name: "edith_exit", type: "warp", x: 5, y: 9, props: { to: "hollowmere", dest: "edith_door", exit: "up" } });
  m.obj({ name: "edith_back", type: "spot", x: 5, y: 6, props: { facing: "up" } });
  m.obj({
    name: "edith_home",
    type: "npc",
    x: 5,
    y: 5,
    props: { sprite: "edith", facing: "down", script: "edith_home", show_if: "shore_done" },
  });
  m.obj({ name: "edith_notes", type: "sign", x: 7, y: 4, props: { script: "edith_notes" } });
  m.obj({ name: "edith_shelf", type: "sign", x: 1, y: 2, props: { script: "edith_shelf" } });
  m.write("edith_house", { indoor: "true", border: "void" });
}

// --- wirefield: 32x28, north of route 1. the radio tower and its station on a gravel plot at the top,
// the substation (the gym) to the west, the shop, two houses, a gravel square with the lantern, and
// poles carrying the wires up to the tower ---------------------------------------------------------
{
  const m = new Map_(32, 28);
  m.rect("forest", 0, 0, 13, 1);
  m.rect("forest", 17, 0, 31, 1);
  m.rect("forest", 0, 2, 1, 27);
  m.rect("forest", 30, 2, 31, 27);
  m.rect("forest", 2, 26, 13, 27);
  m.rect("forest", 16, 26, 29, 27);
  // the road through, the square, the plots, and paths to the doors
  m.line(
    "path",
    [
      [15, 29.5],
      [15, -1.5],
    ],
    { width: "30" },
  );
  m.poly("gravel", [
    [11.4, 11.4],
    [19.6, 11.2],
    [20.2, 13.6],
    [19.4, 16.0],
    [11.6, 15.8],
    [10.8, 13.4],
  ]);
  m.poly("gravel", [
    [17.2, 2.2],
    [28.6, 2.2],
    [28.8, 7.8],
    [17.0, 7.8],
  ]);
  m.poly("gravel", [
    [2.4, 8.6],
    [10.6, 8.6],
    [10.8, 15.6],
    [2.2, 15.6],
  ]);
  m.line(
    "path",
    [
      [6.5, 15.4],
      [6.6, 16.6],
      [14.5, 16.6],
    ],
    { width: "24" },
  );
  m.line(
    "path",
    [
      [23.5, 20.4],
      [23.4, 21.4],
      [16, 21.4],
    ],
    { width: "24" },
  );
  m.line(
    "path",
    [
      [5.5, 22.4],
      [5.6, 23.4],
      [14.5, 23.4],
    ],
    { width: "24" },
  );
  m.line(
    "path",
    [
      [27.5, 14.4],
      [27.4, 15.4],
      [16, 15.4],
    ],
    { width: "24" },
  );
  // the buildings
  m.rect("radio_tower", 17, 4, 20, 6, { height: "150" });
  m.rect("house", 22, 3, 27, 6, { style: "station", door: "1", windows: "3,4" }, "station");
  m.rect("house", 3, 10, 9, 14, { style: "substation", door: "3", windows: "1,5" }, "gym");
  m.rect("house", 21, 16, 25, 19, { style: "shop", door: "2", windows: "0,4" }, "shop");
  m.rect("house", 3, 18, 7, 21, { style: "home", door: "2", windows: "4" }, "house_a");
  m.rect("house", 25, 10, 29, 13, { style: "home", door: "2", windows: "0" }, "house_b");
  // the wires: from the substation up past the square to the tower, and along the road south
  m.line("wire", [
    [11.5, 9.5],
    [11.5, 6.5],
    [16.5, 7.5],
  ]);
  m.line("wire", [
    [16.5, 24.5],
    [16.5, 18.5],
    [12.5, 17.5],
  ]);
  m.at("lantern", 18, 13);
  m.at("signpost", 13, 24);
  m.at("signpost", 10, 16);
  m.at("signpost", 21, 7);
  m.at("rock", 28, 21);
  m.at("stump", 26, 23);
  m.at("tree", 3, 3);
  m.at("tree", 8, 4);
  m.at("dead_tree", 5, 6);
  m.poly("tall_grass", [
    [24.2, 21.6],
    [28.6, 21.4],
    [28.8, 24.6],
    [24.4, 24.4],
  ]);

  m.obj({
    name: "gym_door",
    type: "warp",
    x: 6,
    y: 14,
    props: { to: "wirefield_gym", dest: "gym_exit", exit: "down" },
  });
  m.obj({
    name: "shop_door",
    type: "warp",
    x: 23,
    y: 19,
    props: { to: "wirefield_shop", dest: "shop_exit", exit: "down" },
  });
  m.obj({
    name: "house_a_door",
    type: "warp",
    x: 5,
    y: 21,
    props: { to: "wirefield_house_a", dest: "house_a_exit", exit: "down" },
  });
  m.obj({
    name: "house_b_door",
    type: "warp",
    x: 27,
    y: 13,
    props: { to: "wirefield_house_b", dest: "house_b_exit", exit: "down" },
  });
  m.obj({ name: "town_sign", type: "sign", x: 13, y: 24, props: { script: "wirefield_sign" } });
  m.obj({ name: "gym_sign", type: "sign", x: 10, y: 16, props: { script: "gym_sign" } });
  m.obj({ name: "radio_sign", type: "sign", x: 21, y: 7, props: { script: "radio_sign" } });
  m.obj({ name: "station_door", type: "sign", x: 23, y: 6, props: { script: "station_door" } });
  m.obj({
    name: "station_door",
    type: "warp",
    x: 23,
    y: 6,
    props: { to: "wirefield_station_1f", dest: "station_exit", exit: "down", locked: "station_key" },
  });
  m.obj({ name: "lantern", type: "sign", x: 18, y: 13, props: { script: "lantern" } });
  m.obj({ name: "lantern_light", type: "light", x: 18, y: 12 });
  m.obj({ name: "shop_window", type: "light", x: 21, y: 19 });
  m.obj({ name: "house_a_window", type: "light", x: 7, y: 21 });
  // the guard at the road north, and the townsfolk
  m.obj({
    name: "guard",
    type: "npc",
    x: 13,
    y: 2,
    props: { sprite: "guard", facing: "right", script: "guard", hide_if: "radio_fixed" },
  });
  // once the radio's fixed and the bridge mended, he stands aside
  m.obj({
    name: "guard_aside",
    type: "npc",
    x: 13,
    y: 3,
    props: { sprite: "guard", facing: "up", script: "guard", show_if: "radio_fixed" },
  });
  m.obj({
    name: "bridge_out",
    type: "trigger",
    x: 14,
    y: 2,
    w: 3,
    h: 1,
    props: { script: "bridge_out", unless: "radio_fixed" },
  });
  m.obj({
    name: "lineman",
    type: "npc",
    x: 9,
    y: 17,
    props: { sprite: "townsfolk_a", facing: "down", move: "look", script: "wirefield_lineman" },
  });
  m.obj({
    name: "listener",
    type: "npc",
    x: 25,
    y: 7,
    props: { sprite: "townsfolk_b", facing: "left", script: "wirefield_listener" },
  });
  m.obj({
    name: "child",
    type: "npc",
    x: 20,
    y: 22,
    props: { sprite: "townsfolk_c", facing: "down", move: "wander", script: "wirefield_child" },
  });
  m.obj({
    name: "gardener",
    type: "npc",
    x: 28,
    y: 16,
    props: { sprite: "villager", facing: "left", move: "look", script: "wirefield_gardener" },
  });
  m.obj({
    name: "walker",
    type: "npc",
    x: 17,
    y: 20,
    props: { sprite: "townsfolk_d", facing: "up", move: "look", script: "wirefield_walker" },
  });
  m.write("wirefield", { display: "Wirefield", backdrop: "town", border: "forest", south: "route1 4" });
}

// --- wirefield gym: 15x22, a substation in the dark: breeze block, concrete, cable trays, transformers
// fenced off. three sections light from the door inward, each by a fuse box in the one before; a
// lineworker waits in each, and lizzy at the breakers at the top ------------------------------------
{
  const m = new Map_(15, 22);
  m.rect(
    "room",
    1,
    0,
    13,
    21,
    {
      doors: "6",
      wall: "concrete",
      wall_tint: "stone",
      dado: "paint",
      dado_tint: "teal",
      floor: "concrete",
      damp: "0.2",
    },
    "room",
  );
  m.rect("furniture", 1, 0, 13, 1, { item: "cable_tray" });
  m.rect("furniture", 5, 1, 9, 1, { item: "switchgear", rise: "12" });
  m.rect("furniture", 1, 2, 2, 2, { item: "transformer" });
  m.rect("furniture", 12, 2, 13, 2, { item: "transformer" });
  // the walls between the sections, with a gap at alternate ends
  m.rect("furniture", 4, 7, 5, 7, { item: "transformer" });
  m.rect("furniture", 6, 7, 9, 7, { item: "railing" });
  m.rect("furniture", 10, 7, 11, 7, { item: "switchgear" });
  m.rect("furniture", 12, 7, 13, 7, { item: "transformer" });
  m.rect("furniture", 1, 12, 2, 12, { item: "switchgear" });
  m.rect("furniture", 3, 12, 4, 12, { item: "transformer" });
  m.rect("furniture", 5, 12, 8, 12, { item: "railing" });
  m.rect("furniture", 9, 12, 10, 12, { item: "transformer" });
  m.rect("furniture", 1, 17, 2, 17, { item: "transformer" });
  m.rect("furniture", 3, 17, 5, 17, { item: "railing" });
  m.rect("furniture", 9, 17, 11, 17, { item: "railing" });
  m.rect("furniture", 12, 17, 13, 17, { item: "switchgear" });
  m.rect("furniture", 1, 18, 1, 18, { item: "switch" });
  m.rect("furniture", 13, 13, 13, 13, { item: "switch" });
  m.rect("furniture", 1, 8, 1, 8, { item: "switch" });
  m.rect("furniture", 3, 18, 5, 18, { item: "hazard" });
  m.rect("furniture", 9, 18, 11, 18, { item: "hazard" });
  m.rect("furniture", 1, 13, 10, 13, { item: "hazard" });
  m.rect("furniture", 4, 8, 13, 8, { item: "hazard" });
  m.rect("furniture", 3, 3, 11, 3, { item: "hazard" });
  m.rect("furniture", 3, 15, 9, 15, { item: "cables" });
  m.rect("furniture", 5, 10, 11, 10, { item: "cables" });
  m.rect("furniture", 3, 5, 5, 5, { item: "cables" });
  m.rect("furniture", 13, 19, 13, 19, { item: "crate", stack: "true" });
  m.rect("furniture", 13, 20, 13, 20, { item: "crate", stack: "false" });
  m.rect("furniture", 12, 20, 12, 20, { item: "crate", kind: "box" });
  m.rect("furniture", 1, 20, 1, 20, { item: "barrel" });
  m.rect("furniture", 6, 20, 8, 20, { item: "mat" });
  m.obj({ name: "gym_exit", type: "warp", x: 7, y: 21, props: { to: "wirefield", dest: "gym_door", exit: "up" } });
  m.obj({ name: "switch_1", type: "sign", x: 1, y: 18, props: { script: "gym_switch_1" } });
  m.obj({ name: "switch_2", type: "sign", x: 13, y: 13, props: { script: "gym_switch_2" } });
  m.obj({ name: "switch_3", type: "sign", x: 1, y: 8, props: { script: "gym_switch_3" } });
  m.obj({ name: "dark_1", type: "dark", x: 0, y: 13, w: 15, h: 5, props: { unless: "gym_lit_1" } });
  m.obj({ name: "dark_2", type: "dark", x: 0, y: 8, w: 15, h: 5, props: { unless: "gym_lit_2" } });
  m.obj({ name: "dark_3", type: "dark", x: 0, y: 0, w: 15, h: 8, props: { unless: "gym_lit_3" } });
  m.obj({
    name: "guide",
    type: "npc",
    x: 9,
    y: 19,
    props: { sprite: "townsfolk_b", facing: "left", script: "gym_guide" },
  });
  m.obj({
    name: "pell",
    type: "npc",
    x: 11,
    y: 15,
    props: { sprite: "lineworker", facing: "left", script: "pell", trainer: "pell" },
  });
  m.obj({
    name: "rhys",
    type: "npc",
    x: 3,
    y: 10,
    props: { sprite: "lineworker", facing: "right", script: "rhys", trainer: "rhys" },
  });
  m.obj({
    name: "nell",
    type: "npc",
    x: 11,
    y: 5,
    props: { sprite: "lineworker", facing: "left", script: "nell", trainer: "nell" },
  });
  m.obj({ name: "lizzy", type: "npc", x: 7, y: 2, props: { sprite: "lizzy", facing: "down", script: "lizzy" } });
  m.write("wirefield_gym", { indoor: "true", backdrop: "substation", border: "void" });
}

// --- wirefield shop: 11x9, a general store: the clerk behind the counter, shelves of jars and tins,
// checkered lino, crates and a barrel, the notice board ------------------------------------------------
{
  const m = new Map_(11, 9);
  m.rect(
    "room",
    1,
    0,
    9,
    8,
    { doors: "4", wall: "panelling", wall_tint: "green", floor: "checker", trim: "dark" },
    "room",
  );
  m.rect("furniture", 1, 2, 2, 2, { item: "shop_shelf" });
  m.rect("furniture", 3, 2, 4, 2, { item: "shop_shelf" });
  m.rect("furniture", 5, 0, 6, 1, { item: "notice_board" });
  m.rect("furniture", 7, 2, 9, 2, { item: "shop_shelf" });
  m.rect("furniture", 1, 4, 3, 4, { item: "counter", tint: "green" });
  m.rect("furniture", 4, 3, 4, 3, { item: "crate", kind: "box", stack: "false" });
  m.rect("furniture", 9, 5, 9, 5, { item: "barrel" });
  m.rect("furniture", 9, 6, 9, 6, { item: "crate", stack: "true" });
  m.rect("furniture", 8, 6, 8, 6, { item: "crate", kind: "box" });
  m.rect("furniture", 1, 6, 1, 6, { item: "barrel" });
  m.rect("furniture", 1, 7, 1, 7, { item: "plant", kind: "spike" });
  m.rect("furniture", 7, 5, 8, 5, { item: "table", cloth: "cream", set: "bowl", wood: "pine" });
  m.rect("furniture", 5, 7, 5, 7, { item: "mat" });
  m.obj({ name: "shop_exit", type: "warp", x: 5, y: 8, props: { to: "wirefield", dest: "shop_door", exit: "up" } });
  m.obj({ name: "clerk", type: "npc", x: 2, y: 3, props: { sprite: "clerk", facing: "down", script: "clerk" } });
  m.obj({
    name: "shopper",
    type: "npc",
    x: 8,
    y: 3,
    props: { sprite: "townsfolk_c", facing: "up", script: "shopper" },
  });
  m.write("wirefield_shop", { indoor: "true", border: "void" });
}

// --- wirefield house a: 11x9, a lineworker's: faded striped paper, pine boards, a workbench under a
// pegboard of tools, cable on the floor, a narrow bed -------------------------------------------------
{
  const m = new Map_(11, 9);
  m.rect(
    "room",
    1,
    0,
    9,
    8,
    {
      doors: "4",
      windows: "4",
      wall: "wallpaper",
      paper: "stripe",
      wall_tint: "blue",
      floor: "boards",
      floor_tint: "pine",
      damp: "0.25",
    },
    "room",
  );
  m.rect("furniture", 1, 0, 2, 1, { item: "pegboard" });
  m.rect("furniture", 1, 2, 2, 2, { item: "workbench" });
  m.rect("furniture", 3, 2, 3, 2, { item: "radio", lit: "true" });
  m.rect("furniture", 7, 2, 7, 2, { item: "stove" });
  m.rect("furniture", 8, 2, 8, 2, { item: "wardrobe", wood: "pine" });
  m.rect("furniture", 9, 2, 9, 3, { item: "bed", tint: "blue" });
  m.rect("furniture", 5, 0, 6, 1, { item: "picture", kind: "sea" });
  m.rect("furniture", 2, 4, 5, 6, { item: "rug", kind: "runner", tint: "plum" });
  m.rect("furniture", 3, 5, 4, 5, { item: "table", wood: "pine", set: "bowl" });
  m.rect("furniture", 5, 5, 5, 5, { item: "chair", facing: "left", wood: "pine" });
  m.rect("furniture", 2, 5, 2, 5, { item: "chair", facing: "right", wood: "pine" });
  m.rect("furniture", 1, 7, 1, 7, { item: "crate", stack: "true" });
  m.rect("furniture", 2, 7, 2, 7, { item: "barrel" });
  m.rect("furniture", 6, 6, 8, 7, { item: "cables" });
  m.rect("furniture", 9, 7, 9, 7, { item: "plant", kind: "dead" });
  m.rect("furniture", 5, 7, 5, 7, { item: "mat" });
  m.obj({
    name: "house_a_exit",
    type: "warp",
    x: 5,
    y: 8,
    props: { to: "wirefield", dest: "house_a_door", exit: "up" },
  });
  m.obj({
    name: "house_a_folk",
    type: "npc",
    x: 6,
    y: 4,
    props: { sprite: "townsfolk_a", facing: "down", move: "look", script: "wirefield_house_a" },
  });
  m.obj({ name: "house_a_radio", type: "sign", x: 3, y: 2, props: { script: "wirefield_radio" } });
  m.write("wirefield_house_a", { indoor: "true", border: "void" });
}

// --- wirefield house b: 11x9, an older couple's parlour: damask over a panelled dado, a figured carpet,
// the dresser of crockery, two armchairs at the fire, the longcase clock, the piano -------------------
{
  const m = new Map_(11, 9);
  m.rect(
    "room",
    1,
    0,
    9,
    8,
    {
      doors: "4",
      wall: "wallpaper",
      paper: "damask",
      wall_tint: "green",
      dado: "panelling",
      floor: "carpet",
      floor_tint: "wine",
    },
    "room",
  );
  m.rect("furniture", 1, 2, 2, 2, { item: "dresser" });
  m.rect("furniture", 3, 2, 3, 2, { item: "tall_clock" });
  m.rect("furniture", 4, 0, 4, 1, { item: "window", curtains: "wine" });
  m.rect("furniture", 5, 0, 5, 1, { item: "picture", kind: "portrait", crooked: "true" });
  m.rect("furniture", 6, 2, 7, 2, { item: "hearth" });
  m.rect("furniture", 9, 0, 9, 1, { item: "picture", kind: "marsh" });
  m.rect("furniture", 9, 2, 9, 2, { item: "lamp" });
  m.rect("furniture", 5, 4, 8, 6, { item: "rug", kind: "oriental", tint: "blue" });
  m.rect("furniture", 5, 4, 5, 4, { item: "armchair", facing: "right", tint: "wine" });
  m.rect("furniture", 8, 4, 8, 4, { item: "armchair", facing: "left", tint: "mustard" });
  m.rect("furniture", 9, 5, 9, 5, { item: "radio" });
  m.rect("furniture", 1, 5, 2, 5, { item: "piano" });
  m.rect("furniture", 1, 7, 1, 7, { item: "plant", kind: "spike", pot: "cream" });
  m.rect("furniture", 9, 7, 9, 7, { item: "plant", kind: "fern", pot: "cream" });
  m.rect("furniture", 5, 7, 5, 7, { item: "mat" });
  m.obj({
    name: "house_b_exit",
    type: "warp",
    x: 5,
    y: 8,
    props: { to: "wirefield", dest: "house_b_door", exit: "up" },
  });
  m.obj({
    name: "house_b_folk",
    type: "npc",
    x: 3,
    y: 4,
    props: { sprite: "villager", facing: "down", move: "look", script: "wirefield_house_b" },
  });
  m.obj({ name: "house_b_radio", type: "sign", x: 9, y: 5, props: { script: "wirefield_radio" } });
  m.write("wirefield_house_b", { indoor: "true", border: "void" });
}

// --- the radio station, ground floor: 18x11, a dusty reception (front desk, a bench, a dead plant, the
// notice board) and through a doorway the office (desks, filing cabinets, papers everywhere), the stairs
// up at the back. everything left mid-shift --------------------------------------------------------------
{
  const m = new Map_(18, 11);
  m.rect(
    "room",
    1,
    0,
    9,
    10,
    {
      doors: "2",
      windows: "5",
      wall: "tile",
      wall_tint: "water",
      dado: "paint",
      dado_tint: "slate",
      floor: "checker",
      damp: "0.6",
    },
    "room",
  );
  m.rect(
    "room",
    10,
    0,
    16,
    10,
    { windows: "3", wall: "plaster", wall_tint: "fog", floor: "boards", floor_tint: "grey", trim: "grey", damp: "0.8" },
    "office",
  );
  m.rect("furniture", 9, 0, 9, 10, { item: "partition", doors: "6", wall: "tile", wall_tint: "water", trim: "grey" });
  m.rect("furniture", 1, 0, 2, 1, { item: "notice_board" });
  m.rect("furniture", 1, 2, 2, 2, { item: "bench" });
  m.rect("furniture", 3, 2, 3, 2, { item: "plant", kind: "dead" });
  m.rect("furniture", 7, 0, 8, 1, { item: "picture", kind: "sea", crooked: "true" });
  m.rect("furniture", 8, 2, 8, 2, { item: "lamp", lit: "false" });
  m.rect("furniture", 1, 0, 1, 1, { item: "cobweb" });
  m.rect("furniture", 8, 0, 8, 1, { item: "cobweb", corner: "right" });
  m.rect("furniture", 5, 5, 7, 5, { item: "counter", set: "desk", tint: "plum", wood: "dark" });
  m.rect("furniture", 6, 4, 6, 4, { item: "broken_chair" });
  m.rect("furniture", 1, 7, 3, 8, { item: "papers" });
  m.rect("furniture", 6, 7, 7, 8, { item: "papers" });
  m.rect("furniture", 8, 9, 8, 9, { item: "plant", kind: "dead", pot: "steel" });
  m.rect("furniture", 1, 9, 1, 9, { item: "crate", kind: "box", stack: "true" });
  m.rect("furniture", 3, 9, 3, 9, { item: "mat" });
  m.rect("furniture", 10, 2, 10, 2, { item: "filing_cabinet" });
  m.rect("furniture", 11, 2, 11, 2, { item: "filing_cabinet", open: "false" });
  m.rect("furniture", 12, 2, 12, 2, { item: "filing_cabinet" });
  m.rect("furniture", 14, 0, 15, 1, { item: "notice_board" });
  m.rect("furniture", 16, 0, 16, 1, { item: "stairs_up" });
  m.rect("furniture", 11, 4, 12, 4, { item: "desk", steel: "true", set: "typewriter,phone" });
  m.rect("furniture", 12, 3, 12, 3, { item: "chair", wood: "grey" });
  m.rect("furniture", 14, 4, 15, 4, { item: "desk", steel: "true", set: "papers,lamp,plate", lit: "false" });
  m.rect("furniture", 15, 6, 15, 6, { item: "broken_chair", wood: "grey" });
  m.rect("furniture", 10, 6, 13, 8, { item: "papers" });
  m.rect("furniture", 14, 8, 16, 9, { item: "papers" });
  m.rect("furniture", 16, 9, 16, 9, { item: "crate", kind: "box" });
  m.rect("furniture", 10, 0, 10, 1, { item: "cobweb" });
  m.obj({
    name: "station_exit",
    type: "warp",
    x: 3,
    y: 10,
    props: { to: "wirefield", dest: "station_door", exit: "up" },
  });
  m.obj({
    name: "stairs_up",
    type: "warp",
    x: 16,
    y: 1,
    props: { to: "wirefield_station_2f", dest: "stairs_down", exit: "down" },
  });
  m.obj({ name: "office_papers", type: "sign", x: 14, y: 4, props: { script: "office_papers" } });
  m.write("wirefield_station_1f", { indoor: "true", backdrop: "substation", border: "void" });
}

// --- the radio station, upstairs: 14x14, the studio (the radio desk and its microphone, the mixing desk,
// shelves of records, a window into the transmitter room) and the transmitter room behind it, its
// cabinet of valves against the back wall, faintly glowing --------------------------------------------
{
  const m = new Map_(14, 14);
  m.rect(
    "room",
    1,
    0,
    12,
    6,
    { wall: "concrete", wall_tint: "slate", floor: "concrete", damp: "0.5" },
    "transmitter_room",
  );
  m.rect(
    "room",
    1,
    6,
    12,
    13,
    {
      openings: "9",
      wall: "panelling",
      wall_tint: "wood",
      floor: "carpet",
      floor_tint: "blue",
      trim: "dark",
      damp: "0.4",
    },
    "studio",
  );
  m.rect("furniture", 1, 0, 12, 1, { item: "cable_tray" });
  m.rect("furniture", 4, 2, 7, 2, { item: "transmitter" });
  m.rect("furniture", 1, 2, 2, 2, { item: "switchgear" });
  m.rect("furniture", 11, 2, 11, 2, { item: "crate" });
  m.rect("furniture", 12, 2, 12, 2, { item: "crate", kind: "box", stack: "true" });
  m.rect("furniture", 8, 4, 11, 4, { item: "cables" });
  m.rect("furniture", 12, 0, 12, 1, { item: "cobweb", corner: "right" });
  m.rect("furniture", 3, 6, 5, 7, { item: "window", view: "glow", wood: "dark" });
  m.rect("furniture", 1, 6, 1, 7, { item: "cobweb" });
  m.rect("furniture", 11, 8, 12, 8, { item: "record_shelves" });
  m.rect("furniture", 1, 8, 1, 8, { item: "stairs_down" });
  m.rect("furniture", 3, 8, 3, 8, { item: "chair", wood: "dark" });
  m.rect("furniture", 2, 9, 4, 9, { item: "radio_desk", lit: "true" });
  m.rect("furniture", 6, 9, 8, 9, { item: "mixing_desk", lit: "false" });
  m.rect("furniture", 7, 8, 7, 8, { item: "chair", wood: "dark" });
  m.rect("furniture", 10, 10, 10, 10, { item: "microphone" });
  m.rect("furniture", 12, 11, 12, 11, { item: "plant", kind: "dead" });
  m.rect("furniture", 2, 11, 2, 11, { item: "broken_chair", wood: "dark" });
  m.rect("furniture", 4, 11, 8, 12, { item: "papers" });
  m.rect("furniture", 11, 12, 12, 12, { item: "crate", kind: "box" });
  m.obj({
    name: "stairs_down",
    type: "warp",
    x: 1,
    y: 8,
    props: { to: "wirefield_station_1f", dest: "stairs_up", exit: "down" },
  });
  for (const x of [4, 5, 6, 7]) m.obj({ name: `transmitter_${x}`, type: "sign", x, y: 2, props: { script: "transmitter" } });
  for (const x of [2, 3, 4])
    m.obj({ name: `station_radio_${x}`, type: "sign", x, y: 9, props: { script: "station_radio" } });
  // knocked out, deadair is back in the transmitter once the player comes back through to it
  m.obj({ name: "transmitter_wakes", type: "trigger", x: 10, y: 6, w: 1, h: 1, props: { script: "transmitter_wakes" } });
  m.write("wirefield_station_2f", { indoor: "true", backdrop: "substation", border: "void" });
}

// --- home: 11x10, a father and son's kitchen-living room: limewash over a panelled dado, worn boards, the
// range in the corner, dad's chair and his tea table with the radio, the player's bed in an alcove ------
{
  const m = new Map_(11, 10);
  m.rect(
    "room",
    1,
    0,
    9,
    9,
    {
      doors: "4",
      windows: "5",
      wall: "plaster",
      wall_tint: "bone",
      dado: "panelling",
      floor: "boards",
      floor_tint: "oak",
      damp: "0.15",
    },
    "room",
  );
  m.rect("furniture", 8, 0, 8, 2, { item: "partition", wall: "plaster", wall_tint: "bone", dado: "panelling" });
  m.rect("furniture", 1, 2, 2, 2, { item: "range" });
  m.rect("furniture", 3, 2, 3, 2, { item: "sink" });
  m.rect("furniture", 4, 2, 4, 2, { item: "cupboard" });
  m.rect("furniture", 5, 0, 5, 1, { item: "clock" });
  m.rect("furniture", 7, 2, 7, 2, { item: "bookcase" });
  m.rect("furniture", 9, 0, 9, 1, { item: "picture", kind: "sea" });
  m.rect("furniture", 9, 2, 9, 3, { item: "bed", patch: "true", tint: "green" });
  m.rect("furniture", 1, 4, 5, 6, { item: "rug", kind: "rag" });
  m.rect("furniture", 1, 5, 1, 5, { item: "lamp" });
  m.rect("furniture", 2, 5, 2, 5, { item: "armchair", facing: "right", tint: "green" });
  m.rect("furniture", 3, 5, 4, 5, { item: "table", set: "radio", wood: "dark" });
  m.rect("furniture", 7, 5, 7, 5, { item: "chair", facing: "up" });
  m.rect("furniture", 1, 8, 1, 8, { item: "plant", kind: "fern" });
  m.rect("furniture", 9, 8, 9, 8, { item: "barrel" });
  m.rect("furniture", 5, 8, 5, 8, { item: "mat" });
  m.obj({ name: "home_exit", type: "warp", x: 5, y: 9, props: { to: "hollowmere", dest: "home_door", exit: "up" } });
  m.obj({ name: "start", type: "start", x: 8, y: 3 });
  m.obj({ name: "radio", type: "sign", x: 3, y: 5, props: { script: "radio" } });
  m.obj({ name: "table", type: "sign", x: 4, y: 5, props: { script: "radio" } });
  m.obj({ name: "bed", type: "sign", x: 9, y: 3, props: { script: "bed" } });
  m.obj({ name: "bed_head", type: "sign", x: 9, y: 2, props: { script: "bed" } });
  m.obj({ name: "clock", type: "sign", x: 5, y: 1, props: { script: "clock" } });
  m.obj({ name: "hearth", type: "sign", x: 1, y: 2, props: { script: "hearth" } });
  m.obj({ name: "hearth_2", type: "sign", x: 2, y: 2, props: { script: "hearth" } });
  m.obj({ name: "shelf", type: "sign", x: 7, y: 2, props: { script: "shelf" } });
  // dad by his chair, and his good morning on the player's first step
  m.obj({ name: "father", type: "npc", x: 5, y: 5, props: { sprite: "father", facing: "left", script: "father" } });
  m.obj({
    name: "morning",
    type: "trigger",
    x: 1,
    y: 2,
    w: 9,
    h: 7,
    props: { script: "father_morning", unless: "met_father" },
  });
  m.write("home", { indoor: "true", border: "void" });
}
