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

// the road by day: walking pace, something always a few steps behind
export const road = song({
  name: "road",
  brief: "the routes by day: a plucked walking figure in dorian, a breathy tune over it, open and a little lonely",
  bpm: 84,
  key: "g dorian",
  gain: 1.7,
  loopFrom: 0,
  fx: { delay: { time: 0.75 } },
  instruments: pick("pluck", "breath", "box", "drone", "knock", "tick", "wind"),
  channels: {
    pluck: { instrument: "pluck" },
    breath: { instrument: "breath", melodic: true },
    box: { instrument: "box" },
    drone: { instrument: "drone", poly: true },
    kit: { instrument: "knock", kit: { k: "knock", t: "tick" } },
    wind: { instrument: "wind", kit: { w: "wind" } },
  },
  patterns: {
    a: {
      chords: "Gm | C | Gm | F | Gm | C | Bb | Dm",
      pluck:
        "8: g2 . d3 . g3 . d3 . | c3 . g3 . c3 . e3 . | g2 . d3 . g3 . bb3 . | f2 . c3 . f3 . c3 . | g2 . d3 . g3 . d3 . | c3 . g3 . e3 . g3 . | bb2 . f3 . d3 . f3 . | d3 . a3 . d3 . . .",
      breath: "4: d4 - f4 g4 | e4 - - . | d4 - c4 bb3 | c4 - - . | d4 - f4 g4 | a4 - g4 e4 | f4 - d4 - | a3 - - .",
      kit: "8: k . . t . . k . | . . . t . . . . | k . . t . . k . | . . . t . . t . | k . . t . . k . | . . . t . . . . | k . . t . . k . | . . . t . t . .",
      wind: "4: w . . . | . . . . | . . . . | . . . . | . . w . | . . . . | . . . . | . . . .",
    },
    b: {
      chords: "Bb | F | Gm | Dm | Bb | C | Gm | Gm",
      pluck:
        "8: bb2 . f3 . bb3 . f3 . | f2 . c3 . a3 . c3 . | g2 . d3 . g3 . bb3 . | d3 . a3 . d3 . a3 . | bb2 . f3 . bb3 . f3 . | c3 . g3 . e3 . g3 . | g2 . d3 . g3 . d3 . | g2 . . . d3 . . .",
      box: "8: d6 . . c6 . . bb5 . | a5 . . . . . c6 . | bb5 . . a5 . . g5 . | a5 . . . . . . . | d6 . . f6 . . d6 . | e6 . . . . . c6 . | d6 . bb5 . g5 . . . | . . . . . . . .",
      drone:
        "4: bb1+f2 - - - | f2+c3 - - - | g1+d2 - - - | d2+a2 - - - | bb1+f2 - - - | c2+g2 - - - | g1+d2 - - - | - - - .",
      kit: "8: k . . t . . k . | . . . t . . . . | k . . t . . k . | . . . t . . t . | k . . t . . k . | . . . t . . . . | k . . t . . k . | . . . . . . k k",
    },
  },
  order: ["a", "b", "a", "b"],
});

