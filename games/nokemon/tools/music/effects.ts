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

  // --- moves, by type: airy for fire, drops and pops for water, breath and a bent note for ghosts
  fx_fire: { data: together([soft(0.8, 0.22, (t) => arch(0.8)(t) * (0.7 + 0.3 * Math.sin(t * 70))), 1]), peak: 0.34 },
  fx_fire_big: {
    data: together(
      [soft(1.2, 0.2, (t) => Math.min(1, t * 5) * Math.max(0, 1 - t / 1.2) * (0.75 + 0.25 * Math.sin(t * 55))), 3],
      [notes(1.2, [["drum", 48, 0.35, 0.8]]), 0.4],
    ),
    peak: 0.44,
  },
  fx_lure: {
    data: notes(1.6, [
      ["box", 74, 0, 0.6],
      ["box", 77, 0.4, 0.6],
      ["box", 73, 0.85, 0.7],
      ["breath", 62, 0, 0.35, 1.3],
    ]),
    peak: 0.34,
  },
  fx_bubbles: {
    data: notes(1, [
      ["pluck", 74, 0, 0.6],
      ["pluck", 79, 0.12, 0.6],
      ["pluck", 72, 0.26, 0.6],
      ["pluck", 81, 0.42, 0.7],
      ["pluck", 76, 0.56, 0.6],
      ["pluck", 84, 0.72, 0.6],
    ]),
    peak: 0.3,
  },
  fx_water: { data: soft(0.6, 0.32, (t) => Math.min(1, t * 20) * Math.exp(-t * 7)), peak: 0.38 },
  fx_water_big: {
    data: together([soft(1.3, 0.24, (t) => arch(1.3)(t)), 3], [notes(1.3, [["drum", 50, 0.35, 1]]), 0.4]),
    peak: 0.46,
  },
  fx_ghost: {
    data: notes(1.5, [
      ["murmur", 57, 0, 0.8, 1.2],
      ["murmur", 63, 0.1, 0.6, 1.1],
      ["breath", 81, 0.2, 0.35, 0.9],
    ]),
    peak: 0.42,
  },
  fx_stare: {
    data: notes(1.6, [
      ["murmur", 50, 0, 1, 1.3],
      ["murmur", 51, 0.3, 0.7, 1],
      ["toll", 45, 0.1, 0.3],
    ]),
    peak: 0.4,
  },
  fx_blows: {
    data: notes(0.8, [
      ["drum", 58, 0, 0.8],
      ["knock", 50, 0.01, 0.5],
      ["drum", 62, 0.12, 0.7],
      ["drum", 55, 0.24, 0.9],
      ["knock", 47, 0.25, 0.5],
    ]),
    peak: 0.42,
  },
  fx_voice: {
    data: notes(0.9, [
      ["reed", 76, 0, 0.6, 0.8],
      ["reed", 77, 0.04, 0.5, 0.8],
      ["breath", 88, 0, 0.4, 0.8],
    ]),
    peak: 0.36,
  },
  fx_toll: {
    data: notes(2, [
      ["toll", 50, 0, 1],
      ["toll", 57, 0.02, 0.3],
      ["breath", 62, 0.1, 0.25, 1.4],
    ]),
    peak: 0.46,
  },
  fx_glint: {
    data: notes(0.9, [
      ["box", 91, 0, 0.8],
      ["box", 98, 0.06, 0.7],
    ]),
    peak: 0.32,
  },
  fx_sleep: {
    data: notes(1.4, [
      ["breath", 57, 0, 0.7, 0.6],
      ["breath", 52, 0.7, 0.7, 0.7],
    ]),
    peak: 0.3,
  },
  fx_leaves: {
    data: together(
      [soft(0.9, 0.5, (t) => arch(0.9)(t) * (0.5 + 0.5 * Math.abs(Math.sin(t * 24)))), 2],
      [notes(0.9, [["pluck", 69, 0.36, 0.5]]), 0.3],
    ),
    peak: 0.32,
  },
  fx_bloom: {
    data: notes(1.8, [
      ["box", 74, 0, 0.6],
      ["box", 81, 0.2, 0.5],
      ["box", 80, 0.45, 0.5],
      ["box", 86, 0.75, 0.5],
      ["breath", 69, 0, 0.4, 1.6],
    ]),
    peak: 0.36,
  },
  fx_roots: {
    data: together(
      [soft(0.8, 0.16, (t) => arch(0.8)(t) * (0.55 + 0.45 * Math.sin(t * 60))), 4],
      [
        notes(0.8, [
          ["knock", 45, 0.05, 0.6],
          ["knock", 48, 0.18, 0.5],
          ["knock", 43, 0.34, 0.7],
        ]),
        0.5,
      ],
    ),
    peak: 0.38,
  },
  fx_slash: { data: soft(0.3, 0.55, (t) => Math.min(1, t * 40) * Math.exp(-t * 14)), peak: 0.32 },
  fx_spores: {
    data: notes(1.4, [
      ["breath", 74, 0, 0.6, 1.3],
      ["box", 86, 0.1, 0.25],
      ["box", 85, 0.5, 0.25],
      ["box", 82, 0.9, 0.25],
    ]),
    peak: 0.28,
  },
  fx_quake: {
    data: together(
      [soft(1.2, 0.07, (t) => arch(1.2)(t) * (0.7 + 0.3 * Math.sin(t * 50))), 10],
      [
        notes(1.2, [
          ["drum", 40, 0, 1],
          ["drum", 43, 0.3, 0.8],
          ["drum", 38, 0.6, 1],
        ]),
        0.7,
      ],
    ),
    peak: 0.5,
  },
  fx_goo: {
    data: together(
      [soft(0.8, 0.2, (t) => Math.max(0, Math.sin(t * 25)) * Math.exp(-t * 2)), 3],
      [
        notes(0.8, [
          ["pluck", 48, 0.3, 0.7],
          ["pluck", 45, 0.42, 0.7],
          ["pluck", 50, 0.54, 0.6],
        ]),
        0.5,
      ],
    ),
    peak: 0.36,
  },
  fx_rocks: {
    data: notes(1, [
      ["knock", 45, 0, 0.7],
      ["drum", 50, 0.1, 0.8],
      ["knock", 50, 0.2, 0.6],
      ["drum", 46, 0.32, 1],
      ["knock", 43, 0.44, 0.7],
      ["drum", 48, 0.56, 0.8],
      ["knock", 52, 0.68, 0.4],
    ]),
    peak: 0.44,
  },
  fx_wind: { data: soft(0.8, 0.28, (t) => arch(0.8)(t) ** 2), peak: 0.32 },
  fx_wind_big: { data: soft(1.2, 0.24, (t) => arch(1.2)(t) * (0.7 + 0.3 * Math.sin(t * 13))), peak: 0.42 },
  fx_fumes: {
    data: together(
      [soft(1.2, 0.36, (t) => arch(1.2)(t)), 1],
      [
        notes(1.2, [
          ["pluck", 58, 0.2, 0.5],
          ["pluck", 55, 0.5, 0.5],
          ["pluck", 60, 0.75, 0.5],
        ]),
        0.2,
      ],
    ),
    peak: 0.28,
  },
  fx_bite: {
    data: notes(0.4, [
      ["knock", 57, 0, 0.8],
      ["knock", 45, 0.03, 1],
      ["drum", 52, 0.03, 0.6],
    ]),
    peak: 0.44,
  },
  fx_wail: {
    data: notes(1.5, [
      ["whale", 62, 0, 0.8, 1.4],
      ["murmur", 61, 0.1, 0.6, 1.2],
      ["murmur", 67, 0.3, 0.4, 0.9],
    ]),
    peak: 0.42,
  },
  fx_moths: { data: soft(1.2, 0.4, (t) => arch(1.2)(t) * Math.max(0, Math.sin(t * 90)) ** 2), peak: 0.24 },
  fx_swarm: {
    data: notes(1.2, [
      ["reed", 57, 0, 0.6, 1.1],
      ["reed", 57.4, 0.05, 0.6, 1.1],
      ["reed", 64.3, 0.2, 0.3, 0.9],
    ]),
    peak: 0.24,
  },
  // the three knocks land a third of a second apart, as the blows do
  fx_knocks: {
    data: notes(1.2, [
      ["knock", 43, 0, 1],
      ["drum", 45, 0, 0.6],
      ["knock", 43, 0.333, 1],
      ["drum", 45, 0.333, 0.6],
      ["knock", 42, 0.667, 1],
      ["drum", 43, 0.667, 0.8],
    ]),
    peak: 0.48,
  },
  fx_silk: {
    data: notes(0.9, [
      ["pluck", 81, 0, 0.4],
      ["pluck", 83, 0.08, 0.4],
      ["pluck", 86, 0.16, 0.4],
      ["pluck", 88, 0.26, 0.5],
      ["breath", 81, 0.1, 0.3, 0.7],
    ]),
    peak: 0.28,
  },
  fx_zap: {
    data: together(
      [soft(0.6, 0.6, (t) => (Math.sin(t * 190) > 0.2 ? 1 : 0.1) * Math.exp(-t * 4)), 1],
      [notes(0.6, [["reed", 81, 0, 0.5, 0.4]]), 0.25],
    ),
    peak: 0.28,
  },
  fx_zap_big: {
    data: together(
      [soft(1, 0.45, (t) => (Math.sin(t * 160) > 0 ? 1 : 0.2) * Math.exp(-((t * 3) % 1) * 3) * (1 - t)), 1.6],
      [
        notes(1, [
          ["drum", 46, 0.02, 1],
          ["drum", 42, 0.35, 1],
          ["hum", 57, 0, 0.5, 0.9],
        ]),
        0.35,
      ],
    ),
    peak: 0.4,
  },
  fx_tune: {
    data: notes(1.2, [
      ["reed", 69, 0, 0.4, 0.3],
      ["reed", 74, 0.28, 0.4, 0.3],
      ["reed", 71, 0.56, 0.4, 0.5],
      ["static", 60, 0, 0.3],
      ["static", 60, 0.4, 0.3],
    ]),
    peak: 0.28,
  },
};
