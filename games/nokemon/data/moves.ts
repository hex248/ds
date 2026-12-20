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
};
