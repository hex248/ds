// wild monsters, by table: what lives in a map's tall grass, by day and by night. maps pick a table
// with their "encounters" property. weights are relative.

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

// until content milestone 1 draws the first wild monsters, the starters stand in for them
export const ENCOUNTERS: Record<string, Table> = {
  route1: {
    rate: 20,
    day: [
      { monster: "mossling", min: 2, max: 4, weight: 50 },
      { monster: "fogling", min: 2, max: 4, weight: 35 },
      { monster: "ashling", min: 3, max: 4, weight: 15 },
    ],
    night: [
      { monster: "fogling", min: 3, max: 5, weight: 60 },
      { monster: "ashling", min: 3, max: 5, weight: 40 },
    ],
  },
};