// the same road after dark, with most of it taken away
export const night = song({
  name: "night",
  brief: "the routes at night: the road's tune in pieces on the music box, far apart, over wind and a drone",
  bpm: 60,
  key: "g dorian",
  gain: 1.7,
  loopFrom: 0,
  fx: { delay: { time: 1.5 } },
  instruments: pick("box", "drone", "toll", "murmur", "tick", "wind", "crackle"),
  channels: {
    box: { instrument: "box", melodic: true },
    drone: { instrument: "drone", poly: true },
    murmur: { instrument: "murmur", poly: true },
    toll: { instrument: "toll" },
    kit: { instrument: "tick", kit: { t: "tick", c: "crackle" } },
    wind: { instrument: "wind", kit: { w: "wind" } },
  },
  patterns: {
    a: {
      chords: "Gm | Gm | C | Gm | Bb | F | Gm | Gm",
      box: "8: . . d6 . . f6 g6 . | . . . . . . . . | e6 . . . . . . . | . . . . d6 . c6 . | bb5 . . . . . . . | . . c6 . . . a5 . | g5 . . . . . . . | . . . . . . . .",
      drone:
        "4: g1+d2 - - - | - - - - | c2+g2 - - - | g1+d2 - - . | bb1+f2 - - - | f2+c3 - - - | g1+d2 - - - | - - - .",
      toll: "4: g3 . . . | . . . . | . . . . | . . . . | . . . . | . . . . | g3 . . . | . . . .",
      kit: "8: t . . . . . . . | . . . . t . . . | t . . . . . . . | . . . . t . c . | t . . . . . . . | . . . . t . . . | t . . . . . . . | . c . . t . . .",
      wind: "4: . . . . | w . . . | . . . . | . . . . | . . . . | . w . . | . . . . | . . . .",
    },
    b: {
      chords: "Gm | n.c. | Gm | n.c. | Bb | C | Gm | Gm",
      murmur:
        "4: g3+bb3 - - - | ab3+c4 - - - | g3+bb3 - - - | gb3+a3 - - . | bb3+d4 - - - | c4+e4 - - - | g3+bb3 - - - | - - - .",
      box: "8: . . . . . . . . | . . . . . . eb6 . | d6 . . . . . . . | . . . . . . . . | . . . . f6 . . . | e6 . . . . . c6 . | d6 . . . . . . . | . . . . . . . .",
      drone: "4: g1+d2 - - - | - - - - | - - - - | - - - - | - - - - | c2+g2 - - - | g1+d2 - - - | - - - .",
      kit: "8: t . . . . . . . | . . . . t . . . | t . . . . . . . | . . . . t . . . | t . . . . . . . | . . . . t . . . | t . . . . . . . | . . . . . . . .",
      wind: "4: . . . . | . . . . | w . . . | . . . . | . . . . | . . . . | . w . . | . . . .",
    },
  },
  order: ["a", "b"],
});

// a town round a radio mast: the mains hum, and a key tapping out something it won't translate
export const wirefield = song({
  name: "wirefield",
  brief:
    "wirefield: a mains hum, a telegraph rhythm and a nagging plucked riff, with the box a tritone away from comfort",
  bpm: 96,
  key: "e dorian",
  gain: 1.6,
  loopFrom: 0,
  fx: { delay: { time: 0.5 } },
  instruments: pick("hum", "pluck", "box", "tick", "static", "crackle", "knock", "breath"),
  channels: {
    hum: { instrument: "hum", poly: true },
    pluck: { instrument: "pluck" },
    box: { instrument: "box", melodic: true },
    breath: { instrument: "breath" },
    key: { instrument: "tick", kit: { t: "tick" } },
    kit: { instrument: "knock", kit: { k: "knock", s: "static", c: "crackle" } },
  },
  patterns: {
    a: {
      chords: "Em | Em | A | Em | Em | Em | G | D",
      hum: "4: e2+b2 - - - | - - - - | a2+e3 - - - | e2+b2 - - . | e2+b2 - - - | - - - - | g2+d3 - - - | d2+a2 - - .",
      pluck:
        "8: e2 . e3 . b2 . e3 d3 | e2 . e3 . b2 . g3 . | a2 . e3 . c#3 . e3 . | e2 . e3 . b2 . d3 . | e2 . e3 . b2 . e3 d3 | e2 . e3 . b2 . g3 . | g2 . d3 . b2 . d3 . | d3 . a2 . f#2 . d2 .",
      box: "8: . . e5 . g5 . b5 . | a5 . . . . . g5 . | . . c#6 . . . a5 . | b5 . . . . . . . | . . e5 . g5 . b5 . | d6 . . . b5 . a5 . | b5 . . g5 . . d5 . | f#5 . . . . . . .",
      key: "16: t . t . t t t . . . t . . . . . | . . . . . . . . t t t . t . . . | t . t . t t t . . . t . . . . . | . . . . . . . . . . . . . . . . | t . t . t t t . . . t . . . . . | . . . . . . . . t t t . t . . . | t t t . t . t . . . . . . . . . | . . . . . . . . . . . . t . t .",
      kit: "8: . . k . . . k . | . . k . . . k . | . . k . . . k . | . . k . s . . c | . . k . . . k . | . . k . . . k . | . . k . . . k . | . . k . c c k .",
    },
    b: {
      chords: "C#dim | Em | A | B5 | G | A | Em | Em",
      hum: "4: e2+bb2 - - - | e2+b2 - - - | a2+e3 - - - | b1+f#2 - - . | g2+d3 - - - | a2+e3 - - - | e2+b2 - - - | - - - .",
      pluck:
        "8: e2 . bb2 . e3 . c#3 . | e2 . b2 . e3 . b2 . | a2 . e3 . a3 . e3 . | b2 . f#3 . b2 . a2 . | g2 . d3 . g3 . d3 . | a2 . e3 . c#3 . e3 . | e2 . b2 . e3 . g3 . | e2 . . . . . . .",
      breath: "4: e5 - c#5 - | b4 - - . | c#5 - a4 - | f#4 - - . | g4 - b4 - | c#5 - e5 - | b4 - - - | - - - .",
      key: "16: . . . . . . . . . . . . . . . . | t . t . t t t . . . t . . . . . | . . . . . . . . . . . . . . . . | t t t . t . t . . . . . . . . . | . . . . . . . . . . . . . . . . | t . t . t t t . . . t . . . . . | . . . . . . . . . . . . . . . . | t . t . t . . . t t t . . . . .",
      kit: "8: s . k . . . k . | . . k . . . k . | . . k . . . k . | . . k . . c k . | . . k . . . k . | . . k . . . k . | . . k . . . . . | s . . . . . s .",
    },
  },
  order: ["a", "a", "b"],
});

