import { song } from "../../../../shared/tools/music/format.ts";
import { fight, insects, night } from "./kit.ts";

// the boss: the night's own instruments turned on him. faster, taiko pounding, the koto locked in an
// ostinato, and a sour metal layer a semitone off the drone (the phrygian e flat)
export default song({
  name: "boss",
  brief:
    "the boss fight: the night track's palette intensified, d phrygian, driving taiko, a koto ostinato in 16ths, shamisen stabs, a dissonant metallic layer rubbing against the drone",
  bpm: 132,
  key: "d phrygian",
  loopFrom: 0,
  gain: 0.95,
  fx: {
    delay: { time: 0.75, feedback: 0.3, tone: 0.3 },
    reverb: { size: 0.7, damping: 0.5, level: 1 },
    duck: { depth: 0.3, release: 180 },
  },
  instruments: { ...night, ...fight },
  channels: {
    koto: { instrument: "koto" },
    flute: { instrument: "flute", melodic: true },
    shamisen: { instrument: "shamisen" },
    drone: { instrument: "drone", poly: true },
    sour: { instrument: "sour", poly: true },
    taiko: { instrument: "taiko", kit: { k: "taiko", t: "small", r: "rim" } },
    insects: { instrument: "cricket", kit: insects },
  },
  patterns: {
    a: {
      koto: "16: d4 . d4 a3 d4 . eb4 . d4 . d4 a3 c4 . a3 . | % | % | d4 . d4 a3 d4 . eb4 . f4 . eb4 . d4 . c4 . | % | % | % | f4 . eb4 . d4 . c4 . a3 . c4 . d4 . eb4 .",
      shamisen: "8: d3 . . d3 . . eb3 . | . . . . . . . . | d3 . . d3 . . c3 . | . . . . a2 . . . | d3 . . d3 . . eb3 . | . . . . . . . . | d3 . . d3 . . f3 . | eb3 . d3 . c3 . a2 .",
      drone: "4: d2+a2 - - - | - - - - | - - - - | - - - - | - - - - | - - - - | - - - - | - - - -",
      taiko: "16: k . . . r . k . k . . . r . . . | k . . . r . k . k . . t r . t . | k . . . r . k . k . . . r . . . | k . . . r . k . k . t . t . t t | % | k . . . r . k . k . . t r . t . | k . . . r . k . k . . . r . . . | k . k . t . k . k . t t t t t t",
    },
    b: {
      koto: "16: d4 . d4 a3 d4 . eb4 . d4 . d4 a3 c4 . a3 . | % | g3 . g3 d3 g3 . a3 . g3 . g3 d3 f3 . d3 . | % | d4 . d4 a3 d4 . eb4 . d4 . d4 a3 c4 . a3 . | % | bb3 . bb3 f3 bb3 . c4 . bb3 . a3 . g3 . a3 . | % ",
      flute: "8: d5 - - - - - eb5 - | d5 - c5 - a4 - - - | g4 - - - - - a4 - | bb4 - a4 - g4 - - - | d5 - - - - - eb5 - | f5 - eb5 - d5 - - - | c5 - - - bb4 - a4 - | - - - - - - . .",
      shamisen: "8: d3 . . d3 . . eb3 . | . . . . . . . . | g2 . . g2 . . a2 . | . . . . . . . . | d3 . . d3 . . eb3 . | . . . . . . . . | bb2 . . bb2 . . c3 . | a2 . . . . . . .",
      drone: "4: d2+a2 - - - | - - - - | g2+d3 - - - | - - - - | d2+a2 - - - | - - - - | bb1+f2 - - - | a1+e2 - - -",
      sour: "4: eb4+a4 - - - | - - - - | ab3+d4 - - - | - - - - | eb4+a4 - - - | - - - - | e4+bb4 - - - | eb4+a4 - - -",
      taiko: "16: k . . . r . k . k . . . r . . . | k . . . r . k . k . . t r . t . | k . . . r . k . k . . . r . . . | k . . . r . k . k . t . t . t t | k . . . r . k . k . . . r . . . | k . . . r . k . k . . t r . t . | k . . . r . k . k . . . r . . . | k . k . t . k . k . t t t t t t",
      insects: "16: c c c . . . . . c c c . . . . . | % | % | % | % | % | % | %",
    },
  },
  order: ["a", "b"],
});
