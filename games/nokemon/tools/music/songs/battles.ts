// what plays in a battle.
import { song } from "../../../../shared/tools/music/format.ts";
import { pick } from "./kit.ts";

export const battle = song({
  name: "battle",
  brief: "a wild monster: a clock, a heartbeat and one low string that won't settle; tense rather than fast",
  bpm: 116,
  key: "d phrygian",
  gain: 1.65,
  loopFrom: 1,
  fx: { delay: { time: 0.75 } },
  instruments: pick("pluck", "box", "breath", "murmur", "heart", "tick", "static", "toll", "crackle"),
  channels: {
    pluck: { instrument: "pluck" },
    box: { instrument: "box", melodic: true },
    breath: { instrument: "breath" },
    murmur: { instrument: "murmur", poly: true },
    toll: { instrument: "toll" },
    kit: { instrument: "heart", kit: { h: "heart", t: "tick", s: "static", c: "crackle" } },
  },
  patterns: {
    start: {
      pluck: "8: d2 . . . . . . . | d2 . . . . . eb2 .",
      murmur: "4: d4+eb4 - - - | - - - .",
      toll: "4: d3 . . . | . . . .",
      kit: "8: s . . . t . t . | t . t . t t t t",
    },
    a: {
      chords: "Dm | Dm | Eb | Dm | Dm | Dm | Eb | Cm",
      pluck:
        "8: d2 . d2 . d2 . eb2 . | d2 . d2 . a2 . ab2 . | eb2 . eb2 . eb2 . f2 . | d2 . d2 . d2 . c2 . | d2 . d2 . d2 . eb2 . | d2 . d2 . a2 . ab2 . | eb2 . eb2 . g2 . f2 . | c2 . c2 . c2 . c2 .",
      box: "8: . . a5 . . c6 . . | d6 . . c6 . a5 . . | . . bb5 . . g5 . . | f5 . . . . . . . | . . a5 . . c6 . . | d6 . . f6 . d6 . . | eb6 . . bb5 . g5 . . | g5 . . eb5 . . c5 .",
      kit: "8: h . t . h h t . | h . t . . h t t | h . t . h h t . | h . t . . . t c | h . t . h h t . | h . t . . h t t | h . t . h h t . | h . t . s . t .",
    },
    b: {
      chords: "Gm | Dm | Cm | Dm | Gm | Bb | Eb | n.c.",
      pluck:
        "8: g2 . . g2 . . d2 . | d2 . . d2 . . a2 . | c2 . . c2 . . g2 . | d2 . . d2 . . eb2 . | g2 . . g2 . . d2 . | bb1 . . bb1 . . f2 . | eb2 . . eb2 . . bb2 . | a2 . ab2 . g2 . eb2 .",
      breath: "4: d5 - - bb4 | a4 - - . | g4 - eb4 - | d4 - - . | d5 - - bb4 | f5 - d5 - | eb5 - - - | a4 - ab4 -",
      murmur:
        "4: g3+bb3 - - - | f3+a3 - - - | eb3+g3 - - - | f3+a3 - - - | g3+bb3 - - - | f3+bb3 - - - | g3+bb3 - - - | a3+eb4 - - .",
      kit: "8: h . . t h . t . | h . . t . . t t | h . . t h . t . | h . . t . c t c | h . . t h . t . | h . . t . . t t | h . h . h . h . | h t h t h t s .",
    },
  },
  order: ["start", "a", "b"],
});

// hollowmere's tune backwards: d f g a, c d c a
export const sleeper = song({
  name: "sleeper",
  brief: "deepcaller, asleep: the town's tune back to front, sung by something the size of a bay, over a heartbeat",
  bpm: 76,
  key: "d phrygian",
  gain: 1.1,
  loopFrom: 0,
  fx: { delay: { time: 1 } },
  instruments: pick("whale", "drone", "murmur", "heart", "box", "static", "toll", "tick"),
  channels: {
    whale: { instrument: "whale", melodic: true },
    box: { instrument: "box" },
    drone: { instrument: "drone", poly: true },
    murmur: { instrument: "murmur", poly: true },
    toll: { instrument: "toll" },
    kit: { instrument: "heart", kit: { h: "heart", s: "static", t: "tick" } },
  },
  patterns: {
    a: {
      chords: "Dm | Dm | F | Dm | Dm | Eb | Gm | Dm",
      whale:
        "4: d3 - ~f3 ~g3 | a3 - - - | c4 ~d4 - ~c4 | a3 - - . | d3 - ~f3 ~g3 | bb3 - ~g3 - | bb3 ~a3 g3 ~f3 | d3 - - .",
      drone: "4: d2+a2 - - - | - - - - | - - - - | - - - . | d2+a2 - - - | eb2+bb2 - - - | g1+d2 - - - | d2+a2 - - .",
      toll: "4: d3 . . . | . . . . | . . . . | . . . . | d3 . . . | . . . . | . . . . | . . . .",
      kit: "8: h h . . . . . . | h h . . . . . . | h h . . . . . . | h h . . . . s . | h h . . . . . . | h h . . . . . . | h h . . . . . . | h h . . h h . .",
    },
    // awake enough to notice you
    b: {
      chords: "Dm | Eb | Dm | Cm | Dm | Eb | Gm | n.c.",
      whale:
        "4: d4 - - ~c4 | bb3 - ~g3 - | a3 - - ~f3 | g3 - ~eb3 - | d4 - - ~f4 | eb4 - ~bb3 - | d4 - ~bb3 ~g3 | a3 - ~ab3 -",
      box: "16: d6 . a5 . c6 . a5 . d6 . a5 . c6 . a5 . | eb6 . bb5 . d6 . bb5 . eb6 . bb5 . d6 . bb5 . | d6 . a5 . c6 . a5 . d6 . a5 . c6 . a5 . | c6 . g5 . bb5 . g5 . c6 . g5 . bb5 . g5 . | d6 . a5 . c6 . a5 . d6 . a5 . c6 . a5 . | eb6 . bb5 . d6 . bb5 . eb6 . bb5 . d6 . bb5 . | d6 . bb5 . a5 . g5 . d6 . bb5 . a5 . g5 . | eb6 . a5 . eb6 . a5 . eb6 . . . . . . .",
      murmur:
        "4: d4+f4 - - - | eb4+g4 - - - | d4+f4 - - - | c4+eb4 - - - | d4+f4 - - - | eb4+g4 - - - | d4+g4 - - - | eb4+a4 - - .",
      drone:
        "4: d2+a2 - - - | eb2+bb2 - - - | d2+a2 - - - | c2+g2 - - - | d2+a2 - - - | eb2+bb2 - - - | g1+d2 - - - | a1+eb2 - - .",
      kit: "8: h h t . h . t . | h h t . h . t . | h h t . h . t . | h h t . h . t s | h h t . h . t . | h h t . h . t . | h h t . h h t . | h . h . h . s .",
    },
  },
  order: ["a", "b"],
});
