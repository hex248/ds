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
  acolyte: { name: "Acolyte", prize: 24, ai: "gym", sprite: "acolyte" },
  willow: { name: "Leader", prize: 80, ai: "leader", sprite: "willow" },
  gravedigger: { name: "Gravedigger", prize: 24, ai: "route", sprite: "gravedigger" },
  climber: { name: "Climber", prize: 26, ai: "route", sprite: "climber" },
  fossil_hunter: { name: "Fossil Hunter", prize: 24, ai: "route", sprite: "fossil_hunter" },
  deckhand: { name: "Deckhand", prize: 28, ai: "gym", sprite: "deckhand" },
  old_gil: { name: "Leader", prize: 80, ai: "leader", sprite: "old_gil" },
  beachcomber: { name: "Beachcomber", prize: 24, ai: "route", sprite: "beachcomber" },
  fisher: { name: "Fisher", prize: 26, ai: "route", sprite: "fisher" },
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
      ["urchling", 14],
      ["tallymag", 15],
      ["gorsehog", 17],
    ],
    lose: "Cut and laid, that's me. Nobody gets through my gate without a word.",
  },
  bryony: {
    class: "hedger",
    name: "Bryony",
    party: [
      ["ringcap", 14],
      ["ringcap", 15],
      ["gorsehog", 17],
    ],
    lose: "The hedge grows back by morning. Every morning. I've stopped asking why.",
  },
  fen: {
    class: "birdwatcher",
    name: "Fen",
    party: [
      ["magpip", 15],
      ["tallymag", 17],
    ],
    lose: "Nothing nests near the stone. Not one bird, in all the years I've watched.",
  },
  amos: {
    class: "peat_cutter",
    name: "Amos",
    party: [
      ["peatlet", 16],
      ["peatlet", 16],
      ["mirehulk", 18],
    ],
    lose: "Ten thousand years to lay down a spade's depth. And I lose it in a minute.",
  },
  jed: {
    class: "peat_cutter",
    name: "Jed",
    party: [
      ["adderling", 16],
      ["mirehulk", 18],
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
    party: [
      ["sparkgrub", 8],
      ["statikit", 8],
    ],
    lose: "Huh. You found me in the dark and everything.",
  },
  nell: {
    class: "lineworker",
    name: "Nell",
    party: [
      ["magpip", 9],
      ["statikit", 10],
    ],
    lose: "Go on through. She's waiting by the breaker.",
  },
  lizzy: {
    class: "leader",
    name: "Lizzy",
    party: [
      ["statikit", 9],
      ["gloamoth", 9],
      ["antennare", 12],
    ],
    lose: "Well! That's more spark than the whole grid's had in years.",
  },
  // gravenhurst chapel
  iris: {
    class: "acolyte",
    name: "Iris",
    party: [
      ["belfrey", 18],
      ["hushpupa", 18],
      ["belfrey", 20],
    ],
    lose: "I'd have sworn there were only two of us in here.",
  },
  rowena: {
    class: "acolyte",
    name: "Rowena",
    party: [
      ["hushpupa", 19],
      ["grimpup", 19],
      ["lychhound", 21],
    ],
    lose: "The chapel sounds bigger when the candles are out.",
  },
  willow: {
    class: "willow",
    name: "Willow",
    party: [
      ["deathwatch", 23],
      ["ghowl", 23],
      ["lychhound", 26],
    ],
    lose: "Ah. That's what the silence was waiting for.",
  },
  ruth: {
    class: "climber",
    name: "Ruth",
    party: [
      ["cairnstack", 23],
      ["cairnstack", 26],
    ],
    lose: "I thought I'd found my footing. Good battle.",
  },
  silas: {
    class: "gravedigger",
    name: "Silas",
    party: [
      ["settwarden", 24],
      ["lychhound", 27],
    ],
    lose: "Some things you'd do better to leave where you found them.",
  },
  ewan: {
    class: "fossil_hunter",
    name: "Ewan",
    party: [
      ["coilet", 26],
      ["coilet", 26],
      ["cairnstack", 29],
    ],
    lose: "Then it's a good thing I never bet my best finds.",
  },
  nellie: {
    class: "deckhand",
    name: "Nellie",
    party: [
      ["lampreel", 30],
      ["sealskin", 31],
    ],
    lose: "Steady on. You've got better sea legs than me.",
  },
  kit: {
    class: "deckhand",
    name: "Kit",
    party: [
      ["tidelamp", 30],
      ["lampreel", 31],
      ["sealskin", 31],
    ],
    lose: "Should've stuck to keeping the gauges.",
  },
  old_gil: {
    class: "old_gil",
    name: "Old Gil",
    party: [
      ["shriekgull", 34],
      ["bellhermit", 34],
      ["tidelamp", 35],
      ["sluicefang", 37],
    ],
    lose: "Hah! I'd take you out in a rough sea any day.",
  },
  ossie: {
    class: "beachcomber",
    name: "Ossie",
    party: [
      ["ammonarch", 34],
      ["shriekgull", 35],
      ["ammonarch", 36],
    ],
    lose: "Fair enough. You can have first pick of whatever washes up.",
  },
  netta: {
    class: "fisher",
    name: "Netta",
    party: [
      ["sluicefang", 34],
      ["tidelamp", 34],
      ["bellhermit", 36],
    ],
    lose: "There goes the best catch I've had all week.",
  },
};
