import { noteName, noteNumber } from "../compile.ts";

/** a note name moved by semitones: up("c2", 12) is "c3" */
export function up(note: string, semitones: number) {
  return noteName(noteNumber(note) + semitones);
}

/** a line made of one bar per root, each written by `bar` */
export function perBar(roots: string[], bar: (root: string) => string) {
  return roots.map(bar).join(" | ");
}

/** a chord's notes struck together, from a root and offsets: stack("c4", [0, 4, 7]) is "c4+e4+g4" */
export function stack(root: string, offsets: number[]) {
  return offsets.map((o) => up(root, o)).join("+");
}
