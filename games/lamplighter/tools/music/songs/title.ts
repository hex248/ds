import { song } from "../../../../shared/tools/music/format.ts";
import { insects, night } from "./kit.ts";

// the title: the grove before the night begins. a lone flute over a drone, koto answering, crickets
export default song({
  name: "title",
  brief: "the title screen: still and moonlit, a slow breathy flute line in d minor pentatonic over a drone, sparse koto, crickets",
  bpm: 60,
  key: "d minor",
  loopFrom: 0,
  gain: 1.0,
  fx: {
    delay: { time: 1.5, feedback: 0.45, tone: 0.3 },
    reverb: { size: 0.85, damping: 0.5, level: 1 },
  },
  instruments: { ...night },
  channels: {
    flute: { instrument: "flute", melodic: true },
    koto: { instrument: "koto" },
    drone: { instrument: "drone", poly: true },
    bowl: { instrument: "bowl" },
    insects: { instrument: "cricket", kit: insects },
  },
  patterns: {
    a: {
      flute: "8: a4 - - - ~c5 - - - | d5 - - - - - . . | c5 - a4 - g4 - - - | a4 - - - - - - . | f4 - - - g4 - a4 - | c5 - - - ~a4 - - - | g4 - f4 - d4 - - - | - - - - - - . .",
      koto: "8: . . . . . . d4 . | . . a3 . . . . . | . . . . . . c4 . | . . . . d4 . . . | . . . . . . f4 . | . . . . . . . a3 | . . . . . . . . | d4 . a3 . d3 . . .",
      drone: "4: d2+a2 - - - | - - - - | c2+g2 - - - | d2+a2 - - - | f2+c3 - - - | - - - - | d2+a2 - - - | - - - -",
      bowl: "4: d3 . . . | . . . . | . . . . | . . . . | a2 . . . | . . . . | . . . . | . . . .",
      insects: "16: c c c . . . . . . . . . . . . . | . . . . . . d d . . . . . . . . | c c c . . . . . . . . . c c . . | . . . . . . . . d . d . . . . . | c c c . . . . . . . . . . . . . | . . . . . . d d . . . . . . . . | c c . . c c . . . . . . . . . . | . . . . . . . . d d . . . . . .",
    },
  },
  order: ["a"],
});
