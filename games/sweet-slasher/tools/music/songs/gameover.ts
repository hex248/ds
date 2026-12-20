import { song } from "../../../../shared/tools/music/format.ts";

// pip is popped: after a beat for the crash, the tune sags down semitone by
// semitone like a tape winding down, and lands on a soft c minor
export default song({
  name: "gameover",
  brief:
    "game over: a short, sad, deflating jingle that slides down chromatically and settles on a minor chord, then silence",
  bpm: 112,
  key: "c minor",
  gain: 0.85,
  fx: {
    delay: { time: 0.75, feedback: 0.3, tone: 0.35 },
    reverb: { size: 0.7, damping: 0.5, level: 1 },
  },
  instruments: {
    lead: {
      wave: "pulse",
      width: 0.25,
      unison: 2,
      detune: 0.15,
      spread: 0.4,
      attack: 4,
      decay: 900,
      sustain: 0.6,
      release: 500,
      vibrato: { depth: 0.35, rate: 5, delay: 150 },
      glide: 110,
      gain: 0.32,
      delay: 0.3,
      reverb: 0.4,
    },
    pad: {
      wave: "saw",
      unison: 3,
      detune: 0.2,
      spread: 1,
      attack: 120,
      decay: 1200,
      sustain: 0.6,
      release: 900,
      filter: { type: "low", cutoff: 1000 },
      gain: 0.11,
      reverb: 0.6,
    },
    bass: { wave: "triangle", attack: 3, decay: 600, sustain: 0.6, release: 500, gain: 0.45 },
  },
  channels: {
    lead: { instrument: "lead", melodic: true },
    pad: { instrument: "pad", poly: true },
    bass: { instrument: "bass" },
  },
  patterns: {
    end: {
      chords: "Ab | Cm",
      lead: "8: . c5 ~b4 ~bb4 ~a4 - ~ab4 - | g4 - - - - - - .",
      pad: "4: . ab3+c4+eb4 - g3+b3+d4 | c4+eb4+g4 - - -",
      bass: "4: . ab2 - g2 | c2 - - -",
    },
  },
  order: ["end"],
});
