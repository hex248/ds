import { song } from "../../../../shared/tools/music/format.ts";
import { night } from "./kit.ts";

// dawn: the same instruments at rest, in d major at last. the flute climbs into the morning
export default song({
  name: "dawn",
  brief: "the win: warm and relieved, d major pentatonic, the flute rising over a bright drone, koto ripples, a temple bowl",
  bpm: 76,
  key: "d major",
  loopFrom: 0,
  gain: 1.0,
  fx: {
    delay: { time: 0.75, feedback: 0.4, tone: 0.4 },
    reverb: { size: 0.85, damping: 0.4, level: 1 },
  },
  instruments: { ...night },
  channels: {
    flute: { instrument: "flute", melodic: true },
    koto: { instrument: "koto" },
    drone: { instrument: "drone", poly: true },
    bowl: { instrument: "bowl" },
  },
  patterns: {
    a: {
      flute: "8: . . . . . . . . | a4 - - - b4 - d5 - | e5 - - - - - d5 - | f#5 - - - - - - - | e5 - d5 - b4 - a4 - | b4 - - - d5 - - - | a4 - - - - - - - | - - - - - - . .",
      koto: "8: d4 f#4 a4 d5 a4 f#4 d4 . | . . . . . . . . | e4 a4 b4 e5 b4 a4 e4 . | . . . . . . . . | d4 f#4 a4 d5 a4 f#4 d4 . | . . . . . . . . | b3 d4 f#4 b4 a4 f#4 d4 . | . . . . . . . .",
      drone: "4: d2+a2 - - - | - - - - | e2+b2 - - - | d2+a2 - - - | g2+d3 - - - | b1+f#2 - - - | d2+a2 - - - | - - - -",
      bowl: "4: d3 . . . | . . . . | . . . . | . . . . | g2 . . . | . . . . | . . . . | . . . .",
    },
  },
  order: ["a"],
});