// a hymn on a harmonium nobody's pumping, over a bell
export const gravenhurst = song({
  name: "gravenhurst",
  brief: "gravenhurst: a slow hymn on a leaking harmonium over a falling bass, the chapel bell a little out of time",
  bpm: 60,
  key: "c minor",
  gain: 1.5,
  loopFrom: 0,
  fx: { delay: { time: 2 } },
  instruments: pick("reed", "toll", "breath", "drone", "box", "wind"),
  channels: {
    reed: { instrument: "reed", poly: true },
    breath: { instrument: "breath", melodic: true },
    drone: { instrument: "drone" },
    toll: { instrument: "toll" },
    box: { instrument: "box" },
    wind: { instrument: "wind", kit: { w: "wind" } },
  },
  patterns: {
    a: {
      chords: "Cm | Bb | Ab | G | Cm | Fm | Gm | Cm",
      reed: "4: eb4+g4+c4 - - eb4+ab4+c4 | d4+f4+bb3 - - - | c4+eb4+ab3 - d4+f4+ab3 c4+eb4+ab3 | b3+d4+g3 - - . | eb4+g4+c4 - - f4+ab4+c4 | c4+f4+ab3 - - - | bb3+d4+g3 - - - | c4+eb4+g3 - - .",
      drone: "4: c2 - - - | bb1 - - - | ab1 - - - | g1 - - . | c2 - - - | f1 - - - | g1 - - - | c2 - - .",
      toll: "4: c3 . . . | . . . . | . . . . | g2 . . . | . . . . | . . . . | . . . . | c3 . . .",
      wind: "4: . . . . | . . . . | . . . . | . w . . | . . . . | . . . . | . . . . | . . . .",
    },
    b: {
      chords: "Ab | Eb | Fm | Cm | Ab | Bb | G | Cm",
      reed: "4: c4+eb4+ab3 - - - | bb3+eb4+g3 - - - | c4+f4+ab3 - - - | c4+eb4+g3 - - . | c4+eb4+ab3 - - - | d4+f4+bb3 - - - | b3+d4+g3 - - - | c4+eb4+g3 - - .",
      breath:
        "4: c5 - eb5 d5 | bb4 - g4 - | ab4 - c5 bb4 | g4 - - . | c5 - eb5 f5 | d5 - bb4 - | b4 - d5 b4 | c5 - - .",
      drone: "4: ab1 - - - | eb2 - - - | f1 - - - | c2 - - . | ab1 - - - | bb1 - - - | g1 - - - | c2 - - .",
      toll: "4: . . . . | . . . . | . . . . | c3 . . . | . . . . | . . . . | g2 . . . | . . . .",
      box: "4: . . . . | . . . . | . . . . | . . g6 . | . . . . | . . . . | . . . . | . . eb6 .",
    },
  },
  order: ["a", "b"],
});

