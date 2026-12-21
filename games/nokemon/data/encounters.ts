// wild monsters, by table: what lives in a map's tall grass or rock pools, by day and by night.
// weights are relative.

export interface Slot {
  monster: string;
  min: number;
  max: number;
  weight: number;
}

export interface Table {
  /** how often a step in tall grass finds something: 20 is gen 3's usual grass */
  rate: number;
  day: Slot[];
  night: Slot[];
}

// a map's "encounters" table is for its tall grass (and the shore's dune grass); "pool_encounters"
// is for its rock pools
export const ENCOUNTERS: Record<string, Table> = {
  route1: {
    rate: 20,
    day: [
      { monster: "magpip", min: 2, max: 4, weight: 45 },
      { monster: "sparkgrub", min: 2, max: 4, weight: 45 },
      { monster: "statikit", min: 3, max: 4, weight: 10 },
    ],
    night: [
      { monster: "palowl", min: 3, max: 5, weight: 40 },
      { monster: "sparkgrub", min: 3, max: 4, weight: 30 },
      { monster: "magpip", min: 3, max: 4, weight: 25 },
      { monster: "gloamoth", min: 5, max: 5, weight: 5 },
    ],
  },
  // the lane's and the heath's grass. sorrowpie and hedgewight are the rare ones
  route2: {
    rate: 20,
    day: [
      { monster: "urchling", min: 12, max: 14, weight: 30 },
      { monster: "tallymag", min: 13, max: 15, weight: 20 },
      { monster: "adderling", min: 13, max: 15, weight: 20 },
      { monster: "ringcap", min: 12, max: 14, weight: 15 },
      { monster: "magpip", min: 12, max: 13, weight: 12 },
      { monster: "sorrowpie", min: 17, max: 17, weight: 2 },
      { monster: "hedgewight", min: 17, max: 17, weight: 1 },
    ],
    night: [
      { monster: "pipling", min: 12, max: 14, weight: 35 },
      { monster: "emberkit", min: 13, max: 15, weight: 20 },
      { monster: "ringcap", min: 13, max: 15, weight: 20 },
      { monster: "palowl", min: 13, max: 15, weight: 14 },
      { monster: "adderling", min: 13, max: 14, weight: 10 },
      { monster: "hedgewight", min: 17, max: 17, weight: 1 },
    ],
  },
  // the bog's cotton grass
  route2_bog: {
    rate: 20,
    day: [
      { monster: "peatlet", min: 12, max: 15, weight: 70 },
      { monster: "urchling", min: 13, max: 14, weight: 20 },
      { monster: "ringcap", min: 13, max: 13, weight: 10 },
    ],
    night: [
      { monster: "peatlet", min: 13, max: 15, weight: 60 },
      { monster: "pipling", min: 12, max: 14, weight: 25 },
      { monster: "ringcap", min: 13, max: 15, weight: 15 },
    ],
  },
  gravenhurst: {
    rate: 20,
    day: [
      { monster: "ringcap", min: 15, max: 18, weight: 55 },
      { monster: "belfrey", min: 16, max: 18, weight: 9 },
      { monster: "tallymag", min: 15, max: 17, weight: 36 },
    ],
    night: [
      { monster: "grimpup", min: 16, max: 19, weight: 34 },
      { monster: "belfrey", min: 15, max: 18, weight: 30 },
      { monster: "pipling", min: 13, max: 14, weight: 10 },
      { monster: "brocklet", min: 16, max: 18, weight: 16 },
      { monster: "ringcap", min: 15, max: 18, weight: 10 },
    ],
  },
  gravenhurst_school: {
    rate: 12,
    day: [
      { monster: "tickworm", min: 10, max: 11, weight: 35 },
      { monster: "hushpupa", min: 15, max: 18, weight: 65 },
    ],
    night: [
      { monster: "tickworm", min: 10, max: 11, weight: 25 },
      { monster: "hushpupa", min: 16, max: 19, weight: 70 },
      { monster: "deathwatch", min: 22, max: 22, weight: 5 },
    ],
  },
  route3: {
    rate: 20,
    day: [
      { monster: "cairnlet", min: 18, max: 19, weight: 35 },
      { monster: "cairnstack", min: 20, max: 23, weight: 24 },
      { monster: "adderling", min: 19, max: 22, weight: 23 },
      { monster: "tallymag", min: 21, max: 23, weight: 18 },
    ],
    night: [
      { monster: "brocklet", min: 19, max: 21, weight: 30 },
      { monster: "emberkit", min: 20, max: 23, weight: 30 },
      { monster: "cairnstack", min: 20, max: 23, weight: 25 },
      { monster: "ghowl", min: 21, max: 23, weight: 15 },
    ],
  },
  route3_fossils: {
    rate: 16,
    day: [
      { monster: "coilet", min: 21, max: 24, weight: 60 },
      { monster: "cairnstack", min: 20, max: 22, weight: 40 },
    ],
    night: [
      { monster: "coilet", min: 21, max: 24, weight: 40 },
      { monster: "cairnstack", min: 21, max: 23, weight: 40 },
      { monster: "brocklet", min: 20, max: 21, weight: 20 },
    ],
  },
  brinemouth_shallows: {
    rate: 16,
    day: [
      { monster: "sealskin", min: 23, max: 27, weight: 40 },
      { monster: "shriekgull", min: 23, max: 27, weight: 35 },
      { monster: "lampreel", min: 24, max: 27, weight: 25 },
    ],
    night: [
      { monster: "sealskin", min: 24, max: 27, weight: 35 },
      { monster: "lampreel", min: 25, max: 28, weight: 45 },
      { monster: "shriekgull", min: 23, max: 26, weight: 20 },
    ],
  },
  route4_dunes: {
    rate: 20,
    day: [
      { monster: "shriekgull", min: 28, max: 32, weight: 50 },
      { monster: "sealskin", min: 27, max: 31, weight: 32 },
      { monster: "heathadder", min: 28, max: 31, weight: 18 },
    ],
    night: [
      { monster: "sealskin", min: 28, max: 32, weight: 38 },
      { monster: "pyrevixen", min: 28, max: 32, weight: 36 },
      { monster: "shriekgull", min: 28, max: 30, weight: 26 },
    ],
  },
  route4_salt_pools: {
    rate: 18,
    day: [
      { monster: "lampreel", min: 28, max: 32, weight: 42 },
      { monster: "coilet", min: 25, max: 27, weight: 24 },
      { monster: "sealskin", min: 29, max: 32, weight: 24 },
      { monster: "bellhermit", min: 30, max: 32, weight: 10 },
    ],
    night: [
      { monster: "glowjel", min: 23, max: 25, weight: 32 },
      { monster: "lampreel", min: 29, max: 32, weight: 30 },
      { monster: "tidelamp", min: 29, max: 32, weight: 23 },
      { monster: "ammonarch", min: 30, max: 33, weight: 15 },
    ],
  },
  greywash_dunes: {
    rate: 20,
    day: [
      { monster: "magpip", min: 3, max: 5, weight: 50 },
      { monster: "statikit", min: 3, max: 5, weight: 50 },
    ],
    night: [
      // drawn to the lighthouse, which hasn't been lit in thirty years
      { monster: "sparkgrub", min: 4, max: 5, weight: 60 },
      { monster: "statikit", min: 4, max: 5, weight: 40 },
    ],
  },
  greywash_pools: {
    rate: 20,
    day: [{ monster: "shellmit", min: 4, max: 6, weight: 100 }],
    night: [{ monster: "shellmit", min: 4, max: 6, weight: 100 }],
  },
};
