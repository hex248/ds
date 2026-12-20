// the moves. power 0 is a status move. accuracy 0 never misses. an effect happens on a hit, at its
// chance (100 when left out).

import type { Type } from "./types.ts";

export type Stat = "attack" | "defense" | "sp_attack" | "sp_defense" | "speed" | "accuracy" | "evasion";
export type Status = "burn" | "poison" | "paralysis" | "sleep" | "confusion";

export type Effect =
  | { kind: "status"; status: Status; chance?: number }
  | { kind: "stat"; target: "self" | "foe"; stat: Stat; stages: number; chance?: number }
  /** heals the user by this share of its max hp */
  | { kind: "heal"; share: number }
  /** the user gets back this share of the damage it does */
  | { kind: "drain"; share: number }
  /** the user takes this share of the damage it does */
  | { kind: "recoil"; share: number };

export interface Move {
  name: string;
  type: Type;
  category: "physical" | "special" | "status";
  power: number;
  accuracy: number;
  pp: number;
  priority?: number;
  /** a higher chance of a critical hit */
  keen?: boolean;
  effect?: Effect;
}

export const MOVES: Record<string, Move> = {
  // normal
  nudge: { name: "Nudge", type: "normal", category: "physical", power: 40, accuracy: 100, pp: 35 },
  glare: {
    name: "Glare",
    type: "normal",
    category: "status",
    power: 0,
    accuracy: 100,
    pp: 40,
    effect: { kind: "stat", target: "foe", stat: "attack", stages: -1 },
  },
  huddle: {
    name: "Huddle",
    type: "normal",
    category: "status",
    power: 0,
    accuracy: 0,
    pp: 30,
    effect: { kind: "stat", target: "self", stat: "defense", stages: 1 },
  },
  quick_dart: {
    name: "Quick Dart",
    type: "normal",
    category: "physical",
    power: 40,
    accuracy: 100,
    pp: 30,
    priority: 1,
  },
  thrash: {
    name: "Thrash",
    type: "normal",
    category: "physical",
    power: 90,
    accuracy: 85,
    pp: 15,
    effect: { kind: "recoil", share: 0.25 },
  },
  doze: {
    name: "Doze",
    type: "normal",
    category: "status",
    power: 0,
    accuracy: 0,
    pp: 10,
    effect: { kind: "heal", share: 0.5 },
  },
  // fire
  ember_flick: {
    name: "Ember Flick",
    type: "fire",
    category: "special",
    power: 40,
    accuracy: 100,
    pp: 25,
    effect: { kind: "status", status: "burn", chance: 10 },
  },
  smolder: {
    name: "Smolder",
    type: "fire",
    category: "special",
    power: 65,
    accuracy: 100,
    pp: 20,
    effect: { kind: "status", status: "burn", chance: 10 },
  },
  lantern_lure: {
    name: "Lantern Lure",
    type: "fire",
    category: "status",
    power: 0,
    accuracy: 100,
    pp: 15,
    effect: { kind: "status", status: "confusion" },
  },
  cinder_claw: { name: "Cinder Claw", type: "fire", category: "physical", power: 70, accuracy: 95, pp: 15, keen: true },
  // water
  mist_spit: { name: "Mist Spit", type: "water", category: "special", power: 40, accuracy: 100, pp: 25 },
  fog_veil: {
    name: "Fog Veil",
    type: "water",
    category: "status",
    power: 0,
    accuracy: 0,
    pp: 20,
    effect: { kind: "stat", target: "self", stat: "evasion", stages: 1 },
  },
  bubble_burst: {
    name: "Bubble Burst",
    type: "water",
    category: "special",
    power: 65,
    accuracy: 100,
    pp: 20,
    effect: { kind: "stat", target: "foe", stat: "speed", stages: -1, chance: 10 },
  },
  undertow: { name: "Undertow", type: "water", category: "physical", power: 75, accuracy: 95, pp: 15 },
  // grass
  root_snare: { name: "Root Snare", type: "grass", category: "physical", power: 40, accuracy: 100, pp: 25 },
  spore_puff: {
    name: "Spore Puff",
    type: "grass",
    category: "status",
    power: 0,
    accuracy: 75,
    pp: 15,
    effect: { kind: "status", status: "sleep" },
  },
  leech_moss: {
    name: "Leech Moss",
    type: "grass",
    category: "special",
    power: 50,
    accuracy: 100,
    pp: 15,
    effect: { kind: "drain", share: 0.5 },
  },
  thorn_lash: { name: "Thorn Lash", type: "grass", category: "physical", power: 75, accuracy: 95, pp: 15, keen: true },
  // ground, rock, poison, dark, bug, flying, ghost, electric: the moves the first wild monsters use
  dig_claw: { name: "Dig Claw", type: "ground", category: "physical", power: 60, accuracy: 100, pp: 20 },
  mud_fling: {
    name: "Mud Fling",
    type: "ground",
    category: "special",
    power: 30,
    accuracy: 100,
    pp: 15,
    effect: { kind: "stat", target: "foe", stat: "accuracy", stages: -1 },
  },
  pebble_toss: { name: "Pebble Toss", type: "rock", category: "physical", power: 45, accuracy: 90, pp: 20 },
  bog_sting: {
    name: "Bog Sting",
    type: "poison",
    category: "physical",
    power: 35,
    accuracy: 100,
    pp: 30,
    effect: { kind: "status", status: "poison", chance: 30 },
  },
  snap: { name: "Snap", type: "dark", category: "physical", power: 60, accuracy: 100, pp: 25 },
  nip: { name: "Nip", type: "bug", category: "physical", power: 35, accuracy: 100, pp: 35 },
  wingbeat: { name: "Wingbeat", type: "flying", category: "special", power: 40, accuracy: 100, pp: 35 },
  chill: { name: "Chill", type: "ghost", category: "special", power: 40, accuracy: 100, pp: 25 },
  static_jolt: {
    name: "Static Jolt",
    type: "electric",
    category: "special",
    power: 40,
    accuracy: 100,
    pp: 30,
    effect: { kind: "status", status: "paralysis", chance: 10 },
  },
  // normal, for milestone 5's monsters
  screech: {
    name: "Screech",
    type: "normal",
    category: "status",
    power: 0,
    accuracy: 85,
    pp: 40,
    effect: { kind: "stat", target: "foe", stat: "defense", stages: -2 },
  },
  bowl_over: {
    name: "Bowl Over",
    type: "normal",
    category: "physical",
    power: 70,
    accuracy: 100,
    pp: 20,
    effect: { kind: "status", status: "paralysis", chance: 20 },
  },
  bell_toll: {
    name: "Bell Toll",
    type: "normal",
    category: "special",
    power: 60,
    accuracy: 100,
    pp: 20,
    effect: { kind: "stat", target: "foe", stat: "sp_defense", stages: -1, chance: 20 },
  },
  tally: {
    name: "Tally",
    type: "normal",
    category: "status",
    power: 0,
    accuracy: 0,
    pp: 20,
    effect: { kind: "stat", target: "self", stat: "accuracy", stages: 1 },
  },
  // fire, for milestone 5's monsters
  wisp_flare: {
    name: "Wisp Flare",
    type: "fire",
    category: "special",
    power: 90,
    accuracy: 100,
    pp: 15,
    effect: { kind: "status", status: "burn", chance: 10 },
  },
  // water, for milestone 5's monsters
  clamp: { name: "Clamp", type: "water", category: "physical", power: 45, accuracy: 100, pp: 25 },
  shell_up: {
    name: "Shell Up",
    type: "water",
    category: "status",
    power: 0,
    accuracy: 0,
    pp: 20,
    effect: { kind: "stat", target: "self", stat: "defense", stages: 2 },
  },
  tidebreak: { name: "Tidebreak", type: "water", category: "physical", power: 90, accuracy: 90, pp: 10 },
  deluge: { name: "Deluge", type: "water", category: "special", power: 95, accuracy: 90, pp: 10 },
  // grass, for milestone 5's monsters
  sod_slam: { name: "Sod Slam", type: "grass", category: "physical", power: 90, accuracy: 90, pp: 10 },
  // ground, for milestone 5's monsters
  mound_quake: { name: "Mound Quake", type: "ground", category: "physical", power: 90, accuracy: 100, pp: 10 },
  // flying, for milestone 5's monsters
  swoop: { name: "Swoop", type: "flying", category: "physical", power: 60, accuracy: 100, pp: 25 },
  gale: { name: "Gale", type: "flying", category: "special", power: 80, accuracy: 95, pp: 15 },
  // ghost, for milestone 5's monsters
  blank_stare: {
    name: "Blank Stare",
    type: "ghost",
    category: "status",
    power: 0,
    accuracy: 90,
    pp: 20,
    effect: { kind: "stat", target: "foe", stat: "speed", stages: -2 },
  },
  night_shriek: { name: "Night Shriek", type: "ghost", category: "special", power: 65, accuracy: 100, pp: 15 },
  hollow_dive: {
    name: "Hollow Dive",
    type: "ghost",
    category: "physical",
    power: 80,
    accuracy: 95,
    pp: 15,
    keen: true,
  },
  // dark, for milestone 5's monsters
  pilfer: { name: "Pilfer", type: "dark", category: "physical", power: 40, accuracy: 100, pp: 25 },
  ill_omen: {
    name: "Ill Omen",
    type: "dark",
    category: "status",
    power: 0,
    accuracy: 100,
    pp: 20,
    effect: { kind: "stat", target: "foe", stat: "sp_attack", stages: -2 },
  },
  maw_crunch: { name: "Maw Crunch", type: "dark", category: "physical", power: 80, accuracy: 100, pp: 15, keen: true },
  sorrow_cry: {
    name: "Sorrow Cry",
    type: "dark",
    category: "special",
    power: 80,
    accuracy: 95,
    pp: 15,
    effect: { kind: "stat", target: "foe", stat: "attack", stages: -1, chance: 20 },
  },
  // bug, for milestone 5's monsters
  silk_bind: {
    name: "Silk Bind",
    type: "bug",
    category: "status",
    power: 0,
    accuracy: 95,
    pp: 40,
    effect: { kind: "stat", target: "foe", stat: "speed", stages: -2 },
  },
  moth_dust: { name: "Moth Dust", type: "bug", category: "special", power: 50, accuracy: 100, pp: 20 },
  swarm: { name: "Swarm", type: "bug", category: "special", power: 80, accuracy: 100, pp: 15 },
  // electric, for milestone 5's monsters
  crackle: {
    name: "Crackle",
    type: "electric",
    category: "special",
    power: 65,
    accuracy: 100,
    pp: 20,
    effect: { kind: "status", status: "paralysis", chance: 10 },
  },
  spark_kick: {
    name: "Spark Kick",
    type: "electric",
    category: "physical",
    power: 65,
    accuracy: 100,
    pp: 20,
    effect: { kind: "status", status: "paralysis", chance: 30 },
  },
  static_dust: {
    name: "Static Dust",
    type: "electric",
    category: "status",
    power: 0,
    accuracy: 90,
    pp: 20,
    effect: { kind: "status", status: "paralysis" },
  },
  tune_in: {
    name: "Tune In",
    type: "electric",
    category: "status",
    power: 0,
    accuracy: 0,
    pp: 20,
    effect: { kind: "stat", target: "self", stat: "sp_attack", stages: 1 },
  },
  live_wire: {
    name: "Live Wire",
    type: "electric",
    category: "special",
    power: 90,
    accuracy: 100,
    pp: 15,
    effect: { kind: "status", status: "paralysis", chance: 10 },
  },
};