// a harbour shanty with the crew gone: twelve eighths to the bar, rocking at anchor
export const brinemouth = song({
  name: "brinemouth",
  brief:
    "brinemouth: a shanty in triplets on a wheezing squeezebox, rocking like a moored boat, a buoy bell out past it",
  bpm: 76,
  key: "a dorian",
  gain: 1.8,
  loopFrom: 0,
  fx: { delay: { time: 1 } },
  instruments: pick("reed", "pluck", "toll", "surf", "breath", "knock"),
  channels: {
    reed: { instrument: "reed", melodic: true },
    breath: { instrument: "breath" },
    pluck: { instrument: "pluck" },
    toll: { instrument: "toll" },
    surf: { instrument: "surf", kit: { s: "surf" } },
    kit: { instrument: "knock", kit: { k: "knock" } },
  },
  patterns: {
    a: {
      chords: "Am | G | Am | Em | Am | G | D | Am",
      reed: "12: a4*2 c5 e5*2 d5 c5*2 b4 a4*3 | b4*2 g4 b4*2 d5 b4*3 g4*2 . | a4*2 c5 e5*2 d5 c5*2 d5 e5*3 | b4*6 . . . e4*2 g4 | a4*2 c5 e5*2 d5 c5*2 b4 a4*3 | b4*2 d5 g5*2 e5 d5*3 b4*2 . | a4*2 f#4 a4*2 d5 c5*2 b4 a4*2 f#4 | a4*8 . . . .",
      pluck:
        "12: a2 . . e3 . . a2 . . e3 . . | g2 . . d3 . . g2 . . d3 . . | a2 . . e3 . . a2 . . e3 . . | e2 . . b2 . . e2 . . b2 . . | a2 . . e3 . . a2 . . e3 . . | g2 . . d3 . . g2 . . d3 . . | d3 . . a2 . . d3 . . a2 . . | a2 . . e2 . . a2 . . . . .",
      toll: "12: e3 . . . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . . | . . e3 . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . .",
      surf: "4: s . . . | . . . . | s . . . | . . . . | s . . . | . . . . | s . . . | . . . .",
      kit: "12: . . . k . . . . . k . . | % | % | % | % | % | % | . . . k . . . . . . . .",
    },
    b: {
      chords: "C | G | Am | Em | C | G | Em | Am",
      breath: "4: e5 - g5 - | d5 - b4 - | c5 - e5 - | b4 - - . | e5 - g5 - | a5 - g5 d5 | e5 - b4 - | a4 - - .",
      pluck:
        "12: c3 . . g3 . . c3 . . g3 . . | g2 . . d3 . . g2 . . d3 . . | a2 . . e3 . . a2 . . e3 . . | e2 . . b2 . . e2 . . b2 . . | c3 . . g3 . . c3 . . g3 . . | g2 . . d3 . . g2 . . d3 . . | e2 . . b2 . . e2 . . g2 . . | a2 . . e2 . . a2 . . . . .",
      toll: "12: . . . . . . . . . . . . | . . . . . . . . . . . . | . . . . e3 . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . . | e3 . . . . . . . . . . .",
      surf: "4: s . . . | . . . . | s . . . | . . . . | s . . . | . . . . | s . . . | . . . .",
    },
  },
  order: ["a", "b"],
});

