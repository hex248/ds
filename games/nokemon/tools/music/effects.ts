// the sound effects: menus, the field and battles. small and quiet, and nothing distorted.
import { notes, type Short, soft, together } from "./mix.ts";

const arch = (length: number) => (t: number) => Math.sin(Math.min(1, t / length) * Math.PI);

export const EFFECTS: Record<string, Short> = {
  // --- menus and text: the music box, barely touched
  move: { data: notes(0.12, [["box", 86, 0, 1]]), peak: 0.2 },
  choose: {
    data: notes(0.3, [
      ["box", 86, 0, 0.8],
      ["box", 93, 0.05, 1],
    ]),
    peak: 0.3,
  },
  back: {
    data: notes(0.26, [
      ["box", 86, 0, 0.8],
      ["box", 81, 0.05, 1],
    ]),
    peak: 0.26,
  },
  page: { data: notes(0.1, [["box", 81, 0, 1]]), peak: 0.16 },

  // --- walking about
  grass: { data: soft(0.2, 0.45, arch(0.2)), peak: 0.15 },
  hop: {
    data: notes(0.3, [
      ["pluck", 50, 0, 0.8],
      ["pluck", 57, 0.07, 1],
    ]),
    peak: 0.32,
  },
  door: {
    data: notes(0.32, [
      ["drum", 60, 0, 0.9],
      ["knock", 52, 0.03, 0.7],
    ]),
    peak: 0.4,
  },
  alert: {
    data: notes(0.5, [
      ["box", 88, 0, 1],
      ["box", 89, 0.07, 1],
      ["pluck", 62, 0, 0.6],
    ]),
    peak: 0.5,
  },
  item: {
    data: notes(0.9, [
      ["box", 81, 0, 0.8],
      ["box", 86, 0.09, 0.8],
      ["box", 89, 0.18, 1],
    ]),
    peak: 0.45,
  },
  rest: {
    data: notes(2, [
      ["toll", 62, 0, 0.6],
      ["box", 81, 0.1, 0.7],
      ["box", 86, 0.35, 0.8],
      ["box", 88, 0.6, 0.8],
      ["box", 93, 0.85, 0.9],
    ]),
    peak: 0.5,
  },
  saved: {
    data: notes(0.9, [
      ["box", 86, 0, 0.8],
      ["box", 93, 0.12, 1],
      ["toll", 62, 0.12, 0.3],
    ]),
    peak: 0.4,
  },
  encounter: {
    data: notes(
      0.9,
      [
        ["murmur", 62, 0, 0.7, 0.55],
        ["murmur", 63, 0, 0.5, 0.55],
        ["pluck", 38, 0.5, 1],
        ["drum", 60, 0.5, 0.8],
      ],
      2,
    ),
    peak: 0.55,
  },

  // --- battles
  hit: {
    data: notes(0.24, [
      ["drum", 64, 0, 0.8],
      ["knock", 57, 0, 1],
    ]),
    peak: 0.45,
  },
  hit_strong: {
    data: notes(0.42, [
      ["drum", 60, 0, 1],
      ["knock", 52, 0, 1],
      ["knock", 45, 0.03, 0.8],
      ["pluck", 50, 0, 0.6],
    ]),
    peak: 0.62,
  },
  hit_weak: { data: notes(0.14, [["knock", 48, 0, 1]]), peak: 0.26 },
  faint: {
    data: notes(0.9, [
      ["pluck", 57, 0, 1],
      ["pluck", 53, 0.12, 0.9],
      ["pluck", 50, 0.24, 0.8],
      ["pluck", 45, 0.38, 0.8],
    ]),
    peak: 0.45,
  },
  heal: {
    data: notes(0.8, [
      ["box", 81, 0, 0.7],
      ["box", 84, 0.08, 0.8],
      ["box", 88, 0.16, 0.9],
      ["breath", 69, 0, 0.3, 0.6],
    ]),
    peak: 0.38,
  },
  stat_up: {
    data: notes(0.5, [
      ["pluck", 57, 0, 0.8],
      ["pluck", 62, 0.07, 0.9],
      ["pluck", 69, 0.14, 1],
    ]),
    peak: 0.36,
  },
  stat_down: {
    data: notes(0.5, [
      ["pluck", 62, 0, 1],
      ["pluck", 57, 0.08, 0.9],
      ["pluck", 51, 0.16, 0.9],
    ]),
    peak: 0.36,
  },
  ailment: {
    data: notes(0.7, [
      ["murmur", 62, 0, 0.7, 0.65],
      ["murmur", 68, 0, 0.5, 0.65],
    ]),
    peak: 0.36,
  },
  away: {
    data: notes(0.5, [
      ["drum", 67, 0, 0.7],
      ["drum", 67, 0.1, 0.6],
      ["drum", 67, 0.2, 0.5],
      ["drum", 67, 0.3, 0.3],
    ]),
    peak: 0.35,
  },
  jar_throw: { data: soft(0.4, 0.3, (t) => arch(0.4)(t) ** 2), peak: 0.28 },
  jar_shake: {
    data: notes(0.3, [
      ["knock", 64, 0, 0.8],
      ["box", 98, 0, 0.35],
    ]),
    peak: 0.38,
  },
  jar_break: {
    data: notes(0.5, [
      ["knock", 67, 0, 0.7],
      ["box", 98, 0, 0.6],
      ["box", 93, 0.03, 0.6],
      ["box", 89, 0.07, 0.7],
      ["box", 86, 0.12, 0.6],
    ]),
    peak: 0.42,
  },
  splash: {
    data: together(
      [soft(1.1, 0.3, (t) => Math.min(1, t * 14) * Math.exp(-t * 4.5)), 3],
      [notes(1.1, [["drum", 53, 0, 1]]), 0.5],
    ),
    peak: 0.5,
  },
};
