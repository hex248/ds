import { song } from "../../../../shared/tools/music/format.ts";
import { perBar, up } from "../../../../shared/tools/music/helpers.ts";
import { nightmareDrums, nightmareKit } from "./kit.ts";

// the bass: driven 16ths on the root, rubbing against the semitone above
const chug = (roots: string[]) =>
  perBar(
    roots,
    (r) => `!${r} ${r} ${r} ${r} !${r} ${r} ${r} ${up(r, 1)} !${r} ${r} ${r} ${r} !${r} ${r} ${up(r, 1)} ${r}`,
  );
// the same, choked to 8ths for the breakdown
const stalk = (roots: string[]) => `8: ${perBar(roots, (r) => `!${r} . ${r} . . ${r} ${up(r, 1)} .`)}`;

const roots = ["d2", "eb2", "d2", "c2", "d2", "eb2", "bb1", "a1"];

// pip's motif in d phrygian: a d f e-flat d, the flat second where the
// candy version had its step home. it keeps breaking off and sliding down
// to the tritone (a flat)
export default song({
  name: "nightmare",
  brief:
    "the nightmare phase: pip's motif gone sour in d phrygian, distorted chugging bass, wide detuned drones, crushed drums, eerie and driving",
  bpm: 164,
  key: "d phrygian",
  loopFrom: 0,
  gain: 0.8,
  fx: {
    delay: { time: 0.75, feedback: 0.45, tone: 0.3 },
    reverb: { size: 0.85, damping: 0.6, level: 1 },
    duck: { depth: 0.65, release: 160 },
  },
  instruments: {
    lead: {
      wave: "pulse",
      width: 0.3,
      unison: 2,
      detune: 0.32,
      spread: 0.6,
      attack: 6,
      decay: 500,
      sustain: 0.7,
      release: 200,
      drive: 2,
      filter: { type: "low", cutoff: 2400, resonance: 1.4 },
      vibrato: { depth: 0.45, rate: 7, delay: 60 },
      glide: 90,
      gain: 0.24,
      delay: 0.38,
      reverb: 0.4,
      ducked: true,
    },
    shriek: {
      wave: "saw",
      unison: 2,
      detune: 0.5,
      spread: 1,
      attack: 30,
      decay: 600,
      sustain: 0.6,
      release: 300,
      pitch: { from: -3, time: 140 },
      bits: 6,
      filter: { type: "band", cutoff: 1800, resonance: 1.6 },
      vibrato: { depth: 0.6, rate: 9, delay: 120 },
      glide: 120,
      gain: 0.22,
      delay: 0.3,
      reverb: 0.55,
      ducked: true,
    },
    // a music box with two tines that don't agree
    bell: {
      wave: "sine",
      unison: 2,
      detune: 0.35,
      spread: 0.8,
      attack: 1,
      decay: 1100,
      sustain: 0,
      release: 600,
      gain: 0.34,
      delay: 0.5,
      reverb: 0.7,
    },
    chug: {
      wave: "saw",
      unison: 2,
      detune: 0.15,
      spread: 0.3,
      attack: 1,
      decay: 110,
      sustain: 0.25,
      release: 25,
      drive: 4,
      filter: { type: "low", cutoff: 700, resonance: 1.6, env: 1.8, decay: 70, keytrack: 0.5 },
      gain: 0.26,
      ducked: true,
    },
    drone: {
      wave: "saw",
      unison: 3,
      detune: 0.45,
      spread: 1,
      attack: 700,
      decay: 1000,
      sustain: 0.9,
      release: 900,
      filter: { type: "low", cutoff: 420, resonance: 3 },
      glide: 400,
      gain: 0.16,
      reverb: 0.6,
      ducked: true,
    },
    ...nightmareKit,
  },
  channels: {
    lead: { instrument: "lead", melodic: true },
    shriek: { instrument: "shriek", melodic: true },
    bell: { instrument: "bell" },
    chug: { instrument: "chug" },
    drone: { instrument: "drone" },
    drums: { instrument: "kick", kit: nightmareDrums },
    hats: { instrument: "hat", kit: { h: "hat", o: "open" } },
  },
  patterns: {
    // the motif, broken off and answered by silence
    a: {
      chords: "Dm | Eb | Dm | C | Dm | Eb | Bb | A5",
      lead: "8: a4 d5 - f5 eb5 d5 - . | . . . . eb5 - d5 - | a4 d5 - f5 eb5 d5 - a5 | g5 - - - f5 - eb5 - | d6 - - - c6 - a5 - | bb5 - - - g5 - eb5 - | f5 - - - d5 - bb4 - | a4 - - - - - ~ab4 -",
      chug: chug(roots),
      drone: `4: ${perBar(roots, (r) => `${up(r, 12)}*4`)}`,
      drums:
        "k . . . s . . . k . k . s . . . | % | % | k . . . s . . . k . k . s . s . | k . . . s . . . k . k . s . . . | % | % | k . . . s . . k t . t . s s s s",
      hats: "h . h . h . h . h . h . h . h . | % | % | % | % | % | % | h . h . h . h . o . . . . . . .",
    },
    // the shriek takes it an octave up, through the tritone chord
    b: {
      chords: "Dm | Eb | Dm | Eb | Gm | Ab | Bb | A5",
      shriek:
        "8: d6 - - - - - eb6 d6 | eb6 - - - - - d6 c6 | d6 - - - a5 - f5 - | g5 - - - eb5 - bb4 - | bb5 - - - a5 - g5 - | ab5 - - - - - g5 - | f5 - d5 - bb4 - d5 - | e5 - - - a4 - - .",
      chug: chug(["d2", "eb2", "d2", "eb2", "g1", "ab1", "bb1", "a1"]),
      drone: "4: d3*4 | eb3*4 | d3*4 | eb3*4 | g2*4 | ab2*4 | bb2*4 | a2*4",
      drums: "k . k . s . k . k . k . s . k k | % | % | % | % | % | % | k . k . s . k . t . t . t t t t",
      hats: "h h o h h h o h h h o h h h o h | % | % | % | % | % | % | h h h h h h h h o . . . . . . .",
    },
    // the floor drops out: a bell, the drone and a stalking bass
    c: {
      chords: "Dm | Eb | Dm | Eb | Dm | Eb | Bb | A5",
      bell: "4: d6 . . a5 | eb6 . . . | d6 . . a5 | ab5 . . . | d6 . . a5 | eb6 . . . | f5 . d5 . | a4 . . .",
      chug: stalk(["d2", "eb2", "d2", "eb2", "d2", "eb2", "bb1", "a1"]),
      drone: "4: d3*4 | ~eb3*4 | ~d3*4 | ~eb3*4 | ~d3*4 | ~eb3*4 | ~bb2*4 | ~a2*4",
      drums:
        "k . . . . . . . s . . . . . . . | % | % | % | % | % | k . . . . . . . s . . . s . . . | k . k . s . s . t t t t s s s s",
      hats: "8: . . h . . . h . | % | % | % | % | % | % | h h h h h h h h",
    },
  },
  order: ["a", "b", "c"],
});
