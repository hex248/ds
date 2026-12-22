// the game's data (data/*.ts) as c++: types and their chart, moves, monsters, items, wild encounter
// tables and trainers, into gen/include/nk_data.h and gen/source/nk_data.cpp.

import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ENCOUNTERS } from "../data/encounters.ts";
import { ITEMS } from "../data/items.ts";
import { MONSTERS } from "../data/monsters.ts";
import { MOVES } from "../data/moves.ts";
import { SHOPS } from "../data/shops.ts";
import { TRAINER_CLASSES, TRAINERS } from "../data/trainers.ts";
import { CHART, TYPES } from "../data/types.ts";
import { ART, artOf } from "./monsters.ts";
import { wrap } from "./script.ts";

const require = createRequire(import.meta.url);
const { P } = require("./bible/palette.cjs");

export const MONSTER_IDS = Object.keys(MONSTERS);
export const MOVE_IDS = Object.keys(MOVES);
export const ITEM_IDS = Object.keys(ITEMS);
export const ENCOUNTER_IDS = Object.keys(ENCOUNTERS);
export const TRAINER_IDS = Object.keys(TRAINERS);
export const SHOP_IDS = Object.keys(SHOPS);
export const TRAINER_CLASS_IDS = Object.keys(TRAINER_CLASSES);
const AIS = ["route", "gym", "leader"];

const STATUSES = ["none", "burn", "poison", "paralysis", "sleep", "confusion"];
const STATS = ["attack", "defense", "sp_attack", "sp_defense", "speed", "accuracy", "evasion"];
const EFFECTS = ["none", "status", "stat", "heal", "drain", "recoil"];
const USES = ["heal", "cure", "capture", "repel"];

const str = (s: string) => JSON.stringify(s);

function check() {
  for (const [id, stock] of Object.entries(SHOPS))
    for (const item of stock) if (!ITEMS[item]) throw new Error(`data/shops.ts: ${id} sells an unknown item "${item}"`);
  for (const [id, t] of Object.entries(TRAINERS)) {
    if (!TRAINER_CLASSES[t.class]) throw new Error(`data/trainers.ts: ${id} has an unknown class "${t.class}"`);
    if (!t.party.length || t.party.length > 4) throw new Error(`data/trainers.ts: ${id} needs 1 to 4 monsters`);
    for (const [monster] of t.party)
      if (!MONSTERS[monster]) throw new Error(`data/trainers.ts: ${id} has an unknown monster "${monster}"`);
  }
  for (const [id, m] of Object.entries(MONSTERS)) {
    for (const [, move] of m.learns)
      if (!MOVES[move]) throw new Error(`data/monsters.ts: ${id} learns an unknown move "${move}"`);
    if (m.evolves && !MONSTERS[m.evolves.into])
      throw new Error(`data/monsters.ts: ${id} evolves into an unknown "${m.evolves.into}"`);
    if (m.name.length > 10) throw new Error(`data/monsters.ts: ${id}'s name is longer than 10 letters`);
  }
  for (const [id, t] of Object.entries(ENCOUNTERS))
    for (const slot of [...t.day, ...t.night])
      if (!MONSTERS[slot.monster])
        throw new Error(`data/encounters.ts: ${id} has an unknown monster "${slot.monster}"`);
}

// biome-ignore lint/suspicious/noExplicitAny: the bible's modules are untyped
function glintOf(b: any): [number, number] {
  let best: [number, number] = [0, 0];
  let bright = -1;
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const p = b.get(x, y);
      if (!(p >>> 24)) continue;
      const [r, g, bl] = P.unpack(p);
      const l = r * 0.3 + g * 0.59 + bl * 0.11;
      if (l > bright) [bright, best] = [l, [x, y]];
    }
  return best;
}

/** the character sprites the trainer classes need drawn */
export const TRAINER_SPRITES = [...new Set(Object.values(TRAINER_CLASSES).map((c) => c.sprite))];

