// the monsters, in dex order. art is the name of their art in tools/monsters.ts.

import type { Type } from "./types.ts";

export interface Monster {
  name: string;
  types: [Type] | [Type, Type];
  /** hp, attack, defense, sp. attack, sp. defense, speed */
  base: [number, number, number, number, number, number];
  growth: "fast" | "slow";
  /** 3 (hardest) to 255 (easiest) */
  catchRate: number;
  /** experience for beating it, before the level multiplier */
  yield: number;
  /** the level each move is learned at; level 1 moves are known from the start */
  learns: [number, string][];
  evolves?: { level: number; into: string };
  dex: string;
}

export const MONSTERS: Record<string, Monster> = {
  mossling: {
    name: "Mossling",
    types: ["grass"],
    base: [55, 55, 62, 40, 50, 36],
    growth: "fast",
    catchRate: 45,
    yield: 64,
    learns: [
      [1, "nudge"],
      [1, "huddle"],
      [5, "root_snare"],
      [9, "spore_puff"],
      [13, "leech_moss"],
      [17, "dig_claw"],
      [22, "thorn_lash"],
      [27, "doze"],
    ],
    dex: "It sleeps with its moss to the sky. Whatever grows on its back has never been seen growing anywhere else.",
  },
  ashling: {
    name: "Ashling",
    types: ["fire"],
    base: [42, 55, 40, 62, 45, 66],
    growth: "fast",
    catchRate: 45,
    yield: 64,
    learns: [
      [1, "nudge"],
      [1, "glare"],
      [5, "ember_flick"],
      [9, "quick_dart"],
      [13, "smolder"],
      [17, "lantern_lure"],
      [22, "cinder_claw"],
      [27, "thrash"],
    ],
    dex: "The lantern on its tail is never allowed to go out. Lost walkers follow it home, or think they do.",
  },
  fogling: {
    name: "Fogling",
    types: ["water"],
    base: [52, 46, 56, 55, 60, 40],
    growth: "fast",
    catchRate: 45,
    yield: 64,
    learns: [
      [1, "nudge"],
      [1, "glare"],
      [5, "mist_spit"],
      [9, "fog_veil"],
      [13, "bubble_burst"],
      [17, "huddle"],
      [22, "undertow"],
      [27, "doze"],
    ],
    dex: "It breathes out the fog it drank in the night. On still mornings a whole marsh can be one Fogling's sigh.",
  },
};
