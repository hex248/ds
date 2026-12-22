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

/** what plays where. the road's changes after dark, and everything's does once the world has emptied */
const MUSIC: Record<string, string[]> = {
  hollowmere: ["hollowmere", "home", "edith_house"],
  road: ["route1", "route2", "route3", "route4"],
  wirefield: ["wirefield", "wirefield_gym", "wirefield_shop", "wirefield_house_a", "wirefield_house_b"],
  gravenhurst: ["gravenhurst", "gravenhurst_chapel", "gravenhurst_shop"],
  brinemouth: ["brinemouth", "brinemouth_gym", "brinemouth_widow", "brinemouth_shop"],
  greywash: ["greywash_shore"],
  abandoned: [
    "wirefield_station_1f",
    "wirefield_station_2f",
    "gravenhurst_school",
    "brinemouth_chapel",
    "lighthouse_landing",
    "lighthouse_lantern",
  ],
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
    const music = Object.keys(MUSIC).find((song) => MUSIC[song].includes(file));
    if (!music) throw new Error(`${file} has no music`);
    const xml = writeTmx({
      width: this.W,
      height: this.H,
      props: { ...props, music },
      shapes: this.shapes,
      objects: this.objects,
      preview: { source: `../gen/previews/${file}.png`, x: 0, y: 0, w: this.W * 16, h: this.H * 16 },
    });
    writeFileSync(`${ROOT}maps/${file}.tmx`, xml);
    console.log("wrote", file);
  }
}

/** something left behind in the empty world, where its owner stood */
function trace(m: Map_, name: string, x: number, y: number, sprite: string, script: string) {
  m.obj({
    name,
    type: "npc",
    x,
    y,
    props: { sprite, script, facing: "down", show_if: "world_empty", remains: "true" },
  });
}

