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
