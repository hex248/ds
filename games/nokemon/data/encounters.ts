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
