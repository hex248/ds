import { song } from "../../../../shared/tools/music/format.ts";
import { perBar, up } from "../../../../shared/tools/music/helpers.ts";
import { candyKit, hats } from "./kit.ts";

const chordsA = ["C", "Am", "F", "G", "C", "Am", "Fm", "G"];
const chordsB = ["F", "G", "Em", "Am", "Dm", "G", "Fm", "G"];
const rootsA = ["c3", "a2", "f2", "g2", "c3", "a2", "f2", "g2"];
const rootsB = ["f2", "g2", "e2", "a2", "d2", "g2", "f2", "g2"];
const bass = (roots: string[]) => `8: ${perBar(roots, (r) => `${r} - - ${up(r, 7)} ${up(r, 12)} - ${up(r, 7)} -`)}`;

// pip's motif, slow and music-box sweet. the minor iv (fm, its a flat) in the
// seventh bar of each half is the one thing not quite right
export default song({
  name: "title",
  brief:
    "the title screen: an inviting, sweet music-box take on pip's motif, with one borrowed minor chord that hints at what's coming",
  bpm: 100,
  swing: 0.2,
  key: "c major",
  loopFrom: 0,
  gain: 1.0,
  fx: {
    delay: { time: 0.75, feedback: 0.4, tone: 0.35 },
    reverb: { size: 0.75, damping: 0.4, level: 1 },
    duck: { depth: 0.25, release: 250 },
  },
  instruments: {
    bell: {
      wave: "triangle",
      attack: 2,
      decay: 900,
      sustain: 0,
      release: 500,
      vibrato: { depth: 0.12, rate: 5, delay: 200 },
      gain: 0.42,
      delay: 0.4,
      reverb: 0.5,
    },
    sparkle: {
      wave: "sine",
      attack: 2,
      decay: 500,
      sustain: 0,
      release: 300,
      gain: 0.18,
      pan: 0.5,
      delay: 0.5,
      reverb: 0.6,
    },
    arp: {
      wave: "pulse",
      width: 0.125,
      arpRate: 95,
      attack: 4,
      decay: 1500,
      sustain: 0.5,
      release: 300,
      filter: { type: "low", cutoff: 2200 },
      gain: 0.12,
      pan: -0.45,
      reverb: 0.4,
      ducked: true,
    },
    pad: {
      wave: "saw",
      unison: 3,
      detune: 0.18,
      spread: 1,
      attack: 500,
      decay: 1000,
      sustain: 0.8,
      release: 900,
      filter: { type: "low", cutoff: 900, resonance: 0.7 },
      gain: 0.1,
      reverb: 0.6,
      ducked: true,
    },
    bass: { wave: "triangle", attack: 3, decay: 400, sustain: 0.4, release: 80, gain: 0.45, ducked: true },
    ...candyKit,
  },
  channels: {
    bell: { instrument: "bell", melodic: true },
    sparkle: { instrument: "sparkle" },
    arp: { instrument: "arp" },
    pad: { instrument: "pad", poly: true },
    bass: { instrument: "bass" },
    drums: { instrument: "kick", kit: { k: "kick", c: "clap" } },
    hats: { instrument: "hat", kit: hats },
  },
  patterns: {
    a: {
      chords: chordsA.join(" | "),
      bell: "8: g4 - c5 - e5 - d5 c5 | e5 - - - a4 - - . | f5 - e5 - c5 - a4 c5 | d5 - - - - - . . | g4 - c5 - e5 - g5 - | a5 - g5 - e5 - c5 - | c5 - ab4 - f4 - ab4 - | g4 - - - - - . .",
      sparkle: "4: . . . . | . . e6 . | . . . . | . . d6 b5 | . . . . | . . . c6 | . . . . | . . b5 d6",
      arp: "4: c5:majo*4 | a4:mino*4 | f4:majo*4 | g4:majo*4 | c5:majo*4 | a4:mino*4 | f4:mino*4 | g4:majo*4",
      pad: "4: c4+e4+g4*4 | c4+e4+a4*4 | c4+f4+a4*4 | b3+d4+g4*4 | c4+e4+g4*4 | c4+e4+a4*4 | c4+f4+ab4*4 | b3+d4+g4*4",
      bass: bass(rootsA),
      hats: "8: . . h . . . h . | % | % | % | % | % | % | . . h . . . h h",
    },
    b: {
      chords: chordsB.join(" | "),
      bell: "8: a4 - c5 - f5 - e5 - | d5 - - - b4 - g4 - | e5 - g5 - b5 - a5 g5 | a5 - - - e5 - - . | f5 - e5 - d5 - a4 - | b4 - d5 - g5 - f5 - | ab5 - g5 - f5 - c5 - | d5 - - - b4 - . .",
      sparkle: "4: . . . c6 | . . . . | . . . e6 | . . . . | . . . a5 | . . . . | . . . . | . . . .",
      arp: "4: f4:maj7*4 | g4:majo*4 | e4:mino*4 | a4:mino*4 | d4:min7*4 | g4:dom7*4 | f4:mino*4 | g4:majo*4",
      pad: "4: c4+f4+a4*4 | b3+d4+g4*4 | b3+e4+g4*4 | c4+e4+a4*4 | c4+d4+f4*4 | b3+d4+f4*4 | c4+f4+ab4*4 | b3+d4+g4*4",
      bass: bass(rootsB),
      drums: "k . . . . . . . . . . . c . . . | % | % | % | % | % | % | k . . . . . . . . . c . c . c .",
      hats: "8: . . h . . . h . | % | % | % | % | % | % | . . h . h h h h",
    },
  },
  order: ["a", "b"],
});