// the grey beach. two notes that sound like someone calling from a long way out
export const greywash = song({
  name: "greywash",
  brief: "greywash shore: waves, a very low call from out at sea, and the town's tune trying to answer it",
  bpm: 58,
  key: "d minor",
  gain: 1.5,
  loopFrom: 0,
  fx: { delay: { time: 1.5 } },
  instruments: pick("surf", "whale", "box", "drone", "toll", "breath"),
  channels: {
    whale: { instrument: "whale" },
    box: { instrument: "box", melodic: true },
    breath: { instrument: "breath" },
    drone: { instrument: "drone", poly: true },
    toll: { instrument: "toll" },
    surf: { instrument: "surf", kit: { s: "surf" } },
  },
  patterns: {
    a: {
      chords: "Dm | Dm | Dm | Dm | Bb | F | Gm | Dm",
      surf: "4: s . . . | s . . . | s . . . | s . . . | s . . . | s . . . | s . . . | s . . .",
      whale: "4: . . . . | ?a2 - ~d3 - | - - . . | . . . . | . . . . | . . . . | ?bb2 - ~d3 - | - - . .",
      box: "8: . . . . . . . . | . . . . . . . . | . . a5 . c6 . d6 . | c6 . . a5 . . . . | . . . . . . . . | . . a5 . g5 . f5 . | d5 . . . . . . . | . . . . . . . .",
      drone: "4: d2+a2 - - - | - - - - | - - - - | - - - . | bb1+f2 - - - | f2+c3 - - - | g1+d2 - - - | d2+a2 - - .",
      toll: "4: . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | d3 . . .",
    },
    b: {
      chords: "Dm | C | Bb | Dm | Gm | Dm | C | Dm",
      surf: "4: s . . . | s . . . | s . . . | s . . . | s . . . | s . . . | s . . . | s . . .",
      breath: "4: d4 - f4 g4 | e4 - - . | f4 - d4 - | a3 - - . | d4 - g4 bb4 | a4 - f4 - | e4 - g4 e4 | d4 - - .",
      whale: "4: . . . . | . . . . | . . . . | ?a2 - ~d3 - | - . . . | . . . . | . . . . | . . . .",
      drone:
        "4: d2+a2 - - - | c2+g2 - - - | bb1+f2 - - - | d2+a2 - - . | g1+d2 - - - | d2+a2 - - - | c2+g2 - - - | d2+a2 - - .",
    },
  },
  order: ["a", "b"],
});

// where people used to be: the station at night, the old school, the drowned chapel, the lighthouse
export const abandoned = song({
  name: "abandoned",
  brief:
    "abandoned places: no tune, only a room listening. static, a cluster of voices that swells and stops, one key of a music box",
  bpm: 54,
  key: "c phrygian",
  gain: 2.0,
  loopFrom: 0,
  fx: { delay: { time: 2 } },
  instruments: pick("murmur", "static", "crackle", "box", "hum", "toll", "tick", "breath"),
  channels: {
    murmur: { instrument: "murmur", poly: true },
    hum: { instrument: "hum" },
    box: { instrument: "box" },
    breath: { instrument: "breath" },
    toll: { instrument: "toll" },
    kit: { instrument: "static", kit: { s: "static", c: "crackle", t: "tick" } },
  },
  patterns: {
    a: {
      hum: "4: c2 - - - | - - - - | - - - - | - - - - | c2 - - - | - - - - | db2 - - - | c2 - - .",
      murmur: "4: . . . . | c4+db4 - - - | - - . . | . . . . | . . . . | c4+gb4 - - - | db4+g4 - - - | . . . .",
      box: "8: g5 . . . . . . . | . . . . . . . . | . . . . g5 . . . | . . . . . . . . | ab5 . . . . . . . | . . . . . . . . | . . . . . . g5 . | . . . . . . . .",
      toll: "4: . . . . | . . . . | . . . . | c3 . . . | . . . . | . . . . | . . . . | . . . .",
      kit: "16: . . . . . . . . c . . . . . . . | . . . . . . . . . . . . . . . . | s . . . . . . c . c . . . . . . | . . . . . . . . . . . . . . t . | t . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . . | . . s . . . s . . . . . c . . . | . . . . . . . . . . . . . . . .",
    },
    // someone breathing in and out, very nearly in words
    b: {
      hum: "4: c2 - - - | - - - - | - - - - | - - - - | c2 - - - | - - - - | bb1 - - - | c2 - - .",
      breath: "4: c4 - ?db4 . | . . . . | c4 - ?db4 . | ?bb3 - . . | c4 - ?eb4 . | ?db4 - . . | c4 - - . | . . . .",
      murmur: "4: . . . . | . . . . | . . . . | db4+g4 - - - | - . . . | . . . . | . . . . | c4+db4 - - .",
      box: "8: . . . . . . . . | . . . . g5 . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . ab5 . | . . . . . . . . | g5 . . . . . . .",
      kit: "16: . . . . . . . . . . . . . . . . | . . . . . . c . . c . . . . . . | . . . . . . . . . . . . . . . . | t . . . . . . . t . . . . . . . | . . . . . . . . . . . . . . . . | s . . . . . . . . . . . . . . . | . . . . . . . . . . . . . c . . | . . . . . . . . . . . . . . . .",
    },
  },
  order: ["a", "b"],
});
