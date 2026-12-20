import { song } from "../../../../shared/tools/music/format.ts";
import { candyKit } from "./kit.ts";

// the end: a bright fanfare up to a held c major chord, three seconds in.
// half a second later the game curdles it (musicCurdle), so the chord has to
// still be ringing then
export default song({
  name: "win",
  brief:
    "the sweet tooth falls: a short, bright victory fanfare climbing to a big held major chord, which then sours out of tune before the dread",
  bpm: 160,
  key: "c major",
  gain: 0.85,
  fx: {
    delay: { time: 0.5, feedback: 0.3, tone: 0.5 },
    reverb: { size: 0.8, damping: 0.4, level: 1 },
  },
  instruments: {
    lead: {
      wave: "pulse",
      width: 0.25,
      unison: 2,
      detune: 0.1,
      spread: 0.5,
      attack: 2,
      decay: 300,
      sustain: 0.8,
      release: 300,
      vibrato: { depth: 0.3, rate: 6, delay: 250 },
      gain: 0.3,
      delay: 0.25,
      reverb: 0.35,
    },
    brass: {
      wave: "saw",
      unison: 3,
      detune: 0.16,
      spread: 0.8,
      attack: 12,
      decay: 500,
      sustain: 0.85,
      release: 400,
      filter: { type: "low", cutoff: 1800, resonance: 0.9, env: 1, decay: 300 },
      gain: 0.13,
      reverb: 0.45,
    },
    bass: { wave: "triangle", sub: 0.3, attack: 2, decay: 300, sustain: 0.8, release: 300, gain: 0.45 },
    ...candyKit,
  },
  channels: {
    lead: { instrument: "lead", melodic: true },
    brass: { instrument: "brass", poly: true },
    bass: { instrument: "bass" },
    drums: { instrument: "kick", kit: { k: "kick", s: "snare" } },
    hats: { instrument: "open", kit: { o: "open" } },
  },
  patterns: {
    fanfare: {
      chords: "C | G | C | C | C",
      lead: "8: g4 c5 c5 c5 e5 - c5 e5 | f5 - a5 - g5 e5 g5 b5 | c6 - - - - - - - | - - - - - - - - | - - - - - - - -",
      brass:
        "8: c4+e4+g4 . . . c4+e4+g4 . . . | b3+d4+g4 . . . b3+d4+g4 - b3+f4+g4 - | c4+e4+g4+c5 - - - - - - - | - - - - - - - - | - - - - - - - -",
      bass: "8: c2 . c3 . c2 . c3 . | g1 . g2 . g1 . b1 d2 | c2 - - - - - - - | - - - - - - - - | - - - - - - - -",
      drums:
        "k . . . s . . . k . k . s . . . | k . . . s . . . s s s s s s s s | k . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .",
      hats: "8: . . . . . . . . | . . . . . . . . | o . . . . . . . | . . . . . . . . | . . . . . . . .",
    },
  },
  order: ["fanfare"],
});
