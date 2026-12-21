// the trainers: their classes (prize money, how they think in battle, how they look) and each trainer's
// party. a map's npc becomes a trainer with a "trainer" property; its script battles with "battle".

export interface TrainerClass {
  name: string;
  /** the prize is this times the level of the trainer's last monster */
  prize: number;
  /** route: the best damage, give or take; gym: and status moves; leader: and switching and a salve */
  ai: "route" | "gym" | "leader";
  /** the character sprite (tools/assets.ts), for the overworld and the battle portrait */
  sprite: string;
}

export interface Trainer {
  class: string;
  name: string;
  party: [monster: string, level: number][];
  /** said in battle when the last of its monsters faints */
  lose: string;
  /** said once in battle, when one of its monsters is first down to half its hp */
  mid?: string;
  /** a story battle: losing doesn't send the player home, and the story carries on */
  story?: boolean;
}

export const TRAINER_CLASSES: Record<string, TrainerClass> = {
  researcher: { name: "Researcher", prize: 0, ai: "route", sprite: "edith" },
  birdwatcher: { name: "Birdwatcher", prize: 16, ai: "route", sprite: "birdwatcher" },
  moth_catcher: { name: "Moth Catcher", prize: 12, ai: "route", sprite: "moth_catcher" },
  rambler: { name: "Rambler", prize: 20, ai: "route", sprite: "rambler" },
  lineworker: { name: "Lineworker", prize: 24, ai: "gym", sprite: "lineworker" },
  leader: { name: "Leader", prize: 80, ai: "leader", sprite: "lizzy" },
  hedger: { name: "Hedger", prize: 20, ai: "route", sprite: "hedger" },
  peat_cutter: { name: "Peat Cutter", prize: 20, ai: "route", sprite: "peat_cutter" },
};

export const TRAINERS: Record<string, Trainer> = {
  edith_shore: {
    class: "researcher",
    name: "Edith",
    party: [["palowl", 5]],
    lose: "Ha! Well done. The old girl hasn't had a run like that in years.",
    mid: "The tide's been strange lately. Higher every night, and quieter. Keep your eyes on the water.",
    story: true,
  },
  // route 1
  alma: {
    class: "birdwatcher",
    name: "Alma",
    party: [
      ["magpip", 5],
      ["magpip", 6],
    ],
    lose: "Oh! They flew off before I could count them.",
  },
  wren: {
    class: "moth_catcher",
    name: "Wren",
    party: [
      ["sparkgrub", 4],
      ["sparkgrub", 5],
    ],
    lose: "My moths! Back to the lamp, all of you.",
  },
  hal: {
    class: "rambler",
    name: "Hal",
    party: [
      ["magpip", 6],
      ["statikit", 7],
    ],
    lose: "Forty years I've walked this road. Never lost on it till now.",
  },
  // route 2
  maud: {
    class: "hedger",
    name: "Maud",
    party: [
      ["urchling", 13],
      ["tallymag", 14],
    ],
    lose: "Cut and laid, that's me. Nobody gets through my gate without a word.",
  },
  bryony: {
    class: "hedger",
    name: "Bryony",
    party: [
      ["ringcap", 14],
      ["urchling", 15],
    ],
    lose: "The hedge grows back by morning. Every morning. I've stopped asking why.",
  },
  fen: {
    class: "birdwatcher",
    name: "Fen",
    party: [
      ["magpip", 14],
      ["tallymag", 16],
    ],
    lose: "Nothing nests near the stone. Not one bird, in all the years I've watched.",
  },
  amos: {
    class: "peat_cutter",
    name: "Amos",
    party: [
      ["peatlet", 14],
      ["peatlet", 15],
    ],
    lose: "Ten thousand years to lay down a spade's depth. And I lose it in a minute.",
  },
  jed: {
    class: "peat_cutter",
    name: "Jed",
    party: [
      ["adderling", 15],
      ["peatlet", 15],
    ],
    lose: "You've a lighter step than me. Light enough for the old way, maybe.",
  },
  // lizzy's gym
  pell: {
    class: "lineworker",
    name: "Pell",
    party: [
      ["sparkgrub", 9],
      ["statikit", 9],
    ],
    lose: "Lights out for me, then.",
  },
  rhys: {
    class: "lineworker",
    name: "Rhys",
    party: [["gloamoth", 10]],
    lose: "Huh. You found me in the dark and everything.",
  },
  nell: {
    class: "lineworker",
    name: "Nell",
    party: [
      ["magpip", 10],
      ["statikit", 11],
    ],
    lose: "Go on through. She's waiting by the breaker.",
  },
  lizzy: {
    class: "leader",
    name: "Lizzy",
    party: [
      ["gloamoth", 11],
      ["statikit", 11],
      ["antennare", 13],
    ],
    lose: "Well! That's more spark than the whole grid's had in years.",
  },
};
