import { song } from "../../../../shared/tools/music/format.ts";
import { night } from "./kit.ts";

// the last lamp goes out: a koto phrase falling down the scale, and a bowl left ringing in the dark
export default song({
  name: "gameover",
  brief: "game over: short and quiet, a koto phrase falling down d minor pentatonic onto the low d, a bowl ringing out, then silence",
  bpm: 66,
  key: "d minor",
  gain: 1.0,
  fx: {
    delay: { time: 0.75, feedback: 0.4, tone: 0.3 },
    reverb: { size: 0.85, damping: 0.5, level: 1 },
  },
  instruments: { ...night },
  channels: {
    koto: { instrument: "koto", melodic: true },
    drone: { instrument: "drone", poly: true },
    bowl: { instrument: "bowl" },
  },
  patterns: {
    end: {
      koto: "8: d5 . c5 . a4 . g4 . | f4 . . . d4 - - - | - - - - . . . .",
      drone: "4: d2+a2 - - - | - - - - | - - . .",
      bowl: "4: . . . . | . . d3 . | . . . .",
    },
  },
  order: ["end"],
});
