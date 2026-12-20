import { song } from "../../../../shared/tools/music/format.ts";
import { perBar, stack, up } from "../../../../shared/tools/music/helpers.ts";
import { nightmareDrums, nightmareKit } from "./kit.ts";

// relentless 16ths on the root, the semitone above snapping at the end of each beat
const grind = (roots: string[]) =>
  perBar(roots, (r) => Array.from({ length: 4 }, (_, i) => `!${r} ${r} ${r} ${i % 2 ? up(r, 1) : r}`).join(" "));
// chords stabbed on the off-beats
const stabs = (chords: [string, number[]][]) =>
  `8: ${chords.map(([r, c]) => Array.from({ length: 4 }, () => `. ${stack(r, c)}`).join(" ")).join(" | ")}`;

const MINOR = [0, 3, 7];
const MAJOR = [0, 4, 7];
const FIFTH = [0, 7, 12];

// the sweet tooth: pip's motif at full tilt in d phrygian, every bar
// grinding against the tritone
export default song({
  name: "sweettooth",
  brief:
    "the sweet tooth, the last boss: the nightmare at full tilt, pip's motif hammered out over a grinding bass, stabbing chords and a sidechain that never lets up",
  bpm: 176,
  key: "d phrygian",
  loopFrom: 0,
  gain: 0.7,
  fx: {
    delay: { time: 0.5, feedback: 0.35, tone: 0.35 },
    reverb: { size: 0.8, damping: 0.55, level: 1 },
    duck: { depth: 0.75, release: 130 },
  },
  instruments: {
    lead: {
      wave: "saw",
      unison: 3,
      detune: 0.28,
      spread: 0.7,
      attack: 3,
      decay: 350,
      sustain: 0.75,
      release: 120,
      drive: 2.5,
      filter: { type: "low", cutoff: 2000, resonance: 1.6, env: 1.2, decay: 150, keytrack: 0.3 },
      vibrato: { depth: 0.35, rate: 7.5, delay: 140 },
      glide: 50,
      gain: 0.24,
      delay: 0.25,
      reverb: 0.3,
      ducked: true,
    },
    stab: {
      wave: "pulse",
      width: 0.35,
      unison: 2,
      detune: 0.2,
      spread: 0.8,
      attack: 1,
      decay: 120,
      sustain: 0,
      release: 40,
      bits: 5,
      filter: { type: "low", cutoff: 2600, resonance: 1.2 },
      gain: 0.32,
      reverb: 0.3,
      ducked: true,
    },
    grind: {
      wave: "saw",
      unison: 2,
      detune: 0.2,
      spread: 0.3,
      sub: 0.3,
      attack: 1,
      decay: 80,
      sustain: 0.3,
      release: 20,
      drive: 5,
      filter: { type: "low", cutoff: 800, resonance: 2, env: 2, decay: 60, keytrack: 0.5 },
      gain: 0.25,
      ducked: true,
    },
    ...nightmareKit,
  },
  channels: {
    lead: { instrument: "lead", melodic: true },
    stab: { instrument: "stab", poly: true },
    grind: { instrument: "grind" },
    drums: { instrument: "kick", kit: nightmareDrums },
    hats: { instrument: "hat", kit: { h: "hat", o: "open" } },
  },
  patterns: {
    a: {
      chords: "Dm | Eb | Dm | Ab | Dm | Eb | Bb | A5",
      lead: "8: a4 d5 - f5 eb5 d5 . d5 | eb5 g5 - bb5 ab5 g5 . eb5 | a4 d5 - f5 eb5 d5 . a5 | ab5 - - - g5 - eb5 - | d6 - c6 - a5 - f5 - | g5 - - - bb5 - eb6 - | d6 - - - bb5 - f5 - | e5 - - - ab5 - ~a5 -",
      stab: stabs([
        ["d4", MINOR],
        ["eb4", MAJOR],
        ["d4", MINOR],
        ["ab3", MAJOR],
        ["d4", MINOR],
        ["eb4", MAJOR],
        ["bb3", MAJOR],
        ["a3", FIFTH],
      ]),
      grind: grind(["d2", "eb2", "d2", "ab1", "d2", "eb2", "bb1", "a1"]),
      drums:
        "k . k . s . k . k . k . s . k k | % | % | k . k . s . k . k . k . s . s s | k . k . s . k . k . k . s . k k | % | % | k . t . t . t . s s s s s s s s",
      hats: "h h o h h h o h h h o h h h o h | % | % | % | % | % | % | h h h h h h h h o . . . . . . .",
    },
    b: {
      chords: "Gm | Ab | Dm | Eb | Gm | Ab | Bb | A5",
      lead: "8: d6 - - - - - bb5 - | c6 - - - - - ab5 - | a5 - - - - - f5 - | g5 - - - bb5 - eb6 - | d6 - - - - - bb5 - | eb6 - - - c6 - ab5 - | f6 - - - d6 - bb5 - | e5 - - - a4 - - .",
      stab: stabs([
        ["g3", MINOR],
        ["ab3", MAJOR],
        ["d4", MINOR],
        ["eb4", MAJOR],
        ["g3", MINOR],
        ["ab3", MAJOR],
        ["bb3", MAJOR],
        ["a3", FIFTH],
      ]),
      grind: grind(["g1", "ab1", "d2", "eb2", "g1", "ab1", "bb1", "a1"]),
      drums:
        "k . . . s . . . k . k . s . . . | k . . . s . . k k . k . s . . . | % | k . . . s . . . t . t . s . s s | k . . . s . . . k . k . s . . . | k . . . s . . k k . k . s . . . | % | k . t . t . t . s s s s s s s s",
      hats: "8: h o h o h o h o | % | % | % | % | % | % | h h h h o . . .",
    },
  },
  order: ["a", "b"],
});
