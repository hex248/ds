// the 12 types and how well each hits the others. anything not listed is 1x.

export const TYPES = [
  "normal",
  "fire",
  "water",
  "grass",
  "electric",
  "ground",
  "rock",
  "flying",
  "bug",
  "poison",
  "ghost",
  "dark",
] as const;
export type Type = (typeof TYPES)[number];

/** attacking type, then the defending types it hits for 2x, 0.5x or not at all */
export const CHART: Record<Type, { double?: Type[]; half?: Type[]; none?: Type[] }> = {
  normal: { half: ["rock"], none: ["ghost"] },
  fire: { double: ["grass", "bug"], half: ["fire", "water", "rock"] },
  water: { double: ["fire", "ground", "rock"], half: ["water", "grass"] },
  grass: { double: ["water", "ground", "rock"], half: ["fire", "grass", "flying", "bug", "poison"] },
  electric: { double: ["water", "flying"], half: ["grass", "electric"], none: ["ground"] },
  ground: { double: ["fire", "electric", "rock", "poison"], half: ["grass", "bug"], none: ["flying"] },
  rock: { double: ["fire", "flying", "bug"], half: ["ground"] },
  flying: { double: ["grass", "bug"], half: ["electric", "rock"] },
  bug: { double: ["grass", "dark"], half: ["fire", "flying", "poison", "ghost"] },
  poison: { double: ["grass"], half: ["ground", "rock", "poison", "ghost"] },
  ghost: { double: ["ghost"], half: ["dark"], none: ["normal"] },
  dark: { double: ["ghost"], half: ["dark"] },
};
