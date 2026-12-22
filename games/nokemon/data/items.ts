// the bag's items, in the bag's order.

export type Use =
  | { kind: "heal"; hp: number }
  | { kind: "cure" }
  /** the catch rate times this: a whole number or a half */
  | { kind: "capture"; bonus: number }
  /** keeps weaker wild monsters away for this many steps */
  | { kind: "repel"; steps: number };

export interface Item {
  name: string;
  price: number;
  use: Use;
  about: string;
}

export const ITEMS: Record<string, Item> = {
  jar: {
    name: "Jar",
    price: 200,
    use: { kind: "capture", bonus: 1 },
    about: "A glass jar with a cork. It holds a monster.",
  },
  stone_jar: {
    name: "Stone Jar",
    price: 600,
    use: { kind: "capture", bonus: 1.5 },
    about: "A heavy stoneware jar with a wired lid. Monsters find it harder to get out of.",
  },
  salve: { name: "Salve", price: 300, use: { kind: "heal", hp: 20 }, about: "Heals a monster by 20 HP." },
  thick_salve: { name: "Thick Salve", price: 700, use: { kind: "heal", hp: 60 }, about: "Heals a monster by 60 HP." },
  remedy: {
    name: "Remedy",
    price: 250,
    use: { kind: "cure" },
    about: "Cures a monster's poison, burn, paralysis or sleep.",
  },
  repellent: {
    name: "Repellent",
    price: 350,
    use: { kind: "repel", steps: 100 },
    about: "A bitter smell. Weaker wild monsters keep away for 100 steps.",
  },
};