function cloak(m: Map_, name: string, x: number, y: number, facing: string, flag: string, nightOnly = false) {
  m.obj({
    name,
    type: "npc",
    x,
    y,
    props: {
      sprite: "cloak",
      facing,
      script: name,
      show_if: flag,
      hide_if: "game_finished",
      night_only: String(nightOnly),
    },
  });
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
  m.obj({
    name: "cloak",
    type: "npc",
    x: 4,
    y: 5,
    props: { sprite: "cloak", facing: "up", script: "cloak_home", show_if: "shore_done", hide_if: "game_finished" },
  });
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
  trace(m, "slippers", 13, 21, "prop_slippers", "hollowmere_slippers");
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
  m.poly(
    "land",
    [
      [34.8, 12.3],
      [37.6, 10],
      [42.5, 9.8],
      [43, 13.8],
      [41, 14.9],
      [37.2, 14.8],
      [35.1, 14],
    ],
    { state: "alternate" },
  );
  m.line(
    "path",
    [
      [35, 13],
      [37.2, 12.3],
      [40.5, 11.4],
    ],
    { width: "25", state: "alternate" },
  );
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
  m.obj({ name: "lighthouse_return", type: "spot", x: 35, y: 12, props: { facing: "down" } });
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
  cloak(m, "cloak_shore_count", 28, 14, "down", "badge_tide", true);
  cloak(m, "cloak_shore_call", 30, 13, "down", "badge_tide", true);
  cloak(m, "cloak_shore_wait", 30, 15, "down", "badge_tide", true);
  // the finale: everyone at the water's edge, once the world has emptied
  const gathered = (name: string, x: number, y: number, sprite: string) =>
    m.obj({ name, type: "npc", x, y, props: { sprite, facing: "down", show_if: "world_empty", remains: "true" } });
  gathered("gil_beach", 20, 18, "gil_unhooded");
  gathered("dad_beach", 23, 16, "father");
  gathered("edith_beach", 19, 16, "edith");
  gathered("lizzy_beach", 25, 16, "lizzy");
  gathered("willow_beach", 17, 16, "willow");
  gathered("fishwife_beach", 27, 17, "fishwife");
  gathered("vicar_beach", 15, 16, "vicar");
  gathered("gravedigger_beach", 29, 16, "gravedigger");
  for (const [i, [x, y]] of [
    [18, 18],
    [16, 18],
    [26, 18],
    [28, 18],
    [30, 18],
  ].entries())
    gathered(`cloak_beach_${i + 1}`, x, y, "cloak");
  // the cloaks they drop, a step behind them
  for (const [i, x] of [18, 16, 26, 28, 30].entries())
    m.obj({
      name: `dropped_${i + 1}`,
      type: "npc",
      x: x + 1,
      y: 18,
      props: { sprite: "prop_cloak", facing: "down", hidden: "true", remains: "true" },
    });
  for (const x of [19, 20, 21, 22, 23])
    m.obj({ name: `sleeper_sea_${x}`, type: "sign", x, y: 20, props: { script: "sleeper_sea" } });
  m.obj({ name: "beach_wake", type: "spot", x: 19, y: 8, props: { facing: "down" } });
  m.obj({
    name: "gathering",
    type: "trigger",
    x: 0,
    y: 10,
    w: 40,
    h: 9,
    props: { script: "beach_gathering", needs: "world_empty", unless: "sleeper_beaten" },
  });
  m.write("greywash_shore", {
    display: "Greywash Shore",
    encounters: "greywash_dunes",
    pool_encounters: "greywash_pools",
    backdrop: "shore",
    sleeper: "21 21",
    border: "forest",
    north: "hollowmere 4",
    east: "route4 -26",
    east_locked: "badge_tide",
    variant: "badge_tide",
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
  cloak(m, "cloak_wire_window", 27, 9, "up", "badge_filament");
  cloak(m, "cloak_wire_roof", 3, 11, "right", "badge_vigil", true);
  trace(m, "boots", 9, 17, "prop_boots", "wirefield_boots");
  m.write("wirefield", {
    display: "Wirefield",
    backdrop: "town",
    border: "forest",
    south: "route1 4",
    north: "route2 7",
  });
}

// --- route 2: 60x24, north of wirefield. the road crosses the river by the mended bridge, runs east
// down a hedged lane through a gate (maud keeps it), over the heath past the standing stone, above the
// peat bog and its boardwalks, and climbs steps up gravenhurst's hill to the east edge ---------------
{
  const m = new Map_(60, 24);
  // the woods round it, closed but for the road south to wirefield and east to gravenhurst; their
  // edges wander, biting into the fields and the heath and standing back from them
  m.poly("forest", [
    [-1, -1],
    [61, -1],
    [61, 4.0],
    [58.2, 4.0],
    [57.7, 2.6],
    [56.3, 2.0],
    [53.4, 1.9],
    [50.8, 2.3],
    [48.6, 1.8],
    [46.6, 2.1],
    [44.4, 1.9],
    [42.2, 1.6],
    [40.4, 2.4],
    [38.6, 2.8],
    [37.0, 2.1],
    [35.0, 1.8],
    [33.4, 2.7],
    [32.2, 3.3],
    [31.0, 2.4],
    [29.0, 1.8],
    [27.4, 2.0],
    [25.8, 1.7],
    [24.4, 2.3],
    [23.0, 3.1],
    [21.0, 3.3],
    [19.2, 2.4],
    [17.0, 2.2],
    [15.2, 3.1],
    [13.0, 3.3],
    [11.0, 2.6],
    [9.4, 2.4],
    [9.1, 4.0],
    [9.5, 5.6],
    [9.0, 7.95],
    [6.95, 8.0],
    [6.9, 9.0],
    [6.6, 10.4],
    [6.95, 12.0],
    [6.6, 13.8],
    [6.9, 15.5],
    [-1, 15.6],
  ]);
  m.poly("forest", [
    [-1, 18.0],
    [3, 17.9],
    [6.2, 18.0],
    [6.9, 19.5],
    [6.6, 21.5],
    [6.95, 23.0],
    [6.9, 25],
    [-1, 25],
  ]);
  m.poly("forest", [
    [9.25, 17.9],
    [12, 18.3],
    [15, 17.8],
    [18.5, 18.4],
    [21.5, 17.9],
    [23.6, 18.0],
    [24.2, 20.6],
    [26.0, 21.8],
    [28.5, 21.6],
    [29.6, 20.6],
    [31.2, 19.9],
    [32.4, 20.8],
    [34.2, 21.2],
    [35.0, 22.0],
    [37, 22.2],
    [38.6, 21.4],
    [40, 21.9],
    [41.6, 21.3],
    [43.5, 21.9],
    [45.0, 21.4],
    [45.2, 19.5],
    [44.8, 18.0],
    [44.4, 16.8],
    [45.0, 15.9],
    [46.4, 15.0],
    [47.2, 14.2],
    [50.0, 14.7],
    [53.0, 14.2],
    [55.5, 14.5],
    [57.6, 13.8],
    [57.9, 11.0],
    [57.9, 8.0],
    [61, 8.0],
    [61, 25],
    [9.25, 25],
  ]);
  m.at("tree", 37, 3);
  // the river, in from the west and on into the bog
  m.poly("water", [
    [-1, 15.8],
    [3.2, 15.6],
    [6.4, 15.9],
    [10.2, 15.6],
    [14.6, 15.9],
    [18.8, 15.6],
    [22.4, 15.8],
    [25, 15.4],
    [25, 18.1],
    [21.6, 18.2],
    [17.2, 18.0],
    [12.4, 18.3],
    [8.6, 18.1],
    [4.4, 18.4],
    [-1, 18.2],
  ]);
  m.poly("reeds", [
    [1.6, 15.2],
    [4.6, 15.1],
    [4.8, 16.4],
    [1.8, 16.5],
  ]);
  m.poly("reeds", [
    [11.2, 17.6],
    [14.4, 17.5],
    [14.2, 18.6],
    [11.4, 18.7],
  ]);
  m.poly("reeds", [
    [19.6, 17.5],
    [23.2, 17.4],
    [23.4, 18.6],
    [19.8, 18.6],
  ]);
  // the heath, ragged at its edges, thinning into the grass round it
  m.poly("heath", [
    [26.2, 3.4],
    [28.0, 2.6],
    [30.0, 3.2],
    [33.2, 2.9],
    [36.5, 2.5],
    [39.8, 3.0],
    [42.2, 2.7],
    [43.1, 4.0],
    [42.0, 5.4],
    [42.9, 7.0],
    [41.0, 8.0],
    [42.4, 9.6],
    [41.6, 10.9],
    [38.5, 11.5],
    [35.0, 11.2],
    [33.6, 10.3],
    [31.4, 11.0],
    [28.8, 10.4],
    [26.8, 11.0],
    [26.0, 9.6],
    [27.4, 8.3],
    [26.2, 7.2],
    [27.2, 5.9],
    [25.9, 4.8],
  ]);
  // the bog: an uneven shore, cut-over peat under the bank with pools in it, cotton grass on the wet
  // ground, reeds at its edges, and the islet out in the south-east
  m.poly("bog", [
    [23.3, 15.2],
    [23.6, 13.2],
    [24.4, 12.1],
    [27.0, 11.9],
    [30.5, 12.0],
    [34.6, 11.9],
    [36.0, 12.6],
    [37.4, 12.2],
    [39.0, 12.5],
    [40.4, 11.95],
    [42.6, 12.0],
    [44.4, 12.4],
    [44.9, 13.6],
    [45.7, 14.5],
    [46.0, 15.3],
    [45.0, 15.9],
    [44.4, 16.8],
    [44.8, 18.0],
    [45.2, 19.5],
    [45.0, 21.4],
    [43.5, 21.9],
    [41.6, 21.3],
    [40, 21.9],
    [38.6, 21.4],
    [37, 22.2],
    [35.0, 22.0],
    [34.2, 21.2],
    [32.4, 20.8],
    [31.2, 19.9],
    [29.6, 20.6],
    [28.5, 21.6],
    [26.0, 21.8],
    [24.2, 20.6],
    [23.6, 18.0],
  ]);
  m.poly("peat", [
    [23.9, 11.5],
    [34.9, 11.5],
    [35.2, 12.4],
    [34.6, 13.6],
    [33.4, 14.2],
    [31.6, 15.05],
    [29.4, 15.1],
    [28.0, 14.6],
    [26.4, 15.0],
    [24.8, 14.6],
    [23.9, 13.8],
  ]);
  m.poly("cotton_grass", [
    [24.9, 13.0],
    [26.2, 12.6],
    [27.3, 13.1],
    [27.5, 14.2],
    [26.6, 14.9],
    [25.3, 14.6],
  ]);
  m.poly("cotton_grass", [
    [31.0, 12.3],
    [32.5, 12.0],
    [33.6, 12.4],
    [33.3, 13.6],
    [31.8, 13.9],
    [31.1, 13.4],
  ]);
  m.poly("cotton_grass", [
    [30.3, 17.2],
    [31.8, 16.95],
    [33.4, 17.2],
    [33.8, 18.2],
    [32.6, 18.9],
    [30.8, 18.6],
  ]);
  m.poly("cotton_grass", [
    [35.9, 13.6],
    [37.2, 12.9],
    [39.2, 13.0],
    [40.0, 13.9],
    [39.6, 15.4],
    [38.0, 15.95],
    [36.2, 15.6],
  ]);
  m.poly("cotton_grass", [
    [43.1, 13.4],
    [44.0, 12.9],
    [44.9, 13.7],
    [44.6, 14.9],
    [43.4, 15.0],
  ]);
  m.poly("cotton_grass", [
    [25.0, 18.2],
    [26.4, 17.6],
    [28.2, 18.0],
    [28.0, 19.6],
    [26.5, 20.0],
    [25.2, 19.5],
  ]);
  m.poly("cotton_grass", [
    [24.2, 16.3],
    [25.6, 16.0],
    [26.2, 16.9],
    [25.0, 17.3],
  ]);
  m.poly(
    "bog",
    [
      [27.6, 12.4],
      [28.9, 12.2],
      [29.4, 13.0],
      [28.7, 13.7],
      [27.7, 13.5],
    ],
    { pool: "true" },
  );
  m.poly(
    "bog",
    [
      [33.6, 12.9],
      [34.4, 12.8],
      [34.6, 13.5],
      [33.8, 13.7],
    ],
    { pool: "true" },
  );
  m.poly(
    "bog",
    [
      [25.6, 13.6],
      [26.3, 13.5],
      [26.4, 14.1],
      [25.7, 14.2],
    ],
    { pool: "true" },
  );
  m.poly("land", [
    [41.8, 19.1],
    [42.6, 18.7],
    [43.8, 18.8],
    [44.3, 19.8],
    [44.0, 21.0],
    [42.9, 21.2],
    [41.9, 20.6],
  ]);
  m.poly("reeds", [
    [34.8, 11.9],
    [36.4, 11.8],
    [36.2, 12.8],
    [34.9, 12.9],
  ]);
  m.poly("reeds", [
    [24.2, 20.4],
    [28.6, 20.6],
    [28.4, 21.9],
    [24.4, 21.9],
  ]);
  m.poly("reeds", [
    [28.4, 15.2],
    [29.8, 15.1],
    [29.8, 16.4],
    [28.6, 16.5],
  ]);
  m.poly("reeds", [
    [39.5, 21.0],
    [41.6, 20.9],
    [41.4, 21.9],
    [39.6, 21.9],
  ]);
  m.poly("reeds", [
    [43.8, 17.2],
    [44.8, 17.0],
    [45.0, 19.0],
    [44.4, 19.4],
  ]);
  m.poly("land", [
    [38.2, 17.8],
    [39.3, 17.4],
    [40.1, 17.9],
    [39.8, 18.7],
    [38.6, 18.8],
  ]);
  // the road: north over the bridge, east down the lane, over the heath, up the steps and away east
  m.line(
    "path",
    [
      [8, 24.5],
      [8, 11],
      [8.4, 9.9],
      [9.6, 9.5],
      [11, 9.5],
    ],
    { width: "30" },
  );
  m.line(
    "path",
    [
      [10, 9.5],
      [25, 9.5],
    ],
    { width: "20" },
  );
  m.line(
    "path",
    [
      [24.5, 9.5],
      [27, 9.0],
      [32, 8.6],
      [38, 8.7],
      [42.5, 9.0],
      [44.3, 10.3],
      [45.3, 12.2],
      [47, 12.9],
      [50.5, 13.0],
      [51.6, 12.3],
      [52, 10],
      [52.4, 8.6],
      [54, 7],
      [56, 6.2],
      [60.5, 6],
    ],
    { width: "26" },
  );
  m.rect("bridge", 7, 15, 8, 18);
  // the hedged lane and the fields either side: maud's gate in the cross-hedge, a gap into the north
  // field worn by sheep, a field gate shut on the south one, oaks standing in the hedges
  m.line("hedge", [
    [9.5, 7.5],
    [20.5, 7.5],
  ]);
  m.line("hedge", [
    [22.5, 7.5],
    [24.5, 7.5],
    [24.5, 2.5],
  ]);
  m.line("hedge", [
    [10.5, 15.5],
    [10.5, 11.5],
    [12.5, 11.5],
  ]);
  m.line("hedge", [
    [14.5, 11.5],
    [23.5, 11.5],
    [23.5, 15.5],
  ]);
  m.line("hedge", [
    [16.5, 2.5],
    [16.5, 8.5],
  ]);
  m.line("hedge", [
    [16.5, 10.5],
    [16.5, 15.5],
  ]);
  m.at("gate", 16, 9, { leaf: "1,-1" });
  m.at("gate", 13, 11, { hedge: "across", shut: "true" });
  m.at("oak", 16, 4);
  m.at("oak", 19, 11);
  m.poly("path", [
    [21.0, 7.3],
    [21.4, 6.6],
    [22.3, 6.4],
    [22.9, 5.7],
    [23.6, 5.9],
    [23.7, 6.9],
    [23.2, 7.4],
  ]);
  m.rect("tall_grass", 12, 10, 14, 10);
  m.rect("tall_grass", 19, 8, 22, 8);
  m.at("tree", 12, 4);
  m.at("tree", 20, 4);
  m.at("dead_tree", 19, 13);
  m.at("stump", 13, 13);
  // the heath: dusky heather, gorse, a few rocks, and the stone on its rise
  m.poly(
    "tall_grass",
    [
      [25.4, 2.2],
      [27.2, 1.9],
      [29.6, 2.4],
      [31.0, 3.6],
      [30.2, 5.4],
      [28.0, 6.0],
      [26.2, 5.3],
      [25.2, 3.8],
    ],
    { kind: "heather" },
  );
  m.poly(
    "tall_grass",
    [
      [38.4, 2.4],
      [40.8, 2.0],
      [43.4, 2.6],
      [43.9, 4.6],
      [42.2, 5.8],
      [39.6, 5.5],
      [38.0, 4.2],
    ],
    { kind: "heather" },
  );
  m.poly(
    "tall_grass",
    [
      [35.4, 10.0],
      [37.6, 9.8],
      [40.4, 10.2],
      [41.0, 11.3],
      [38.6, 11.8],
      [35.8, 11.6],
    ],
    { kind: "heather" },
  );
  m.poly(
    "tall_grass",
    [
      [30.5, 6.6],
      [32.6, 6.3],
      [33.4, 7.6],
      [31.4, 7.9],
    ],
    { kind: "heather" },
  );
  m.at("standing_stone", 35, 4);
  m.at("gorse", 26, 7);
  m.at("gorse", 28, 7);
  m.at("gorse", 33, 6);
  m.at("gorse", 39, 7);
  m.at("gorse", 43, 7);
  m.at("rock", 36, 2);
  m.at("rock", 42, 10);
  m.at("dead_tree", 37, 7);
  // the peat bank over the cut-over ground, turves drying on top, and the walkways over the bog
  m.line(
    "ledge",
    [
      [25, 11.5],
      [34, 11.5],
    ],
    { kind: "peat" },
  );
  m.at("turf", 27, 10);
  m.at("turf", 31, 10);
  m.rect("boardwalk", 30, 15, 30, 15, { kind: "bog" });
  m.rect("boardwalk", 30, 16, 41, 16, { kind: "bog" });
  m.rect("boardwalk", 41, 12, 41, 15, { kind: "bog" });
  m.rect("boardwalk", 35, 17, 35, 20, { kind: "bog" });
  // the old way: from the end of jed's boardwalk to the islet, a hand under the water
  m.line("sunken", [
    [36.5, 19.5],
    [37.5, 19.5],
    [37.5, 20.5],
    [40.5, 20.5],
    [40.5, 19.5],
    [41.5, 19.5],
  ]);
  m.at("dead_tree", 43, 20);
  // gravenhurst's hill: a hedge along its west side, a rocky bank with steps set into it, and on top
  // yews, dead trees and an old burial ground behind a dry-stone wall
  m.line("hedge", [
    [45.5, 2.5],
    [45.5, 9.5],
  ]);
  m.rect("bank", 46, 10, 50, 11);
  m.rect("steps", 51, 10, 52, 11);
  m.rect("bank", 53, 10, 57, 11);
  m.line("wall", [
    [51.5, 2.5],
    [51.5, 4.5],
    [56.5, 4.5],
  ]);
  m.at("gravestone", 52, 3);
  m.at("gravestone", 54, 3);
  m.at("gravestone", 55, 3);
  m.at("gravestone", 56, 2);
  m.at("yew", 54, 2);
  m.at("yew", 48, 3);
  m.at("yew", 56, 9);
  m.at("dead_tree", 50, 7);
  m.at("dead_tree", 47, 5);
  m.at("dead_tree", 55, 13);
  m.at("rock", 49, 8);
  m.at("stump", 56, 12);
  m.at("signpost", 9, 14);
  m.at("signpost", 57, 4);

  m.obj({ name: "route2_sign", type: "sign", x: 9, y: 14, props: { script: "route2_sign" } });
  m.obj({ name: "route2_bridge", type: "sign", x: 9, y: 16, props: { script: "route2_bridge" } });
  m.obj({ name: "standing_stone", type: "sign", x: 35, y: 4, props: { script: "standing_stone" } });
  m.obj({ name: "turf_stack_1", type: "sign", x: 27, y: 10, props: { script: "turf_stack" } });
  m.obj({ name: "turf_stack_2", type: "sign", x: 31, y: 10, props: { script: "turf_stack" } });
  m.obj({ name: "route2_east_sign", type: "sign", x: 57, y: 4, props: { script: "route2_east_sign" } });
  // maud just past her gate, watching it; bryony along the hill's hedge; fen watching the stone; amos
  // cutting beside the boardwalk, watching it; jed at the end of his
  m.obj({
    name: "maud",
    type: "npc",
    x: 19,
    y: 9,
    props: { sprite: "hedger", facing: "left", script: "maud", trainer: "maud" },
  });
  m.obj({
    name: "bryony",
    type: "npc",
    x: 44,
    y: 4,
    props: { sprite: "hedger", facing: "down", script: "bryony", trainer: "bryony" },
  });
  m.obj({
    name: "fen",
    type: "npc",
    x: 32,
    y: 4,
    props: { sprite: "birdwatcher", facing: "right", script: "fen", trainer: "fen" },
  });
  m.obj({
    name: "amos",
    type: "npc",
    x: 37,
    y: 15,
    props: { sprite: "peat_cutter", facing: "down", script: "amos", trainer: "amos" },
  });
  m.obj({
    name: "jed",
    type: "npc",
    x: 35,
    y: 20,
    props: { sprite: "peat_cutter", facing: "up", script: "jed", trainer: "jed" },
  });
  m.obj({
    name: "route2_islet",
    type: "npc",
    x: 43,
    y: 19,
    props: { sprite: "jar", facing: "down", script: "route2_islet", hide_if: "found_route2_islet" },
  });
  m.obj({
    name: "route2_heath_find",
    type: "npc",
    x: 25,
    y: 2,
    props: { sprite: "jar", facing: "down", script: "route2_heath_find", hide_if: "found_route2_heath" },
  });
  cloak(m, "cloak_hedge", 15, 6, "down", "badge_vigil", true);
  m.write("route2", {
    display: "Route 2",
    encounters: "route2",
    pool_encounters: "route2_bog",
    backdrop: "marsh",
    border: "forest",
    south: "wirefield -7",
    east: "gravenhurst -1",
  });
}

// --- gravenhurst: a hilltop square below a walled churchyard, a boarded school and the cliff road ---
{
  const m = new Map_(34, 30);
  m.poly("forest", [
    [0, 0],
    [34, 0],
    [34, 4],
    [30, 3],
    [26, 3],
    [25, 2],
    [17, 2],
    [14, 3],
    [8, 2],
    [5, 5],
    [0, 5],
  ]);
  m.poly("forest", [
    [0, 9],
    [3, 9],
    [4, 13],
    [3, 16],
    [5, 20],
    [4, 25],
    [7, 29],
    [0, 30],
  ]);
  m.poly("forest", [
    [32, 4],
    [34, 4],
    [34, 30],
    [30, 30],
    [31, 24],
    [30, 19],
    [32, 15],
  ]);
  m.poly("forest", [
    [0, 28],
    [8, 27],
    [12, 28],
    [16, 26],
    [21, 27],
    [24, 29],
    [24, 30],
    [0, 30],
  ]);
  m.line(
    "path",
    [
      [-1, 7],
      [4, 7],
      [5.5, 9],
      [5.5, 12],
      [9, 13],
      [12, 14],
      [15, 16],
      [19, 17],
      [23, 20],
      [27, 25],
      [27, 31],
    ],
    {
      width: "32",
    },
  );
  m.poly("gravel", [
    [10, 14],
    [15, 13],
    [20, 14],
    [21, 18],
    [18, 20],
    [12, 19],
    [10, 17],
  ]);
  m.line(
    "path",
    [
      [8.5, 17.5],
      [8.5, 19],
      [10, 19.5],
      [13, 18],
    ],
    { width: "16" },
  );
  m.line(
    "path",
    [
      [16, 16],
      [15, 13],
      [16, 11],
      [16.5, 8],
      [16.5, 6],
    ],
    { width: "25" },
  );
  m.line(
    "path",
    [
      [19, 17],
      [23, 16],
      [26, 13],
      [27.5, 10],
    ],
    { width: "24" },
  );
  m.line(
    "path",
    [
      [27, 12],
      [30.8, 11],
      [31.2, 8],
      [31.1, 6],
      [29.5, 5],
    ],
    { width: "14" },
  );
  m.line("wall", [
    [7.5, 11.5],
    [7.5, 3.5],
    [24.5, 3.5],
    [24.5, 11.5],
    [18.5, 11.5],
  ]);
  m.line("wall", [
    [7.5, 11.5],
    [14.5, 11.5],
  ]);
  m.rect("house", 12, 4, 20, 7, { style: "chapel", door: "4", windows: "1,2,6,7" });
  m.rect("house", 24, 6, 30, 10, { style: "shut", door: "3", windows: "1,5" });
  m.rect("house", 6, 14, 10, 17, { style: "shop", door: "2", windows: "1,3" });
  m.rect("house", 6, 21, 10, 24, { style: "home", door: "2", windows: "1,3" });
  m.rect("house", 15, 21, 19, 24, { style: "home", door: "2", windows: "1,3" });
  m.rect("house", 25, 17, 29, 20, { style: "home", door: "2", windows: "1,3" });
  m.poly(
    "tall_grass",
    [
      [8, 5],
      [11, 5],
      [11, 9],
      [9, 10],
      [8, 9],
    ],
    { kind: "heather" },
  );
  m.poly(
    "tall_grass",
    [
      [21, 5],
      [24, 6],
      [24, 10],
      [21, 10],
    ],
    { kind: "heather" },
  );
  for (const [x, y] of [
    [9, 5],
    [9, 8],
    [10, 9],
    [21, 6],
    [22, 9],
    [23, 7],
  ])
    m.at("gravestone", x, y);
  for (const [x, y] of [
    [8, 4],
    [11, 6],
    [23, 5],
    [21, 10],
    [5, 19],
    [21, 24],
  ])
    m.at("yew", x, y);
  m.at("lantern", 15, 17);
  m.at("signpost", 4, 6);
  m.at("signpost", 26, 26);

  m.obj({ name: "lantern", type: "sign", x: 15, y: 17, props: { script: "lantern" } });
  m.obj({ name: "lantern_glow", type: "light", x: 15, y: 17 });
  m.obj({ name: "town_sign", type: "sign", x: 4, y: 6, props: { script: "gravenhurst_sign" } });
  m.obj({ name: "route3_sign", type: "sign", x: 26, y: 26, props: { script: "gravenhurst_south" } });
  m.obj({ name: "tea", type: "sign", x: 17, y: 24, props: { script: "gravenhurst_home" } });
  m.obj({
    name: "chapel_door",
    type: "warp",
    x: 16,
    y: 7,
    props: { to: "gravenhurst_chapel", dest: "chapel_exit", exit: "down" },
  });
  m.obj({
    name: "shop_door",
    type: "warp",
    x: 8,
    y: 17,
    props: { to: "gravenhurst_shop", dest: "shop_exit", exit: "down" },
  });
  m.obj({ name: "school_front", type: "sign", x: 27, y: 10, props: { script: "school_front" } });
  m.obj({ name: "school_board", type: "sign", x: 29, y: 6, props: { script: "school_board" } });
  m.obj({ name: "school_return", type: "spot", x: 29, y: 5, props: { facing: "up" } });
  m.obj({
    name: "school_kid",
    type: "npc",
    x: 28,
    y: 11,
    props: { sprite: "school_kid", facing: "down", script: "school_kid_gravenhurst" },
  });
  m.obj({
    name: "vicar",
    type: "npc",
    x: 14,
    y: 9,
    props: { sprite: "vicar", facing: "down", script: "gravenhurst_vicar" },
  });
  m.obj({
    name: "gravedigger",
    type: "npc",
    x: 22,
    y: 8,
    props: { sprite: "gravedigger", facing: "left", script: "gravenhurst_gravedigger" },
  });
  cloak(m, "cloak_grave_name", 13, 10, "up", "badge_vigil");
  cloak(m, "cloak_school_eaves", 30, 8, "up", "badge_vigil", true);
  cloak(m, "cloak_grave_hush", 12, 10, "up", "badge_tide", true);
  cloak(m, "cloak_grave_bell", 19, 10, "up", "badge_tide", true);
  trace(m, "spade", 19, 9, "prop_spade", "gravenhurst_spade");
  m.write("gravenhurst", {
    display: "Gravenhurst",
    border: "forest",
    backdrop: "town",
    encounters: "gravenhurst",
    west: "route2 1",
    south: "route3 18",
  });
}

// --- route 3: the ridge from gravenhurst, its lower fossil path and the coast above brinemouth ----
{
  const m = new Map_(34, 42);
  m.poly("forest", [
    [0, 0],
    [7, 0],
    [7.2, 3],
    [5, 6],
    [5.7, 9],
    [3, 12],
    [0, 12],
  ]);
  m.poly("forest", [
    [0, 13],
    [4, 13],
    [4.5, 17],
    [3.2, 21],
    [4.4, 25],
    [3.2, 29],
    [6, 34],
    [5.5, 39],
    [8, 42],
    [0, 42],
  ]);
  m.poly("forest", [
    [12, 0],
    [34, 0],
    [34, 10],
    [30, 12],
    [28, 10],
    [24, 11],
    [22, 8],
    [18, 8],
    [15, 5],
    [12, 4],
  ]);
  m.poly("forest", [
    [29, 13],
    [34, 12],
    [34, 22],
    [30, 21],
    [27, 18],
    [28, 15],
  ]);
  m.poly("forest", [
    [0, 42],
    [10, 38],
    [13, 38.7],
    [16, 42],
  ]);
  m.poly("forest", [
    [26, 42],
    [28, 38],
    [32, 39],
    [34, 42],
  ]);
  m.poly("heath", [
    [6, 4],
    [9, 4],
    [11, 5],
    [17, 7],
    [21, 8],
    [22, 11],
    [26, 12],
    [25, 16],
    [19, 18],
    [14, 16],
    [11, 15],
    [6, 15],
    [4, 12],
    [7, 9],
  ]);
  m.poly("heath", [
    [14, 18],
    [23, 19],
    [25, 23],
    [24, 28],
    [21, 29],
    [17, 27],
    [14, 24],
  ]);
  m.poly("sand", [
    [24, 23],
    [29, 22],
    [34, 22],
    [34, 39],
    [32, 40],
    [27, 39],
    [24, 37],
    [25, 33],
    [23, 30],
  ]);
  m.poly("sea", [
    [29, 23],
    [34, 21],
    [34, 39],
    [31, 38],
    [29, 36],
    [28, 33],
    [30, 29],
    [28, 26],
  ]);
  m.line(
    "path",
    [
      [9, -1],
      [9, 3],
      [11, 6],
      [14, 8],
      [14, 10],
      [12, 12],
      [10, 13],
      [10, 15],
      [12, 16],
      [16, 18],
      [21, 18],
      [24, 20],
      [24, 23],
      [22, 25],
      [19, 27],
      [19, 30],
      [21, 33],
      [21, 36],
      [20, 42],
    ],
    { width: "30" },
  );
  m.line(
    "path",
    [
      [12, 16],
      [8, 16.5],
      [7, 19],
      [8, 22],
      [8, 24],
      [11, 26],
      [15, 27],
      [19, 28],
    ],
    { width: "18" },
  );
  m.line(
    "path",
    [
      [21, 33],
      [24, 34],
      [27, 34.5],
      [29, 34.5],
    ],
    { width: "18" },
  );

  m.rect("bank", 4, 13, 8, 14);
  m.rect("steps", 9, 13, 10, 14);
  m.rect("bank", 11, 13, 22, 14);
  m.rect("bank", 23, 13, 27, 14);
  m.rect("bank", 4, 21, 6, 22);
  m.rect("steps", 7, 21, 8, 22);
  m.rect("bank", 9, 21, 14, 22);
  m.rect("bank", 17, 24, 20, 25);
  m.rect("steps", 21, 24, 22, 25);
  m.rect("bank", 23, 24, 26, 25);
  m.line("ledge", [
    [10.5, 24.5],
    [14.5, 24.5],
  ]);

  m.poly("gravel", [
    [4.5, 22.5],
    [8, 22.3],
    [10, 23.5],
    [10.5, 25],
    [15, 25],
    [16.5, 27.7],
    [14, 29],
    [10, 28],
    [6, 26.5],
  ]);
  m.rect("encounter", 6, 24, 7, 26, { table: "pool" });
  m.rect("encounter", 11, 27, 14, 27, { table: "pool" });
  for (const [x, y] of [
    [6, 24],
    [7, 26],
    [11, 27],
    [13, 27],
    [14, 27],
  ])
    m.at("fossil", x, y);
  m.poly(
    "tall_grass",
    [
      [7, 6],
      [10, 6],
      [11, 8],
      [10, 10],
      [6, 10],
      [5.5, 8],
    ],
    { kind: "heather" },
  );
  m.poly(
    "tall_grass",
    [
      [16, 9],
      [20, 9],
      [23, 10],
      [23, 12],
      [18, 12],
      [16, 11],
    ],
    { kind: "heather" },
  );
  m.poly(
    "tall_grass",
    [
      [13, 17],
      [15, 16],
      [19, 16],
      [20, 17],
      [17, 18],
      [14, 18],
    ],
    { kind: "heather" },
  );
  m.poly(
    "tall_grass",
    [
      [17, 21],
      [20, 20],
      [22, 21],
      [21, 23],
      [18, 23],
    ],
    { kind: "heather" },
  );
  m.poly("dune_grass", [
    [25, 27],
    [28, 27],
    [28, 31],
    [26, 32],
    [24, 31],
  ]);
  m.poly("dune_grass", [
    [25, 35],
    [27, 35],
    [28, 37],
    [27, 38],
    [24, 37],
  ]);
  for (const [x, y] of [
    [7, 5],
    [12, 9],
    [21, 10],
    [25, 12],
    [16, 16],
    [22, 22],
    [24, 29],
    [16, 31],
    [22, 38],
  ])
    m.at("gorse", x, y);
  for (const [x, y] of [
    [5, 24],
    [9, 24],
    [12, 26],
    [14, 28],
    [17, 30],
    [22, 31],
    [23, 36],
    [26, 30],
  ])
    m.at("rock", x, y);
  for (const [x, y] of [
    [6, 14],
    [24, 11],
    [14, 20],
    [7, 29],
    [13, 34],
    [23, 39],
  ])
    m.at("pine", x, y);
  for (const [x, y] of [
    [8, 2],
    [16, 8],
    [25, 18],
    [16, 29],
    [18, 36],
  ])
    m.at("dead_tree", x, y);

  m.rect("boardwalk", 28, 34, 31, 34, { kind: "bog" });
  m.at("fishing_rod", 31, 34);
  m.at("signpost", 10, 3);
  m.at("signpost", 19, 38);
  m.at("signpost", 8, 17);
  m.obj({ name: "north_sign", type: "sign", x: 10, y: 3, props: { script: "route3_north" } });
  m.obj({ name: "south_sign", type: "sign", x: 19, y: 38, props: { script: "route3_south" } });
  m.obj({ name: "fossil_sign", type: "sign", x: 8, y: 17, props: { script: "route3_fossils" } });
  m.obj({ name: "fossil", type: "sign", x: 12, y: 26, props: { script: "route3_fossil" } });
  m.obj({
    name: "ruth",
    type: "npc",
    x: 12,
    y: 12,
    props: { sprite: "climber", facing: "up", script: "ruth", trainer: "ruth", sight: "3" },
  });
  m.obj({
    name: "silas",
    type: "npc",
    x: 19,
    y: 17,
    props: { sprite: "gravedigger", facing: "down", script: "silas", trainer: "silas", sight: "3" },
  });
  m.obj({
    name: "ewan",
    type: "npc",
    x: 10,
    y: 25,
    props: { sprite: "fossil_hunter", facing: "down", script: "ewan", trainer: "ewan", sight: "3" },
  });
  m.obj({
    name: "old_gil",
    type: "npc",
    x: 31,
    y: 34,
    props: { sprite: "old_gil", facing: "right", script: "old_gil_route3" },
  });
  m.write("route3", {
    display: "Route 3",
    border: "water",
    backdrop: "ridge",
    north: "gravenhurst -18",
    south: "brinemouth 12",
    encounters: "route3",
    pool_encounters: "route3_fossils",
  });
}

// --- brinemouth: the quay, pump house, market and a chapel across the tidal shoal ------------------
{
  const m = new Map_(40, 32);
  m.poly("forest", [
    [0, 0],
    [6, 0],
    [6, 4],
    [5, 6],
    [3, 8],
    [0, 8],
  ]);
  m.poly("forest", [
    [12, 0],
    [40, 0],
    [40, 5],
    [34, 6],
    [30, 5],
    [24, 6],
    [18, 5],
    [14, 4],
  ]);
  m.poly("forest", [
    [0, 9],
    [3, 9],
    [4, 13],
    [3, 17],
    [2, 21],
    [0, 22],
  ]);
  m.poly("forest", [
    [0, 29],
    [5, 27],
    [9, 28],
    [12, 30],
    [19, 31],
    [24, 32],
    [0, 32],
  ]);
  m.poly("sand", [
    [21, 7],
    [27, 6],
    [33, 6],
    [40, 5],
    [40, 32],
    [19, 32],
    [18, 28],
    [21, 24],
    [20, 19],
    [22, 15],
    [21, 11],
  ]);
  m.poly("sea", [
    [23, 8],
    [27, 7.5],
    [34, 7],
    [40, 5],
    [42, 5],
    [42, 34],
    [20, 34],
    [20, 30],
    [23, 27],
    [24, 22],
    [24, 18],
    [23, 14],
  ]);
  m.poly("land", [
    [27, 9],
    [33, 8.5],
    [36, 10],
    [35, 13],
    [35, 16],
    [30, 16],
    [27, 14],
    [26, 11],
  ]);
  m.poly("land", [
    [30, 21],
    [35, 20],
    [39, 22],
    [39, 26],
    [38, 29],
    [33, 29],
    [30, 27],
    [28, 25],
  ]);
  m.poly("land", [
    [19, 27],
    [21, 27.5],
    [22.8, 28.8],
    [22.9, 30],
    [20, 30],
    [19, 29],
  ]);
  m.poly(
    "land",
    [
      [21.7, 24.9],
      [25, 24.2],
      [29, 24],
      [32, 25],
      [30, 26.3],
      [26, 26],
      [22, 26.7],
    ],
    { state: "alternate" },
  );
  m.poly(
    "gravel",
    [
      [22, 25.5],
      [26, 24.9],
      [29, 24.5],
      [31, 25],
      [30, 25.8],
      [25, 25.7],
      [22, 26],
    ],
    { state: "alternate" },
  );
  m.poly("gravel", [
    [10, 15],
    [16, 14],
    [22, 13],
    [23, 16],
    [22, 21],
    [18, 23],
    [12, 22],
    [9, 20],
  ]);
  m.line(
    "path",
    [
      [8, -1],
      [8, 4],
      [9, 7],
      [12, 10],
      [12, 13],
      [14, 16],
      [17, 18],
      [18, 21],
      [16, 24],
      [11, 25],
      [6, 25],
      [-1, 25],
    ],
    { width: "29" },
  );
  m.line(
    "path",
    [
      [13, 17],
      [9, 18],
      [7, 16],
    ],
    { width: "16" },
  );
  m.line(
    "path",
    [
      [16, 18],
      [20, 19],
      [22, 17],
      [22, 15],
      [27, 15],
      [30, 15],
      [30, 13],
    ],
    { width: "19" },
  );
  m.line(
    "path",
    [
      [17, 21],
      [19, 23],
      [21, 25],
      [23, 26],
    ],
    { width: "17" },
  );
  m.line(
    "path",
    [
      [35, 27],
      [34, 25],
      [32, 25],
    ],
    { width: "19" },
  );
  m.line("wall", [
    [16.5, 8.5],
    [21.5, 8.5],
    [21.5, 13.5],
  ]);
  m.rect("bank", 3, 8, 9, 9);
  m.rect("steps", 10, 8, 11, 9);
  m.rect("bank", 12, 8, 16, 9);

  m.rect("house", 5, 12, 9, 15, { style: "home", door: "2", windows: "1,3" });
  m.rect("house", 15, 10, 20, 13, { style: "shop", door: "2", windows: "1,4" });
  m.rect("house", 5, 20, 9, 23, { style: "home", door: "2", windows: "1,3" });
  m.rect("house", 11, 25, 15, 28, { style: "home", door: "2", windows: "1,3" });
  m.rect("house", 27, 9, 34, 13, { style: "pumphouse", door: "3", windows: "1,5,6" });
  m.rect("house", 32, 22, 37, 25, { style: "chapel", door: "2", windows: "1,4" });
  m.rect("boardwalk", 21, 14, 29, 15, { kind: "bog" });
  m.rect("boardwalk", 21, 16, 22, 21, { kind: "bog" });
  m.rect("boardwalk", 21, 21, 26, 22, { kind: "bog" });
  m.line("wall", [
    [23.5, 28.5],
    [31.5, 28.5],
  ]);
  m.rect("boardwalk", 22, 27, 31, 27);
  // the west end of the raised walk drops to the shore; it cannot be climbed from town
  m.rect("ledge", 22, 28, 22, 28);
  m.rect("solid", 21, 27, 21, 27);
  m.rect("solid", 22, 26, 22, 26, { state: "normal" });
  m.rect("walk", 22, 29, 22, 29);
  m.rect("walk", 22, 25, 28, 25, { state: "alternate" });
  m.rect("encounter", 25, 25, 26, 25, { table: "pool", state: "alternate" });
  m.rect("furniture", 16, 15, 18, 15, { item: "bench", wood: "dark" });
  m.rect("furniture", 17, 16, 19, 16, { item: "counter", wood: "grey", set: "fish" });
  m.rect("furniture", 19, 17, 20, 17, { item: "crate", kind: "box" });
  m.rect("furniture", 21, 20, 21, 20, { item: "barrel" });
  m.rect("furniture", 23, 21, 23, 21, { item: "crate" });
  for (const [x, y] of [
    [4, 15],
    [11, 14],
    [14, 20],
    [18, 28],
    [13, 29],
  ])
    m.at("pine", x, y);
  for (const [x, y] of [
    [19, 25],
    [23, 30],
    [35, 27],
    [37, 26],
    [31, 21],
  ])
    m.at("rock", x, y);
  m.at("lantern", 11, 18);
  m.at("signpost", 9, 4);
  m.at("signpost", 3, 24);
  m.at("signpost", 21, 24);
  m.at("fishing_rod", 26, 22);

  m.obj({ name: "lantern", type: "sign", x: 11, y: 18, props: { script: "lantern" } });
  m.obj({ name: "lantern_glow", type: "light", x: 11, y: 18 });
  m.obj({ name: "harbour_sign", type: "sign", x: 9, y: 4, props: { script: "brinemouth_sign" } });
  m.obj({ name: "route4_sign", type: "sign", x: 3, y: 24, props: { script: "brinemouth_route4" } });
  m.obj({ name: "tide_sign", type: "sign", x: 21, y: 24, props: { script: "brinemouth_tide" } });
  m.obj({
    name: "widow_door",
    type: "warp",
    x: 7,
    y: 15,
    props: { to: "brinemouth_widow", dest: "widow_exit", exit: "down" },
  });
  m.obj({
    name: "shop_door",
    type: "warp",
    x: 17,
    y: 13,
    props: { to: "brinemouth_shop", dest: "shop_exit", exit: "down" },
  });
  m.obj({
    name: "gym_door",
    type: "warp",
    x: 30,
    y: 13,
    props: { to: "brinemouth_gym", dest: "gym_exit", exit: "down" },
  });
  m.obj({ name: "chapel_door", type: "sign", x: 34, y: 25, props: { script: "drowned_door" } });
  m.obj({ name: "chapel_return", type: "spot", x: 34, y: 26, props: { facing: "down" } });
  m.obj({
    name: "fishwife",
    type: "npc",
    x: 18,
    y: 14,
    props: { sprite: "fishwife", facing: "down", script: "brinemouth_fishwife" },
  });
  m.obj({
    name: "fisher",
    type: "npc",
    x: 26,
    y: 22,
    props: { sprite: "fisher", facing: "right", script: "brinemouth_fisher" },
  });
  m.obj({
    name: "coast_gate",
    type: "trigger",
    x: 1,
    y: 22,
    w: 1,
    h: 6,
    props: { script: "coast_road_blocked", unless: "badge_tide" },
  });
  cloak(m, "cloak_quay_sound", 18, 18, "right", "badge_vigil");
  cloak(m, "cloak_quay_water", 19, 19, "right", "badge_tide", true);
  cloak(m, "cloak_quay_answer", 20, 20, "right", "badge_tide", true);
  trace(m, "basket", 19, 15, "prop_basket", "brinemouth_basket");
  m.write("brinemouth", {
    display: "Brinemouth",
    border: "water",
    backdrop: "shore",
    variant: "tide",
    north: "route3 -12",
    west: "route4 21",
    west_locked: "badge_tide",
    pool_encounters: "brinemouth_shallows",
  });
}

// --- route 4: the exposed sea wall, salt pools and the old lifeboat slip ---------------------------
{
  const m = new Map_(60, 44);
  m.poly("forest", [
    [0, 0],
    [56, 0],
    [55, 3],
    [50, 4],
    [47, 6],
    [44, 6],
    [41, 10],
    [36, 12],
    [32, 15],
    [27, 17],
    [25, 21],
    [20, 22],
    [17, 25],
    [13, 27],
    [9, 29],
    [5, 30],
    [0, 32],
  ]);
  m.poly("forest", [
    [57, 0],
    [60, 0],
    [60, 2],
    [57, 2],
  ]);
  m.poly("sand", [
    [0, 33],
    [7, 32],
    [12, 29],
    [17, 27],
    [22, 25],
    [27, 21],
    [33, 17],
    [39, 15],
    [45, 10],
    [52, 8],
    [57, 4],
    [60, 4],
    [60, 44],
    [0, 44],
  ]);
  m.poly("sea", [
    [0, 41],
    [5, 41],
    [10, 39],
    [14, 39],
    [19, 35],
    [23, 34],
    [27, 30],
    [31, 29],
    [35, 26],
    [40, 26],
    [43, 23],
    [47, 20],
    [50, 18],
    [53, 13],
    [56, 11],
    [60, 9],
    [62, 9],
    [62, 46],
    [-2, 46],
    [-2, 41],
  ]);
  m.line(
    "path",
    [
      [-1, 37],
      [4, 37],
      [8, 35],
      [12, 35],
      [16, 33],
      [20, 32],
      [24, 28],
      [29, 24],
      [33, 23],
      [37, 20],
      [42, 18],
      [47, 14],
      [50, 11],
      [54, 7],
      [58, 4],
      [61, 4],
    ],
    { width: "25" },
  );
  m.line(
    "path",
    [
      [24, 28],
      [20, 27],
      [15, 30],
      [13, 33],
    ],
    { width: "14" },
  );
  m.line(
    "path",
    [
      [39, 19],
      [42, 20],
      [42, 23],
      [41, 25],
      [40, 27],
    ],
    { width: "15" },
  );
  m.line("wall", [
    [2.5, 39.5],
    [9.5, 39.5],
    [9.5, 38.5],
    [14.5, 38.5],
    [14.5, 37.5],
    [17.5, 37.5],
  ]);
  m.line("wall", [
    [19.5, 35.5],
    [22.5, 35.5],
    [22.5, 33.5],
    [25.5, 33.5],
    [25.5, 31.5],
    [27.5, 31.5],
  ]);
  m.line("wall", [
    [28.5, 29.5],
    [31.5, 29.5],
    [31.5, 27.5],
    [36.5, 27.5],
  ]);
  m.line("wall", [
    [46.5, 19.5],
    [48.5, 19.5],
    [48.5, 17.5],
    [50.5, 17.5],
  ]);
  m.poly("rock_pool", [
    [11, 30],
    [15, 28],
    [19, 26.5],
    [22, 27],
    [22, 29],
    [18, 31],
    [16, 33],
    [12, 33],
    [10.5, 32],
  ]);
  m.poly("rock_pool", [
    [29, 19],
    [33, 17.5],
    [37, 16],
    [40, 16.5],
    [40, 18],
    [36, 20],
    [33, 21],
    [30, 21.5],
  ]);
  m.poly("rock_pool", [
    [44, 19],
    [46, 18.5],
    [48, 16],
    [49, 15.5],
    [50, 16],
    [48, 19],
    [45, 21],
  ]);
  m.poly("dune_grass", [
    [1, 33],
    [6, 31.5],
    [9, 31],
    [9, 33.5],
    [6, 35],
    [2, 35],
  ]);
  m.poly("dune_grass", [
    [24, 23],
    [28, 20],
    [31, 20],
    [31, 22],
    [27, 24],
    [25, 26],
  ]);
  m.poly("dune_grass", [
    [36, 23],
    [38, 21],
    [40, 21],
    [40, 24],
    [39, 25],
    [36, 25],
  ]);
  m.poly("dune_grass", [
    [50, 8],
    [54, 5.5],
    [56, 6],
    [55, 8],
    [52, 10],
    [50, 10],
  ]);
  m.poly("dune_grass", [
    [52, 13],
    [54, 11],
    [56, 11],
    [55, 13],
    [53, 15],
    [51, 15],
  ]);
  for (const [x, y] of [
    [5, 33],
    [10, 33],
    [23, 25],
    [27, 24],
    [36, 22],
    [44, 13],
    [52, 6],
    [58, 7],
  ])
    m.at("pine", x, y);
  for (const [x, y] of [
    [3, 38],
    [10, 37],
    [23, 32],
    [32, 26],
    [35, 25],
    [45, 17],
    [54, 11],
    [58, 8],
  ])
    m.at("rock", x, y);
  m.rect("house", 41, 13, 45, 16, { style: "shut", door: "2", windows: "1,3" });
  m.rect("steps", 40, 24, 42, 25);
  m.rect("boardwalk", 40, 26, 42, 28, { kind: "bog" });
  m.at("signpost", 3, 36);
  m.at("signpost", 56, 5);
  m.at("signpost", 43, 23);
  m.obj({ name: "greywash_sign", type: "sign", x: 3, y: 36, props: { script: "route4_west" } });
  m.obj({ name: "brinemouth_sign", type: "sign", x: 56, y: 5, props: { script: "route4_east" } });
  m.obj({ name: "lifeboat_slip", type: "sign", x: 43, y: 23, props: { script: "route4_slip" } });
  m.obj({ name: "boathouse", type: "sign", x: 43, y: 16, props: { script: "route4_boathouse" } });
  m.obj({
    name: "ossie",
    type: "npc",
    x: 8,
    y: 34,
    props: { sprite: "beachcomber", facing: "down", script: "ossie", trainer: "ossie", sight: "3" },
  });
  m.obj({
    name: "netta",
    type: "npc",
    x: 33,
    y: 24,
    props: { sprite: "fisher", facing: "up", script: "netta", trainer: "netta", sight: "3" },
  });
  m.write("route4", {
    display: "Route 4",
    border: "water",
    backdrop: "shore",
    encounters: "route4_dunes",
    pool_encounters: "route4_salt_pools",
    west: "greywash_shore 26",
    west_locked: "badge_tide",
    east: "brinemouth -21",
    east_locked: "badge_tide",
  });
}

// --- the lighthouse on greywash shore: a keeper's room below the old lens --------------------------
{
  const m = new Map_(11, 10);
  m.rect("room", 1, 0, 9, 9, {
    doors: "4",
    wall: "stone",
    wall_tint: "slate",
    floor: "flagstones",
    floor_tint: "stone",
    damp: "0.75",
  });
  m.rect("furniture", 2, 0, 4, 1, { item: "window", view: "fog", wood: "dark" });
  m.rect("furniture", 5, 0, 7, 1, { item: "map" });
  m.rect("furniture", 8, 2, 8, 2, { item: "stairs_up" });
  m.rect("furniture", 2, 3, 4, 3, { item: "desk", wood: "dark", set: "papers" });
  m.rect("furniture", 2, 2, 2, 2, { item: "stove" });
  m.rect("furniture", 2, 6, 2, 6, { item: "crate", kind: "box" });
  m.rect("furniture", 7, 5, 9, 5, { item: "bench", wood: "grey" });
  m.rect("furniture", 3, 6, 7, 7, { item: "papers" });
  m.obj({
    name: "landing_exit",
    type: "warp",
    x: 5,
    y: 9,
    props: { to: "greywash_shore", dest: "lighthouse_return", exit: "up" },
  });
  m.obj({
    name: "lantern_stairs",
    type: "warp",
    x: 8,
    y: 2,
    props: { to: "lighthouse_lantern", dest: "landing_stairs", exit: "down" },
  });
  m.obj({ name: "keeper_log", type: "sign", x: 3, y: 3, props: { script: "keeper_log" } });
  m.write("lighthouse_landing", { display: "Greywash Lighthouse", indoor: "true", border: "void", backdrop: "chapel" });
}

{
  const m = new Map_(11, 10);
  m.rect("room", 1, 0, 9, 9, {
    wall: "panelling",
    wall_tint: "slate",
    floor: "boards",
    floor_tint: "grey",
    damp: "0.55",
  });
  m.rect("furniture", 2, 0, 4, 1, { item: "window", view: "fog", wood: "dark" });
  m.rect("furniture", 6, 0, 8, 1, { item: "window", view: "fog", wood: "dark" });
  m.rect("furniture", 4, 3, 6, 3, { item: "fresnel" });
  m.rect("furniture", 3, 4, 7, 4, { item: "hazard" });
  m.rect("furniture", 2, 6, 3, 6, { item: "railing" });
  m.rect("furniture", 7, 6, 8, 6, { item: "railing" });
  m.rect("furniture", 5, 8, 5, 8, { item: "stairs_down" });
  m.rect("furniture", 5, 5, 7, 5, { item: "cables" });
  m.obj({
    name: "landing_stairs",
    type: "warp",
    x: 5,
    y: 8,
    props: { to: "lighthouse_landing", dest: "lantern_stairs", exit: "up" },
  });
  for (const x of [4, 5, 6])
    m.obj({ name: `lens_${x}`, type: "sign", x, y: 3, props: { script: "lensgeist_lantern" } });
  m.write("lighthouse_lantern", {
    display: "Greywash Lighthouse",
    indoor: "true",
    border: "void",
    backdrop: "lantern_room",
    rare: "lensgeist",
  });
}

// --- the pump house: the lower and upper basins share a pump; dry landings link the wet planks -----
{
  const m = new Map_(17, 19);
  m.rect("room", 0, 0, 16, 18, {
    doors: "8",
    wall: "concrete",
    wall_tint: "slate",
    dado: "tile",
    dado_tint: "teal",
    floor: "concrete",
    floor_tint: "slate",
    damp: "0.55",
  });
  m.rect("furniture", 1, 0, 15, 1, { item: "cable_tray" });
  m.rect("furniture", 1, 2, 3, 2, { item: "switchgear" });
  m.rect("furniture", 13, 2, 15, 2, { item: "switchgear" });
  for (const state of ["normal", "alternate"]) {
    m.rect("furniture", 2, 11, 7, 13, { item: "basin", lane: "3", flooded: String(state === "normal"), state });
    m.rect("furniture", 9, 5, 14, 8, { item: "basin", lane: "3", flooded: String(state === "alternate"), state });
  }
  m.rect("solid", 0, 5, 8, 8);
  m.rect("solid", 15, 5, 16, 8);
  m.rect("solid", 0, 11, 1, 13);
  m.rect("solid", 8, 11, 16, 13);
  m.rect("furniture", 0, 5, 8, 5, { item: "railing" });
  m.rect("furniture", 0, 8, 8, 8, { item: "railing" });
  m.rect("furniture", 15, 5, 16, 5, { item: "railing" });
  m.rect("furniture", 15, 8, 16, 8, { item: "railing" });
  m.rect("furniture", 0, 11, 1, 11, { item: "railing" });
  m.rect("furniture", 8, 11, 16, 11, { item: "railing" });
  m.rect("furniture", 8, 13, 16, 13, { item: "railing" });
  for (const y of [4, 10, 14]) m.rect("furniture", 1, y, 15, y, { item: "hazard" });
  m.rect("furniture", 7, 15, 7, 15, { item: "switch" });
  m.rect("furniture", 8, 9, 8, 9, { item: "switch" });
  m.rect("furniture", 8, 17, 8, 17, { item: "mat" });
  m.rect("furniture", 2, 16, 2, 16, { item: "crate" });
  m.rect("furniture", 14, 16, 15, 16, { item: "crate" });
  m.obj({ name: "gym_exit", type: "warp", x: 8, y: 18, props: { to: "brinemouth", dest: "gym_door", exit: "up" } });
  m.obj({ name: "guide", type: "sign", x: 9, y: 17, props: { script: "brine_gym_sign" } });
  m.obj({ name: "pump_lower", type: "sign", x: 7, y: 15, props: { script: "brine_pump" } });
  m.obj({ name: "pump_middle", type: "sign", x: 8, y: 9, props: { script: "brine_pump" } });
  m.obj({
    name: "nellie",
    type: "npc",
    x: 4,
    y: 16,
    props: { sprite: "deckhand", facing: "right", script: "nellie_gym", trainer: "nellie", sight: "2" },
  });
  m.obj({
    name: "kit",
    type: "npc",
    x: 10,
    y: 9,
    props: { sprite: "deckhand", facing: "down", script: "kit_gym", trainer: "kit", sight: "1" },
  });
  m.obj({
    name: "old_gil",
    type: "npc",
    x: 11,
    y: 3,
    props: { sprite: "old_gil", facing: "down", script: "old_gil_gym" },
  });
  m.obj({
    name: "gil_cloaked",
    type: "npc",
    x: 11,
    y: 3,
    props: { sprite: "cloak", facing: "down", hidden: "true" },
  });
  m.write("brinemouth_gym", { indoor: "true", border: "void", backdrop: "substation", variant: "brine_lower_drained" });
}

// --- drowned chapel: the font and the stone beneath the window -------------------------------------
{
  const m = new Map_(15, 14);
  m.rect("room", 1, 0, 13, 13, {
    doors: "6",
    wall: "stone",
    wall_tint: "slate",
    floor: "flagstones",
    floor_tint: "teal",
    damp: "0.9",
  });
  m.rect("furniture", 6, 0, 8, 1, { item: "window", view: "stained" });
  m.rect("furniture", 4, 5, 4, 5, { item: "broken_chair" });
  m.rect("furniture", 2, 7, 5, 7, { item: "pew", wood: "grey" });
  m.rect("furniture", 9, 7, 12, 7, { item: "pew", wood: "grey", broken: "true" });
  m.rect("furniture", 2, 9, 4, 9, { item: "pew", wood: "grey", broken: "true" });
  m.rect("furniture", 10, 10, 10, 10, { item: "broken_chair" });
  m.rect("furniture", 5, 3, 9, 3, { item: "altar", bare: "true" });
  m.rect("furniture", 10, 1, 12, 1, { item: "marks" });
  m.rect("furniture", 6, 9, 9, 10, { item: "weed" });
  m.rect("furniture", 2, 11, 4, 12, { item: "weed" });
  m.rect("furniture", 10, 4, 12, 5, { item: "weed" });
  m.rect("furniture", 4, 0, 4, 1, { item: "hymn_board" });
  m.rect("furniture", 3, 4, 3, 5, { item: "grave_slab" });
  m.rect("furniture", 11, 11, 11, 12, { item: "grave_slab" });
  m.rect("furniture", 5, 11, 5, 12, { item: "grave_slab" });
  m.rect("furniture", 8, 5, 8, 6, { item: "grave_slab" });
  m.rect("furniture", 12, 3, 12, 3, { item: "crate", kind: "box" });
  m.rect("furniture", 5, 4, 5, 4, { item: "font" });
  m.rect("furniture", 11, 5, 11, 5, { item: "hagstone" });
  m.obj({
    name: "chapel_exit",
    type: "warp",
    x: 7,
    y: 13,
    props: { to: "brinemouth", dest: "chapel_return", exit: "up" },
  });
  m.obj({ name: "font", type: "sign", x: 5, y: 4, props: { script: "psalmon_chapel" } });
  m.obj({ name: "hagstone", type: "sign", x: 11, y: 5, props: { script: "hagstone_chapel" } });
  m.obj({ name: "salt_note", type: "sign", x: 12, y: 3, props: { script: "drowned_note" } });
  m.write("brinemouth_chapel", { display: "Drowned Chapel", indoor: "true", border: "void", backdrop: "chapel" });
}

// --- keeper's cottage and fish market shop --------------------------------------------------------
{
  const m = new Map_(11, 9);
  m.rect("room", 1, 0, 9, 8, {
    doors: "4",
    wall: "wallpaper",
    paper: "stripe",
    wall_tint: "blue",
    floor: "boards",
    floor_tint: "grey",
    damp: "0.4",
  });
  m.rect("furniture", 2, 0, 4, 1, { item: "window", view: "fog", curtains: "wine" });
  m.rect("furniture", 9, 0, 9, 1, { item: "picture", kind: "portrait" });
  m.rect("furniture", 5, 0, 5, 1, { item: "picture", kind: "sea" });
  m.rect("furniture", 1, 0, 1, 1, { item: "clock" });
  m.rect("furniture", 6, 2, 8, 2, { item: "dresser" });
  m.rect("furniture", 2, 2, 2, 2, { item: "stove" });
  m.rect("furniture", 3, 5, 7, 6, { item: "rug", tint: "wine" });
  m.rect("furniture", 9, 3, 9, 3, { item: "lamp" });
  m.rect("furniture", 1, 2, 1, 2, { item: "plant", kind: "fern" });
  m.rect("furniture", 9, 6, 9, 6, { item: "radio", lit: "false" });
  m.rect("furniture", 1, 5, 1, 5, { item: "bookcase" });
  m.rect("furniture", 1, 7, 1, 7, { item: "plant", kind: "rubber" });
  m.rect("furniture", 9, 7, 9, 7, { item: "crate", kind: "box" });
  m.rect("furniture", 5, 7, 5, 7, { item: "mat" });
  m.rect("furniture", 3, 4, 3, 4, { item: "chair", wood: "dark" });
  m.rect("furniture", 4, 5, 6, 5, { item: "table", wood: "dark", set: "tea" });
  m.rect("furniture", 7, 4, 7, 4, { item: "armchair" });
  m.obj({
    name: "widow",
    type: "npc",
    x: 7,
    y: 5,
    props: { sprite: "widow", facing: "down", script: "brinemouth_widow" },
  });
  m.obj({ name: "widow_exit", type: "warp", x: 5, y: 8, props: { to: "brinemouth", dest: "widow_door", exit: "up" } });
  m.write("brinemouth_widow", { indoor: "true", border: "void", backdrop: "town" });
}

{
  const m = new Map_(12, 10);
  m.rect("room", 1, 0, 10, 9, {
    doors: "5",
    wall: "tile",
    wall_tint: "teal",
    dado: "panelling",
    dado_tint: "wood",
    floor: "boards",
    floor_tint: "grey",
    damp: "0.55",
  });
  m.rect("furniture", 2, 2, 5, 2, { item: "shop_shelf" });
  m.rect("furniture", 7, 2, 9, 2, { item: "shop_shelf" });
  m.rect("furniture", 2, 4, 5, 4, { item: "counter", wood: "grey", set: "fish" });
  m.rect("furniture", 7, 4, 9, 4, { item: "counter", wood: "grey", tint: "teal", set: "fish" });
  m.rect("furniture", 5, 0, 7, 1, { item: "nets" });
  m.rect("furniture", 2, 6, 2, 6, { item: "barrel" });
  m.rect("furniture", 8, 7, 9, 7, { item: "lobster_pots" });
  m.rect("furniture", 2, 7, 2, 7, { item: "barrel" });
  m.rect("furniture", 3, 6, 3, 6, { item: "crate" });
  m.rect("furniture", 6, 8, 6, 8, { item: "mat" });
  m.rect("furniture", 10, 2, 10, 2, { item: "plant", kind: "dead", pot: "steel" });
  m.rect("furniture", 3, 7, 5, 8, { item: "weed" });
  m.rect("furniture", 10, 8, 10, 8, { item: "crate", kind: "box" });
  m.obj({
    name: "clerk",
    type: "npc",
    x: 4,
    y: 3,
    props: { sprite: "clerk", facing: "down", script: "brinemouth_market" },
  });
  m.obj({ name: "shop_exit", type: "warp", x: 6, y: 9, props: { to: "brinemouth", dest: "shop_door", exit: "up" } });
  m.obj({ name: "self_service", type: "sign", x: 4, y: 3, props: { script: "brinemouth_market_empty" } });
  m.write("brinemouth_shop", { indoor: "true", border: "void", backdrop: "town" });
}

// --- gravenhurst chapel: four candles along the aisle, with willow waiting below the altar ----------
{
  const m = new Map_(15, 18);
  m.rect("room", 1, 0, 13, 17, {
    doors: "6",
    wall: "stone",
    wall_tint: "slate",
    floor: "flagstones",
    floor_tint: "stone",
    damp: "0.3",
  });
  m.rect("furniture", 6, 0, 8, 1, { item: "window", view: "stained", wood: "dark" });
  m.rect("furniture", 6, 3, 8, 3, { item: "altar", wood: "dark" });
  m.rect("furniture", 6, 4, 8, 5, { item: "rug", tint: "wine" });
  m.rect("furniture", 4, 0, 4, 1, { item: "hymn_board" });
  m.rect("furniture", 10, 0, 11, 1, { item: "wreaths" });
  m.rect("furniture", 1, 2, 1, 2, { item: "tall_clock", wood: "dark" });
  m.rect("furniture", 12, 2, 12, 2, { item: "plant", kind: "fern" });
  m.rect("furniture", 4, 4, 4, 5, { item: "grave_slab" });
  m.rect("furniture", 11, 4, 11, 5, { item: "grave_slab" });
  m.rect("furniture", 9, 11, 9, 12, { item: "grave_slab" });
  m.rect("furniture", 3, 15, 3, 16, { item: "grave_slab" });
  m.rect("furniture", 11, 15, 11, 16, { item: "grave_slab" });
  m.rect("furniture", 2, 10, 2, 11, { item: "grave_slab" });
  for (const [y, left, right] of [
    [7, 3, 10],
    [10, 5, 11],
    [13, 2, 8],
  ]) {
    m.rect("furniture", left, y, left + 3, y, { item: "pew", wood: "dark" });
    m.rect("furniture", right, y, Math.min(right + 2, 12), y, { item: "pew", wood: "dark" });
  }
  for (const [index, x, y] of [
    [1, 7, 15],
    [2, 6, 12],
    [3, 9, 9],
    [4, 8, 6],
  ]) {
    m.rect("furniture", x, y, x, y, { item: "candle_stand" });
    m.obj({ name: `candle_${index}`, type: "candle", x, y });
  }
  m.obj({
    name: "chapel_exit",
    type: "warp",
    x: 7,
    y: 17,
    props: { to: "gravenhurst", dest: "chapel_door", exit: "up" },
  });
  m.obj({ name: "guide", type: "sign", x: 7, y: 15, props: { script: "chapel_guide" } });
  m.obj({
    name: "iris",
    type: "npc",
    x: 10,
    y: 12,
    props: { sprite: "acolyte", facing: "left", script: "iris_chapel", trainer: "iris", sight: "3" },
  });
  m.obj({
    name: "rowena",
    type: "npc",
    x: 6,
    y: 8,
    props: { sprite: "acolyte", facing: "right", script: "rowena_chapel", trainer: "rowena", sight: "3" },
  });
  m.obj({ name: "willow", type: "npc", x: 7, y: 4, props: { sprite: "willow", facing: "down", script: "willow" } });
  m.write("gravenhurst_chapel", { indoor: "true", border: "void", backdrop: "chapel", candlelit: "true" });
}

// --- the old school: empty desks, a loose board behind the building, and rollcall's register -------
{
  const m = new Map_(15, 12);
  m.rect("room", 1, 0, 13, 11, {
    doors: "10",
    wall: "plaster",
    wall_tint: "stone",
    dado: "panelling",
    dado_tint: "wood",
    floor: "boards",
    floor_tint: "grey",
    trim: "dark",
    damp: "0.8",
  });
  m.rect("furniture", 2, 0, 4, 1, { item: "window", view: "fog", wood: "dark" });
  m.rect("furniture", 6, 0, 9, 1, { item: "blackboard" });
  m.rect("furniture", 11, 2, 12, 2, { item: "cupboard" });
  m.rect("furniture", 6, 3, 8, 3, { item: "desk", set: "papers", wood: "dark" });
  for (const y of [5, 8]) {
    for (const x of [3, 7, 10]) {
      m.rect("furniture", x, y, x + 1, y, { item: "desk", wood: "pine" });
      m.rect("furniture", x, y + 1, x, y + 1, { item: "chair", wood: "pine" });
    }
  }
  m.rect("furniture", 2, 2, 4, 2, { item: "coat_hooks" });
  m.rect("furniture", 4, 7, 8, 7, { item: "papers" });
  m.rect("furniture", 4, 9, 7, 10, { item: "papers" });
  m.rect("furniture", 12, 0, 12, 1, { item: "cobweb", corner: "right" });
  m.rect("encounter", 4, 10, 7, 10);
  m.rect("encounter", 4, 7, 8, 7);
  m.obj({
    name: "classroom_exit",
    type: "warp",
    x: 11,
    y: 11,
    props: { to: "gravenhurst", dest: "school_return", exit: "up" },
  });
  for (const x of [6, 7, 8]) {
    m.obj({ name: `register_${x}`, type: "sign", x, y: 3, props: { script: "rollcall" } });
  }
  m.obj({ name: "blackboard", type: "sign", x: 7, y: 1, props: { script: "school_blackboard" } });
  m.obj({ name: "exercise_book", type: "sign", x: 11, y: 5, props: { script: "school_note" } });
  m.write("gravenhurst_school", {
    display: "Old School",
    indoor: "true",
    border: "void",
    backdrop: "classroom",
    encounters: "gravenhurst_school",
  });
}

// --- gravenhurst shop: a flagstone floor and heavy stoneware behind the counter ---------------------
{
  const m = new Map_(11, 9);
  m.rect("room", 0, 0, 10, 8, {
    doors: "5",
    wall: "stone",
    wall_tint: "stone",
    dado: "paint",
    dado_tint: "green",
    floor: "flagstones",
    floor_tint: "cream",
    trim: "oak",
  });
  m.rect("furniture", 1, 2, 5, 2, { item: "shop_shelf" });
  m.rect("furniture", 7, 2, 9, 2, { item: "shop_shelf" });
  m.rect("furniture", 1, 4, 4, 4, { item: "counter", wood: "dark", tint: "plum", set: "chandler" });
  m.rect("furniture", 8, 5, 9, 5, { item: "crate", kind: "box" });
  m.rect("furniture", 1, 6, 1, 6, { item: "barrel" });
  m.rect("furniture", 5, 7, 5, 7, { item: "mat" });
  m.rect("furniture", 6, 0, 6, 1, { item: "wreaths" });
  m.rect("furniture", 9, 4, 9, 4, { item: "crate", kind: "box", stack: "true" });
  m.rect("furniture", 9, 6, 9, 6, { item: "plant", kind: "fern" });
  m.rect("furniture", 1, 7, 1, 7, { item: "crate" });
  m.rect("furniture", 2, 6, 2, 6, { item: "plant", kind: "herb" });
  m.obj({ name: "shop_exit", type: "warp", x: 5, y: 8, props: { to: "gravenhurst", dest: "shop_door", exit: "up" } });
  m.obj({
    name: "clerk",
    type: "npc",
    x: 3,
    y: 3,
    props: { sprite: "clerk", facing: "down", script: "gravenhurst_clerk" },
  });
  m.obj({ name: "self_service", type: "sign", x: 3, y: 3, props: { script: "gravenhurst_clerk_empty" } });
  m.write("gravenhurst_shop", { indoor: "true", border: "void", backdrop: "substation" });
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
  m.obj({ name: "self_service", type: "sign", x: 2, y: 3, props: { script: "clerk_empty" } });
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
  for (const x of [4, 5, 6, 7])
    m.obj({ name: `transmitter_${x}`, type: "sign", x, y: 2, props: { script: "transmitter" } });
  for (const x of [2, 3, 4])
    m.obj({ name: `station_radio_${x}`, type: "sign", x, y: 9, props: { script: "station_radio" } });
  // knocked out, deadair is back in the transmitter once the player comes back through to it
  m.obj({
    name: "transmitter_wakes",
    type: "trigger",
    x: 10,
    y: 6,
    w: 1,
    h: 1,
    props: { script: "transmitter_wakes" },
  });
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
  m.obj({ name: "table", type: "sign", x: 4, y: 5, props: { script: "table" } });
  m.obj({ name: "armchair", type: "sign", x: 2, y: 5, props: { script: "armchair" } });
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
  m.obj({
    name: "morning_after",
    type: "trigger",
    x: 1,
    y: 2,
    w: 9,
    h: 7,
    props: { script: "father_after_all", needs: "game_finished", unless: "morning_after" },
  });
  m.write("home", { indoor: "true", border: "void" });
}
