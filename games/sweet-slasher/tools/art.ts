// what's still kept as character grids: the named palette. one character is one pixel; `palette`
// maps characters to colours. everything else is drawn in tools/sprites; the font is shared
// (games/shared/tools/font.ts).

/** the named colours, first in the shared 256-colour palette (index 0 is transparent); drawn sprites' colours follow */
export const palette: Record<string, string> = {
  k: "#2b1633", // outline
  w: "#ffffff",
  P: "#ff4f9a", // hot pink
  p: "#ff9cc8",
  q: "#ffd1e6",
  C: "#2fc8ff", // cyan
  c: "#a6efff",
  M: "#2fd68f", // mint
  m: "#b4ffd8",
  Y: "#ffcf2f", // lemon
  y: "#fff3a3",
  G: "#9a5bff", // grape
  g: "#d6bcff",
  O: "#ff8a3d", // orange
  o: "#ffc08a",
  R: "#ff3d5a", // cherry
  r: "#ff8c9b",
  B: "#3d6bff", // blue
  b: "#9cb8ff",
  N: "#8a4b2b", // chocolate
  n: "#c27a4e",
  f: "#ffe6f1", // floor
  F: "#ffd5e8",
  h: "#fff6fa",
  x: "#f4bcd6", // floor shadow
  u: "#3a1f4a", // ui dark
  U: "#5b3270",
  v: "#7d4a95",
  L: "#fff0f7", // ui light
  l: "#ffe0ee",
  // the nightmare: blood, bone, rot and the dark
  D: "#4a0710", // dried blood
  E: "#9e1022", // blood
  e: "#e0332f", // fresh blood
  i: "#120a0f", // void
  j: "#33262d", // ash
  J: "#6b5a61", // grey ash
  s: "#d8c8b4", // bone
  S: "#8c7a6b", // dirty bone
  t: "#3f4a2c", // rot
  T: "#76844c", // sick green
  z: "#1d1218", // dark floor
  Z: "#281820", // dark floor, the other square
  H: "#3a2430", // dark floor, light
  K: "#140b10", // dark floor, shadow
  // the nightmare's monsters: each kind its own colour, a dull red outline, and eyes that glow
  a: "#7a1426", // their outline
  V: "#fff4b0", // an eye's glow
  W: "#ff8a2a", // around it
  Q: "#9dbb3c", // bile
  A: "#6a3cc4", // violet
};
