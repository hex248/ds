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

export const trainer = song({
  name: "trainer",
  brief:
    "a trainer: the wild battle's clock wound tighter, with a drum and a squeezebox that enjoys itself a bit too much",
  bpm: 126,
  key: "e phrygian",
  gain: 1.65,
  loopFrom: 1,
  fx: { delay: { time: 0.75 } },
  instruments: pick("pluck", "reed", "box", "drum", "tick", "knock", "static", "toll"),
  channels: {
    pluck: { instrument: "pluck" },
    reed: { instrument: "reed", melodic: true },
    box: { instrument: "box" },
    toll: { instrument: "toll" },
    kit: { instrument: "drum", kit: { d: "drum", t: "tick", k: "knock", s: "static" } },
  },
  patterns: {
    start: {
      pluck: "8: e2 . e2 . e2 e2 f2 . | e2 . e2 . g2 . f2 .",
      toll: "4: e3 . . . | . . . .",
      kit: "8: d . t . d . t . | d . t . d d d d",
    },
    a: {
      chords: "Em | Em | F | Em | Em | G | F | Em",
      pluck:
        "8: e2 . e3 . b2 . e3 . | e2 . e3 . b2 . d3 . | f2 . f3 . c3 . f3 . | e2 . e3 . b2 . b2 d3 | e2 . e3 . b2 . e3 . | g2 . g3 . d3 . g3 . | f2 . f3 . c3 . a2 . | e2 . e3 . b2 . e2 .",
      reed: "8: e4*2 g4 a4 b4*2 a4 g4 | b4*3 d5 b4*2 g4*2 | a4*2 c5*2 a4 g4 f4*2 | e4*4 . . b4 d5 | e5*2 d5 b4 g4*2 b4*2 | d5*3 b4 g4*2 d4*2 | f4*2 a4*2 c5 a4 g4 f4 | e4*5 . . .",
      kit: "8: d . t k d . t . | d . t k d d t . | d . t k d . t . | d . t k . . t t | d . t k d . t . | d . t k d d t . | d . t k d . t . | d . t k d k d k",
    },
    b: {
      chords: "Am | Em | F | C | Dm | Am | F | n.c.",
      pluck:
        "8: a2 . . a2 . . e3 . | e2 . . e2 . . b2 . | f2 . . f2 . . c3 . | c3 . . c3 . . g2 . | d3 . . d3 . . a2 . | a2 . . a2 . . e3 . | f2 . . f2 . . c3 . | b2 . bb2 . a2 . f2 .",
      box: "8: a5 . c6 . e6 . c6 . | b5 . . g5 . . e5 . | a5 . c6 . f6 . c6 . | g5 . . e5 . . c5 . | d6 . f6 . a5 . d6 . | e6 . . c6 . . a5 . | c6 . a5 . f5 . a5 . | b5 . f5 . b5 . f5 .",
      reed: "4: a3 - - - | g3 - - - | a3 - - - | g3 - - - | a3 - - - | c4 - - - | a3 - - - | b3 - - .",
      kit: "8: d . . d . . t . | d . . d . . t t | d . . d . . t . | d . . d . k t k | d . . d . . t . | d . . d . . t t | d . d . d . d . | d t d t d d s .",
    },
  },
  order: ["start", "a", "a", "b"],
});

export const leader = song({
  name: "leader",
  brief: "a gym leader: a procession that's started to hurry; harmonium stabs, a pounding heart, the bell counting",
  bpm: 132,
  key: "c harmonic minor",
  gain: 1.3,
  loopFrom: 1,
  fx: { delay: { time: 0.5 } },
  instruments: pick("pluck", "reed", "breath", "heart", "drum", "tick", "toll", "murmur"),
  channels: {
    pluck: { instrument: "pluck" },
    reed: { instrument: "reed", poly: true },
    breath: { instrument: "breath", melodic: true },
    toll: { instrument: "toll" },
    kit: { instrument: "drum", kit: { d: "drum", h: "heart", t: "tick" } },
  },
  patterns: {
    start: {
      reed: "4: c4+eb4+g4 - - - | b3+d4+g4 - - -",
      toll: "4: c3 . . . | g2 . . .",
      kit: "8: h . . . h . . . | h . h . d d d d",
    },
    a: {
      chords: "Cm | Cm | Ab | G | Cm | Fm | G | Cm",
      pluck:
        "8: c2 c3 . c2 c3 . c2 eb3 | c2 c3 . c2 g2 . b2 . | ab1 ab2 . ab1 ab2 . eb2 . | g1 g2 . g1 g2 . b2 d3 | c2 c3 . c2 c3 . c2 eb3 | f2 f3 . f2 f3 . c3 . | g2 g3 . g2 f3 . d3 b2 | c2 c3 . c2 g2 . c2 .",
      reed: "8: c4+eb4+g4*2 . . . . c4+eb4+g4*2 | . . . . b3+d4+g4*2 . . | c4+eb4+ab4*2 . . . . c4+eb4+ab4*2 | b3+d4+g4*4 . . . . | c4+eb4+g4*2 . . . . c4+eb4+g4*2 | c4+f4+ab4*2 . . . . c4+f4+ab4*2 | b3+d4+g4*2 . . b3+d4+f4*2 . . | c4+eb4+g4*4 . . . .",
      breath:
        "8: . . . . . . g4 c5 | eb5*3 d5 c5*2 b4*2 | c5*4 ab4*2 eb5*2 | d5*6 . . | . . . . . . g4 c5 | ab5*3 g5 f5*2 eb5*2 | d5*3 eb5 d5*2 b4*2 | c5*6 . .",
      toll: "4: c3 . . . | . . . . | . . . . | g2 . . . | c3 . . . | . . . . | . . . . | . . . .",
      kit: "8: d . t d . t d . | d . t d . t t t | d . t d . t d . | d . t d d . d . | d . t d . t d . | d . t d . t t t | d . t d . t d . | d . t d d d d d",
    },
    b: {
      chords: "Ab | Bb | Eb | Cm | Fm | G | Cm | G",
      pluck:
        "8: ab1 . ab2 . ab1 . ab2 . | bb1 . bb2 . bb1 . bb2 . | eb2 . eb3 . eb2 . g2 . | c2 . c3 . c2 . c3 . | f2 . f3 . f2 . c3 . | g2 . g3 . g2 . d3 . | c2 . c3 . g2 . eb2 . | g2 g2 g2 g2 g2 g2 b2 d3",
      reed: "4: c4+eb4+ab3 - - - | d4+f4+bb3 - - - | bb3+eb4+g4 - - - | c4+eb4+g4 - - - | c4+f4+ab3 - - - | b3+d4+g3 - - - | c4+eb4+g4 - - - | b3+d4+g4 - - .",
      breath:
        "8: eb5*4 c5*2 eb5*2 | f5*4 d5*2 bb4*2 | g5*6 eb5*2 | c5*4 . . eb5*2 | f5*3 eb5 c5*2 ab4*2 | b4*4 d5*2 g5*2 | eb5*4 c5*4 | d5*6 . .",
      kit: "8: h h . . h h . . | h h . . h h . . | h h . . h h . . | h h . . h h t t | h h . . h h . . | h h . . h h . . | d . d . d . d . | d d d d d d d d",
    },
  },
  order: ["start", "a", "a", "b"],
});