export function buildData(include: string, source: string) {
  check();
  const chart = TYPES.map((attack) =>
    TYPES.map((defend) => {
      const c = CHART[attack];
      return c.none?.includes(defend) ? 0 : c.half?.includes(defend) ? 1 : c.double?.includes(defend) ? 4 : 2;
    }),
  );
  const moves = Object.values(MOVES).map((m) => {
    if (wrap(m.about, `data/moves.ts: ${m.name}`).includes("\f"))
      throw new Error(`data/moves.ts: what ${m.name} does takes more than two lines`);
    const e = m.effect;
    const kind = EFFECTS.indexOf(e?.kind ?? "none");
    const chance = e && "chance" in e && e.chance !== undefined ? e.chance : 100;
    const arg = e?.kind === "status" ? STATUSES.indexOf(e.status) : e?.kind === "stat" ? STATS.indexOf(e.stat) : 0;
    const stages = e?.kind === "stat" ? e.stages : 0;
    const self = e?.kind === "stat" && e.target === "self";
    const share = e && "share" in e ? Math.round(e.share * 100) : 0;
    return `{ ${str(m.name)}, type(${TYPES.indexOf(m.type)}), category::${m.category}, ${m.power}, ${m.accuracy}, ${m.pp}, ${m.priority ?? 0}, ${!!m.keen}, effect(${kind}), ${chance}, ${arg}, ${stages}, ${self}, ${share}, ${str(m.about)} }`;
  });
  const learnsets: string[] = [];
  const monsters = Object.entries(MONSTERS).map(([id, m]) => {
    learnsets.push(
      `constexpr learn ${id}_learns[] = { ${m.learns.map(([level, move]) => `{ ${level}, ${MOVE_IDS.indexOf(move)} }`).join(", ")} };`,
    );
    const types = `{ type(${TYPES.indexOf(m.types[0])}), type(${TYPES.indexOf(m.types[1] ?? m.types[0])}) }`;
    const evolve = m.evolves ? `${MONSTER_IDS.indexOf(m.evolves.into)}, ${m.evolves.level}` : "-1, 0";
    // the front's lowest inked row: where it stands
    const art = artOf(id);
    const bounds = P.bounds(ART[art]().front[0]);
    const bottom = bounds.y + bounds.h;
    // its eye's glint: the brightest pixel, the highest of any tie, which the evolution puts out
    const [glintX, glintY] = glintOf(ART[art]().front[0]);
    return `{ ${str(m.name)}, ${types}, ${m.types.length}, { ${m.base.join(", ")} }, ${m.growth === "slow"}, ${m.catchRate}, ${m.yield}, bn::span<const learn>(${id}_learns), ${evolve}, ${str(m.dex)}, ${bottom}, ${glintX}, ${glintY}, bn::sprite_items::mon_${art}_front, bn::sprite_items::mon_${art}_back }`;
  });
  const items = Object.values(ITEMS).map((it) => {
    if (it.use.kind === "capture" && !Number.isInteger(it.use.bonus * 2))
      throw new Error(`data/items.ts: ${it.name}'s catch bonus isn't a whole number or a half`);
    const amount =
      it.use.kind === "heal"
        ? it.use.hp
        : it.use.kind === "repel"
          ? it.use.steps
          : it.use.kind === "capture"
            ? it.use.bonus * 2
            : 0;
    return `{ ${str(it.name)}, ${it.price}, use(${USES.indexOf(it.use.kind)}), ${amount}, ${str(it.about)} }`;
  });
  const tables: string[] = [];
  const encounters = Object.entries(ENCOUNTERS).map(([id, t]) => {
    const slots = (name: string, list: typeof t.day) => {
      tables.push(
        `constexpr encounter_slot ${id}_${name}[] = { ${list.map((s) => `{ ${MONSTER_IDS.indexOf(s.monster)}, ${s.min}, ${s.max}, ${s.weight} }`).join(", ")} };`,
      );
      return `bn::span<const encounter_slot>(${id}_${name})`;
    };
    return `{ ${t.rate}, ${slots("day", t.day)}, ${slots("night", t.night)} }`;
  });

  const stocks = Object.entries(SHOPS).map(
    ([id, stock]) => `constexpr uint8_t ${id}_stock[] = { ${stock.map((i) => ITEM_IDS.indexOf(i)).join(", ")} };`,
  );
  const parties: string[] = [];
  const classes = Object.values(TRAINER_CLASSES).map(
    (c) => `{ ${str(c.name)}, ${c.prize}, ai(${AIS.indexOf(c.ai)}), bn::sprite_items::portrait_${c.sprite} }`,
  );
  const trainers = Object.entries(TRAINERS).map(([id, t]) => {
    parties.push(
      `constexpr trainer_member ${id}_party[] = { ${t.party.map(([m, level]) => `{ ${MONSTER_IDS.indexOf(m)}, ${level} }`).join(", ")} };`,
    );
    return `{ ${TRAINER_CLASS_IDS.indexOf(t.class)}, ${str(t.name)}, bn::span<const trainer_member>(${id}_party), ${str(t.lose)}, ${t.mid ? str(t.mid) : "nullptr"}, ${!!t.story} }`;
  });

  const enumOf = (name: string, values: readonly string[]) => [
    `enum class ${name} : uint8_t`,
    "{",
    ...values.map((v) => `    ${v},`),
    "};",
    "",
  ];
  const ids = (name: string, values: string[]) => [
    `namespace ${name}`,
    "{",
    ...values.map((v, i) => `    constexpr int ${v} = ${i};`),
    "}",
    "",
  ];
  writeFileSync(
    join(include, "nk_data.h"),
    [
      "// generated by tools/data.ts from data/*.ts; do not edit",
      "#ifndef NK_DATA_H",
      "#define NK_DATA_H",
      "",
      '#include "bn_span.h"',
      '#include "bn_sprite_item.h"',
      "",
      "namespace nk::data",
      "{",
      "",
      ...enumOf("type", TYPES),
      ...enumOf("category", ["physical", "special", "status"]),
      ...enumOf("effect", EFFECTS),
      ...enumOf("status", STATUSES),
      ...enumOf("stat", STATS),
      ...enumOf("use", USES),
      `constexpr int types_count = ${TYPES.length};`,
      `constexpr int moves_count = ${MOVE_IDS.length};`,
      `constexpr int monsters_count = ${MONSTER_IDS.length};`,
      `constexpr int items_count = ${ITEM_IDS.length};`,
      `constexpr int trainers_count = ${TRAINER_IDS.length};`,
      "",
      ...ids("monster", MONSTER_IDS),
      ...ids("move", MOVE_IDS),
      ...ids("item", ITEM_IDS),
      ...ids("trainer", TRAINER_IDS),
      "// how well a type hits another: 0 none, 1 half, 2 normal, 4 double",
      "extern const uint8_t chart[types_count][types_count];",
      "",
      "struct move_data",
      "{",
      "    const char* name;",
      "    type kind;",
      "    category group;",
      "    uint8_t power;",
      "    // 0 never misses",
      "    uint8_t accuracy;",
      "    uint8_t pp;",
      "    int8_t priority;",
      "    bool keen;",
      "    effect what;",
      "    uint8_t chance;",
      "    // the status, or the stat, it affects",
      "    uint8_t arg;",
      "    int8_t stages;",
      "    bool self;",
      "    // heal, drain, recoil: a percentage",
      "    uint8_t share;",
      "    const char* about;",
      "};",
      "",
      "struct learn",
      "{",
      "    uint8_t level;",
      "    uint8_t move;",
      "};",
      "",
      "struct monster_data",
      "{",
      "    const char* name;",
      "    type types[2];",
      "    uint8_t types_count;",
      "    // hp, attack, defense, sp. attack, sp. defense, speed",
      "    uint8_t base[6];",
      "    bool slow;",
      "    uint8_t catch_rate;",
      "    uint8_t yield;",
      "    bn::span<const learn> learns;",
      "    int8_t evolves_into;",
      "    uint8_t evolve_level;",
      "    const char* dex;",
      "    // the row below the front's feet, in its 96x96 frame",
      "    uint8_t front_bottom;",
      "    // its eye's glint in the front's frame",
      "    uint8_t glint_x;",
      "    uint8_t glint_y;",
      "    // 96x96 in 32x32 cells, 9 a frame, 2 frames; and 64x64",
      "    const bn::sprite_item& front;",
      "    const bn::sprite_item& back;",
      "};",
      "",
      "struct item_data",
      "{",
      "    const char* name;",
      "    uint16_t price;",
      "    use kind;",
      "    // hp healed, steps repelled or the catch bonus (in halves)",
      "    uint8_t amount;",
      "    const char* about;",
      "};",
      "",
      "struct encounter_slot",
      "{",
      "    uint8_t monster;",
      "    uint8_t min;",
      "    uint8_t max;",
      "    uint8_t weight;",
      "};",
      "",
      "struct encounter_table",
      "{",
      "    uint8_t rate;",
      "    bn::span<const encounter_slot> day;",
      "    bn::span<const encounter_slot> night;",
      "};",
      "",
      "// route: the best damage, give or take; gym: and status moves; leader: and switching and a salve",
      ...enumOf("ai", AIS),
      "struct trainer_class_data",
      "{",
      "    const char* name;",
      "    // times the level of the last monster",
      "    uint8_t prize;",
      "    ai thinking;",
      "    const bn::sprite_item& portrait;",
      "};",
      "",
      "struct trainer_member",
      "{",
      "    uint8_t monster;",
      "    uint8_t level;",
      "};",
      "",
      "struct trainer_data",
      "{",
      "    uint8_t kind;",
      "    const char* name;",
      "    bn::span<const trainer_member> party;",
      "    // said in battle when its last monster faints",
      "    const char* lose;",
      "    // said once, when one of its monsters is first down to half its hp; or nullptr",
      "    const char* mid;",
      "    // losing doesn't send the player home, and the story carries on",
      "    bool story;",
      "};",
      "",
      "extern const move_data moves[moves_count];",
      "// what each shop sells",
      "extern const bn::span<const uint8_t> shops[];",
      "extern const trainer_class_data trainer_classes[];",
      "extern const trainer_data trainers[trainers_count];",
      "extern const monster_data monsters[monsters_count];",
      "extern const item_data items[items_count];",
      "extern const encounter_table encounters[];",
      "",
      "}",
      "",
      "#endif",
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(source, "nk_data.cpp"),
    [
      "// generated by tools/data.ts from data/*.ts; do not edit",
      '#include "nk_data.h"',
      "",
      ...[...new Set(MONSTER_IDS.map(artOf))].flatMap((id) => [
        `#include "bn_sprite_items_mon_${id}_front.h"`,
        `#include "bn_sprite_items_mon_${id}_back.h"`,
      ]),
      ...TRAINER_SPRITES.map((sprite) => `#include "bn_sprite_items_portrait_${sprite}.h"`),
      "",
      "namespace nk::data",
      "{",
      "",
      "namespace",
      "{",
      ...learnsets,
      ...tables,
      ...parties,
      ...stocks,
      "}",
      "",
      `const uint8_t chart[types_count][types_count] = { ${chart.map((r) => `{ ${r.join(", ")} }`).join(", ")} };`,
      "",
      "const move_data moves[moves_count] = {",
      ...moves.map((m) => `    ${m},`),
      "};",
      "",
      "const monster_data monsters[monsters_count] = {",
      ...monsters.map((m) => `    ${m},`),
      "};",
      "",
      "const item_data items[items_count] = {",
      ...items.map((m) => `    ${m},`),
      "};",
      "",
      "const encounter_table encounters[] = {",
      ...encounters.map((m) => `    ${m},`),
      "};",
      "",
      "const bn::span<const uint8_t> shops[] = {",
      ...SHOP_IDS.map((id) => `    bn::span<const uint8_t>(${id}_stock),`),
      "};",
      "",
      "const trainer_class_data trainer_classes[] = {",
      ...classes.map((m) => `    ${m},`),
      "};",
      "",
      "const trainer_data trainers[trainers_count] = {",
      ...trainers.map((m) => `    ${m},`),
      "};",
      "",
      "}",
      "",
    ].join("\n"),
  );
  console.log(
    `  data: ${MONSTER_IDS.length} monsters, ${MOVE_IDS.length} moves, ${ITEM_IDS.length} items, ${ENCOUNTER_IDS.length} encounter tables, ${TRAINER_IDS.length} trainers`,
  );
}
