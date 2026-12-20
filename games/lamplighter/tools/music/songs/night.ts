import { song } from "../../../../shared/tools/music/format.ts";
import { insects, night } from "./kit.ts";

// the night: what plays while he walks. low-key, a little uneasy: koto and shamisen trading
// pentatonic phrases over a drone, a wood block keeping slow time, crickets all round
export default song({
  name: "night",
  brief:
    "the main loop: low-key and slightly eerie, soft koto and shamisen plucks in d minor pentatonic, a low drone, a slow wood block, crickets; leaves room for the wisp plucks on top",
  bpm: 72,
  swing: 0.15,
  key: "d minor",
  loopFrom: 0,
  gain: 1.0,
  fx: {
    delay: { time: 0.75, feedback: 0.35, tone: 0.35 },
    reverb: { size: 0.75, damping: 0.5, level: 1 },
  },
  instruments: { ...night },
  channels: {
    koto: { instrument: "koto", melodic: true },
    shamisen: { instrument: "shamisen" },
    drone: { instrument: "drone", poly: true },
    wood: { instrument: "wood", kit: { w: "wood" } },
    insects: { instrument: "cricket", kit: insects },
  },
  patterns: {
    a: {
      koto: "8: d4 . f4 . g4 . a4 - | - - . . c5 . a4 . | g4 . . . f4 . g4 - | - - - - . . . . | d4 . f4 . g4 . a4 - | - - . . d5 . c5 . | a4 . . . g4 . f4 - | - - - - . . . .",
      shamisen: "8: . . . . . . . . | . . . . . . . d3 | . . . . . . . . | a2 . d3 . . . . . | . . . . . . . . | . . . . . . . d3 | . . . . . . . . | c3 . a2 . d3 . . .",
      drone: "4: d2+a2 - - - | - - - - | - - - - | - - - - | c2+g2 - - - | - - - - | d2+a2 - - - | - - - -",
      wood: "4: w . . . | . . w . | w . . . | . . . . | w . . . | . . w . | w . . . | . . w w",
      insects: "16: c c c . . . . . . . . . . . . . | . . . . . . d d . . . . . . . . | c c c . . . . . . . . . . . . . | . . . . d . d . . . . . . . . . | c c c . . . . . . . . . c c . . | . . . . . . d d . . . . . . . . | c c c . . . . . . . . . . . . . | . . . . . . . . d d . . . . . .",
    },
    b: {
      koto: "8: a4 . c5 . d5 - - - | c5 . a4 . g4 - - - | f4 . g4 . a4 . c5 . | a4 - - - - - . . | g4 . a4 . f4 - - - | d4 . f4 . g4 - - - | a4 . g4 . f4 . d4 . | - - - - - - . .",
      shamisen: "8: d3 . . . . . . . | . . . . . . a2 . | . . . . . . . . | . . . . d3 . c3 . | . . . . . . . . | . . . . . . g2 . | . . . . . . . . | d3 . . . a2 . d3 .",
      drone: "4: f2+c3 - - - | - - - - | d2+a2 - - - | - - - - | g2+d3 - - - | - - - - | d2+a2 - - - | - - - -",
      wood: "4: w . . . | . . w . | w . . . | . . . . | w . . . | . . w . | w . w . | . . . .",
      insects: "16: c c c . . . . . . . . . . . . . | . . . . . . d d . . . . . . . . | c c c . . . . . . . . . . . . . | . . . . d . d . . . . . . . . . | c c c . . . . . . . . . c c . . | . . . . . . d d . . . . . . . . | c c c . . . . . . . . . . . . . | . . . . . . . . d d . . . . . .",
    },
  },
  order: ["a", "b"],
});
