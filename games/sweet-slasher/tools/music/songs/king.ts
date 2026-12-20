import { song } from "../../../../shared/tools/music/format.ts";
import { perBar, up } from "../../../../shared/tools/music/helpers.ts";
import { candyKit, hats } from "./kit.ts";

// octaves pumping in 16ths
const pump = (roots: string[]) => perBar(roots, (r) => Array.from({ length: 8 }, () => `${r} ${up(r, 12)}`).join(" "));

// the gumdrop king: pip's motif in c minor, pompous and marching, the v a
// major chord (b natural) so it pulls hard back home
export default song({
  name: "king",
  brief:
    "the gumdrop king's boss fight: pip's motif turned into a pompous, driving minor-key march with brassy saws and a pumping octave bass",
  bpm: 156,
  key: "c minor",
  loopFrom: 1,
  gain: 0.8,
  fx: {
    delay: { time: 0.5, feedback: 0.25, tone: 0.4 },
    reverb: { size: 0.6, damping: 0.5, level: 1 },
    duck: { depth: 0.6, release: 150 },
  },
  instruments: {
    brass: {
      wave: "saw",
      unison: 2,
      detune: 0.14,
      spread: 0.5,
      attack: 6,
      decay: 300,
      sustain: 0.7,
      release: 90,
      filter: { type: "low", cutoff: 1400, resonance: 1.2, env: 1.6, decay: 180, keytrack: 0.4 },
      vibrato: { depth: 0.2, rate: 6, delay: 200 },
      glide: 40,
      gain: 0.3,
      delay: 0.22,
      reverb: 0.25,
      ducked: true,
    },
    square: {
      wave: "pulse",
      width: 0.5,
      attack: 2,
      decay: 200,
      sustain: 0.5,
      release: 60,
      gain: 0.24,
      pan: 0.45,
      reverb: 0.2,
      ducked: true,
    },
    arp: {
      wave: "pulse",
      width: 0.25,
      arpRate: 26,
      attack: 1,
      decay: 600,
      sustain: 0.6,
      release: 50,
      filter: { type: "low", cutoff: 3200 },
      gain: 0.15,
      pan: -0.45,
      delay: 0.15,
      ducked: true,
    },
    bass: {
      wave: "pulse",
      width: 0.4,
      attack: 1,
      decay: 90,
      sustain: 0.4,
      release: 20,
      filter: { type: "low", cutoff: 900, resonance: 1.5, env: 1.5, decay: 70 },
      gain: 0.32,
      ducked: true,
    },
    tom: {
      wave: "triangle",
      note: "g2",
      pitch: { from: 12, time: 100 },
      attack: 0.5,
      decay: 260,
      sustain: 0,
      release: 30,
      gain: 0.5,
      reverb: 0.25,
    },
    ...candyKit,
  },
  channels: {
    brass: { instrument: "brass", melodic: true },
    square: { instrument: "square", melodic: true },
    arp: { instrument: "arp" },
    bass: { instrument: "bass" },
    drums: { instrument: "kick", kit: { k: "kick", s: "snare", t: "tom" } },
    hats: { instrument: "hat", kit: hats },
  },
  patterns: {
    // a drum fanfare and pumping bass to announce him
    intro: {
      chords: "Cm | G",
      bass: pump(["c2", "g1"]),
      drums: "k . . . s . s . k . . . s . s . | k . t . t . t . s . s . s s s s",
      hats: "h . h . h . h . h . h . h . h . | h . h . h . h . o . . . . . . .",
    },
    a: {
      chords: "Cm | Ab | Bb | G | Cm | Ab | Fm | G",
      brass:
        "8: g4 c5 - eb5 d5 c5 - g4 | ab4 c5 - eb5 - c5 ab4 c5 | bb4 d5 - f5 - d5 bb4 d5 | b4 - d5 - g5 - f5 d5 | g4 c5 - eb5 d5 c5 - g5 | ab5 - g5 - f5 - eb5 - | f5 - ab5 - c6 - ab5 f5 | g5 - - - b4 - d5 -",
      square: "4: . eb4 . eb4 | . c4 . c4 | . d4 . d4 | . d4 . d4 | . eb4 . eb4 | . c4 . c4 | . c4 . c4 | . b3 . d4",
      bass: pump(["c2", "ab1", "bb1", "g1", "c2", "ab1", "f1", "g1"]),
      drums:
        "k . . . s . . k k . k . s . . . | % | % | k . . . s . . k k . k . s . s s | k . . . s . . k k . k . s . . . | % | % | k . t . t . t . s . s . s s s s",
      hats: "h . h h h . h . h . h h h . h . | % | % | % | % | % | % | h . h h h . h . o . . . . . . .",
    },
    b: {
      chords: "Ab | Bb | Cm | Cm | Ab | Bb | G | G",
      brass:
        "8: eb5 - - - c5 - eb5 - | f5 - - - d5 - f5 - | g5 - - - - - eb5 f5 | g5 - c6 - bb5 - g5 - | ab5 - - - g5 - eb5 - | f5 - - - d5 - bb4 - | b4 - d5 - g5 - b5 - | b5 - - - g5 - d5 -",
      arp: "4: ab4:majo*4 | bb4:majo*4 | c5:mino*4 | c5:min7*4 | ab4:majo*4 | bb4:majo*4 | g4:majo*4 | g4:dom7*4",
      square:
        "8: c5 . c5 . c5 . c5 . | d5 . d5 . d5 . d5 . | eb5 . eb5 . eb5 . eb5 . | % | c5 . c5 . c5 . c5 . | d5 . d5 . d5 . d5 . | d5 . d5 . d5 . d5 . | b4 . b4 . b4 . b4 .",
      bass: pump(["ab1", "bb1", "c2", "c2", "ab1", "bb1", "g1", "g1"]),
      drums:
        "k . . . s . . . k . . . s . . . | % | % | k . . . s . . k k . . . s . k . | k . . . s . . . k . . . s . . . | % | % | k . t . t . t . s s s s s s s s",
      hats: "h ?h o ?h h ?h o ?h h ?h o ?h h ?h o ?h | % | % | % | % | % | % | h h h h h h h h o . . . . . . .",
    },
  },
  order: ["intro", "a", "b"],
});