// its eyes are open: the same call, twice as fast, and the box can't keep up
export const awake = song({
  name: "awake",
  brief: "deepcaller, awake: its backwards tune with a pulse under it, the music box running down and starting again",
  bpm: 108,
  key: "d phrygian",
  gain: 1.2,
  loopFrom: 0,
  fx: { delay: { time: 0.5 } },
  instruments: pick("whale", "drone", "murmur", "heart", "drum", "box", "static", "toll", "tick"),
  channels: {
    whale: { instrument: "whale", melodic: true },
    box: { instrument: "box" },
    drone: { instrument: "drone", poly: true },
    murmur: { instrument: "murmur", poly: true },
    toll: { instrument: "toll" },
    kit: { instrument: "heart", kit: { h: "heart", d: "drum", s: "static", t: "tick" } },
  },
  patterns: {
    a: {
      chords: "Dm | Dm | Eb | Dm | Cm | Dm | Eb | n.c.",
      whale:
        "4: d3 - ~f3 ~g3 | a3 - - - | bb3 - ~a3 ~g3 | a3 - - . | c4 - ~bb3 ~g3 | a3 - ~d4 - | eb4 - ~bb3 ~g3 | a3 - ~ab3 -",
      box: "16: d6 a5 . d6 a5 . d6 a5 . d6 a5 . f5 . a5 . | d6 a5 . d6 a5 . d6 a5 . d6 a5 . f5 . a5 . | eb6 bb5 . eb6 bb5 . eb6 bb5 . eb6 bb5 . g5 . bb5 . | d6 a5 . d6 a5 . d6 a5 . . . . . . . . | c6 g5 . c6 g5 . c6 g5 . c6 g5 . eb5 . g5 . | d6 a5 . d6 a5 . d6 a5 . d6 a5 . f5 . a5 . | eb6 bb5 . eb6 bb5 . eb6 bb5 . eb6 bb5 . g5 . bb5 . | eb6 a5 . eb6 a5 . . eb6 . . a5 . . . . .",
      drone:
        "4: d2+a2 - - - | - - - - | eb2+bb2 - - - | d2+a2 - - - | c2+g2 - - - | d2+a2 - - - | eb2+bb2 - - - | a1+eb2 - - .",
      toll: "4: d3 . . . | . . . . | . . . . | . . . . | . . . . | d3 . . . | . . . . | . . . .",
      kit: "8: h h . d h h . d | h h . d h h t t | h h . d h h . d | h h . d . s . . | h h . d h h . d | h h . d h h t t | h h . d h h . d | d d d d . . s .",
    },
    b: {
      chords: "Dm | Eb | Dm | Cm | Bb | Gm | Eb | Dm",
      whale:
        "4: d4 - ~c4 ~a3 | bb3 - - - | a3 - ~f3 ~d3 | eb3 - - . | d3 - ~f3 ~bb3 | d4 - ~bb3 ~g3 | bb3 - ~g3 ~eb3 | d3 - - .",
      murmur:
        "4: d4+f4 - - - | eb4+g4 - - - | d4+a4 - - - | c4+eb4 - - - | d4+f4 - - - | d4+g4 - - - | eb4+bb4 - - - | d4+eb4 - - .",
      drone:
        "4: d2+a2 - - - | eb2+bb2 - - - | d2+a2 - - - | c2+g2 - - - | bb1+f2 - - - | g1+d2 - - - | eb2+bb2 - - - | d2+a2 - - .",
      kit: "8: h h t d h t h d | h h t d h t h d | h h t d h t h d | h h t d s . t t | h h t d h t h d | h h t d h t h d | h h t d h t h d | d . d . d d d d",
    },
  },
  order: ["a", "b"],
});
