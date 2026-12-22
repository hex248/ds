// the stings: short sounds that play over the music, made of the same instruments, and the two noises
// deepcaller makes. 16 khz, mono.
import { notes, RATE, type Short, shaped } from "./mix.ts";

/** something the size of a bay, calling out: a deep note that swells up, bends and sinks away */
function roar(): Float32Array {
  const length = 2.8;
  let phase = 0;
  let air = 0;
  let breath = 0;
  return shaped(length, (t, random) => {
    // up into the note, then slowly down out of it
    const pitch = 74 * (1 - 0.22 * Math.exp(-t * 5)) * (1 - 0.2 * (t / length) ** 2) * (1 + 0.012 * Math.sin(t * 26));
    phase += (Math.PI * 2 * pitch) / RATE;
    // its upper notes open with the swell and close again, like a mouth
    const open = Math.sin(Math.min(1, t / length) ** 0.7 * Math.PI);
    const body =
      Math.sin(phase) +
      0.6 * Math.sin(phase * 2 + 0.4) +
      0.5 * open * Math.sin(phase * 3 + 1.1) +
      0.38 * open * Math.sin(phase * 4.01) +
      0.26 * open * open * Math.sin(phase * 5.02) +
      0.17 * open * open * Math.sin(phase * 6.01 + 0.7) +
      0.1 * open * open * Math.sin(phase * 7.03 + 2);
    // two soft filters, so there's breath in it but no hiss
    air += (random() - air) * 0.07;
    breath += (air - breath) * 0.12;
    const swell = Math.min(1, t / 0.45) ** 1.5 * Math.min(1, (length - t) / 1.3) ** 1.4;
    return (body * (0.9 + 0.1 * Math.sin(t * Math.PI * 2 * 7)) + breath * 3 * open) * swell;
  });
}

/** the ground moving: low notes a little apart, throbbing against each other, over soft low noise */
function rumble(): Float32Array {
  let low = 0;
  let lower = 0;
  let lowest = 0;
  return shaped(2, (t, random) => {
    low += (random() - low) * 0.05;
    lower += (low - lower) * 0.05;
    lowest += (lower - lowest) * 0.08;
    const turn = t * Math.PI * 2;
    const notes =
      Math.sin(turn * 47) +
      0.8 * Math.sin(turn * 52.5 + 1) +
      0.6 * Math.sin(turn * 94 + 2) +
      0.45 * Math.sin(turn * 105 + 0.5) +
      0.25 * Math.sin(turn * 157);
    return (notes * 0.4 + lowest * 14) * Math.sin((t / 2) * Math.PI) ** 1.2;
  });
}

export const STINGS: Record<string, Short> = {
  // the lid goes on: the tune's first notes, settled
  caught: {
    data: notes(2.2, [
      ["box", 81, 0, 0.8],
      ["box", 84, 0.16, 0.8],
      ["box", 86, 0.32, 0.9],
      ["box", 89, 0.52, 1],
      ["toll", 62, 0.52, 0.6],
    ]),
    peak: 0.8,
  },
  level_up: {
    data: notes(1.2, [
      ["box", 81, 0, 0.8],
      ["box", 86, 0.11, 0.9],
      ["box", 93, 0.22, 0.8],
    ]),
    peak: 0.7,
  },
  // the fog lifts, and it isn't quite what it was
  evolved: {
    data: notes(2.6, [
      ["breath", 62, 0, 0.5, 1.4],
      ["box", 81, 0.1, 0.7],
      ["box", 84, 0.3, 0.7],
      ["box", 86, 0.5, 0.8],
      ["box", 89, 0.7, 0.8],
      ["box", 93, 1, 1],
      ["toll", 57, 1, 0.6],
    ]),
    peak: 0.8,
  },
  // sucked in backwards, then nothing but the bell
  reveal: {
    data: notes(
      3.2,
      [
        ["murmur", 62, 0, 0.5, 1.1],
        ["murmur", 63, 0, 0.5, 1.1],
        ["murmur", 69, 0, 0.4, 1.1],
        ["static", 60, 0.75, 0.5],
        ["toll", 51, 1.15, 1],
        ["heart", 60, 1.15, 0.9],
      ],
      2.4,
    ),
    peak: 0.9,
  },
  roar: { data: roar(), peak: 0.8 },
  rumble: { data: rumble(), peak: 0.65 },
};
