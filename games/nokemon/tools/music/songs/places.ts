// the towns, the roads and everywhere else you walk.
import { song } from "../../../../shared/tools/music/format.ts";
import { pick } from "./kit.ts";

// hollowmere's tune (a c d c a, g f d) on the box, with holes in it, and once with a note that's wrong
export const hollowmere = song({
  name: "hollowmere",
  brief: "home, in the fog: the town's tune on a worn music box over a drone; safe, but something's listening",
  bpm: 66,
  key: "d minor",
  gain: 1.6,
  loopFrom: 0,
  fx: { delay: { time: 1.5 } },
  instruments: pick("box", "toll", "drone", "breath", "static", "crackle"),
  channels: {
    box: { instrument: "box", melodic: true },
    toll: { instrument: "toll" },
    drone: { instrument: "drone", poly: true },
    breath: { instrument: "breath" },
    radio: { instrument: "static", kit: { s: "static", c: "crackle" } },
  },
  patterns: {
    a: {
      chords: "Dm | C | Dm | Bb | Dm | C | Am | Dm",
      box: "8: a5 . c6 . d6 c6 a5 . | g5 . . . . . . . | . . a5 . f5 . . . | d5 . . . . . . . | a5 . c6 . d6 c6 a5 . | g5 . . e5 . . . . | c5 . . . e5 . . . | d5 . . . . . . .",
      toll: "4: d3 . . . | . . . . | . . . . | . . . . | d3 . . . | . . . . | . . . . | a2 . . .",
      drone: "4: d2+a2 - - - | - - - - | - - - - | - - - . | d2+a2 - - - | - - - - | c2+g2 - - - | d2+a2 - - .",
      radio:
        "8: . . . . . . . . | . . . . . . c . | . . . . . . . . | . . . . s . . c | . . . . . . . . | . . . . . . . . | . c . . . . . . | . . . . . . s .",
    },
    b: {
      chords: "Bb | F | Gm | Dm | Bb | n.c. | Gm | Dm",
      box: "8: d6 . . c6 . . bb5 . | a5 . . . . . c6 . | bb5 . . a5 . . g5 . | f5 . . . . . . . | d6 . . c6 . . bb5 . | eb6 . . . . . . . | d6 . bb5 . g5 . e5 . | d5 . . . . . . .",
      toll: "4: . . . . | f3 . . . | . . . . | . . . . | . . . . | eb3 . . . | . . . . | d3 . . .",
      drone:
        "4: bb1+f2 - - - | f2+c3 - - - | g1+d2 - - - | d2+a2 - - . | bb1+f2 - - - | eb2+bb2 - - - | g1+d2 - - - | d2+a2 - - .",
      radio:
        "8: . . . . . . . . | . . . . . . . c | . . . . . . . . | . . . . . s . . | . . . . . . . . | s . . s . c c . | . . . . . . . . | . . . . . . . .",
    },
    // the box stops, and something hums the tune back to front
    c: {
      chords: "Dm | Dm | F | Dm | Dm | C | n.c. | Dm",
      breath: "4: d4 - f4 g4 | a4 - - . | c5 - d5 c5 | a4 - - . | d4 - f4 g4 | g4 - e4 - | eb4 - - - | d4 - - .",
      box: "8: . . . . . . . . | . . . . . . a5 . | . . . . . . . . | . . . . . . d6 . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . .",
      toll: "4: d3 . . . | . . . . | . . . . | . . . . | d3 . . . | . . . . | . . . . | . . . .",
      drone: "4: d2+a2 - - - | - - - - | - - - - | - - - - | - - - - | - - - . | eb2+a2 - - - | d2+a2 - - .",
      radio:
        "8: . . . . . . . . | . . . . . . . . | . . . . . . c . | . . . . . . . . | . . . . . . . . | . . . c . . . . | . . s . . . . . | . . . . . . . .",
    },
  },
  order: ["a", "b", "a", "c"],
});
