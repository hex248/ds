// the music that belongs to the story rather than a place.
import { song } from "../../../../shared/tools/music/format.ts";
import { pick } from "./kit.ts";

// someone winds the box up in the dark
export const title = song({
  name: "title",
  brief:
    "the title and edith's introduction: the tune once, slowly, on the music box alone, with the fog coming in under it",
  bpm: 56,
  key: "d minor",
  gain: 1.6,
  loopFrom: 0,
  fx: { delay: { time: 1.5 } },
  instruments: pick("box", "drone", "wind", "breath", "crackle", "toll"),
  channels: {
    box: { instrument: "box", melodic: true },
    drone: { instrument: "drone", poly: true },
    breath: { instrument: "breath" },
    toll: { instrument: "toll" },
    kit: { instrument: "crackle", kit: { c: "crackle" } },
    wind: { instrument: "wind", kit: { w: "wind" } },
  },
  patterns: {
    a: {
      chords: "Dm | C | Dm | Bb | Dm | F | Gm | Dm",
      box: "8: a5 . . c6 . . d6 . | c6 . . a5 . . . . | g5 . . f5 . . . . | d5 . . . . . . . | a5 . . c6 . . d6 . | f6 . . c6 . . . . | d6 . . bb5 . g5 . . | a5 . . . . . . .",
      drone:
        "4: . . . . | . . . . | d2+a2 - - - | bb1+f2 - - - | d2+a2 - - - | f2+c3 - - - | g1+d2 - - - | d2+a2 - - .",
      kit: "8: . . . . . . . . | . . . . . . . c | . . . . . . . . | . . . . . . . . | . . . c . . . . | . . . . . . . . | . . . . . . . . | . . . . . c c .",
      wind: "4: w . . . | . . . . | . . . . | w . . . | . . . . | . . . . | w . . . | . . . .",
    },
    b: {
      chords: "Bb | F | Gm | Dm | Bb | C | Dm | Dm",
      box: "8: d6 . . c6 . . bb5 . | c6 . . a5 . . . . | bb5 . . a5 . . g5 . | a5 . . . . . . . | d6 . . c6 . . bb5 . | g5 . . e5 . . . . | f5 . . e5 . . . . | d5 . . . . . . .",
      breath: "4: f4 - - - | c4 - - . | d4 - - - | a3 - - . | f4 - - - | e4 - - . | d4 - - - | - - - .",
      drone:
        "4: bb1+f2 - - - | f2+c3 - - - | g1+d2 - - - | d2+a2 - - - | bb1+f2 - - - | c2+g2 - - - | d2+a2 - - - | - - - .",
      toll: "4: . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | d3 . . . | . . . .",
      wind: "4: . . . . | . . . . | w . . . | . . . . | . . . . | w . . . | . . . . | . . . .",
    },
  },
  order: ["a", "b"],
});

// everyone's gone. the tune starts, and never gets to its last note
export const empty = song({
  name: "empty",
  brief: "the empty world: wind, and the town's tune one note at a time, always stopping before the end",
  bpm: 50,
  key: "d minor",
  gain: 1.6,
  loopFrom: 0,
  fx: { delay: { time: 2 } },
  instruments: pick("box", "wind", "drone", "toll", "whale"),
  channels: {
    box: { instrument: "box", melodic: true },
    drone: { instrument: "drone", poly: true },
    whale: { instrument: "whale" },
    toll: { instrument: "toll" },
    wind: { instrument: "wind", kit: { w: "wind" } },
  },
  patterns: {
    a: {
      box: "4: a5 . . . | c6 . . . | d6 . c6 . | a5 . . . | . . . . | g5 . . . | f5 . . . | . . . .",
      drone: "4: . . . . | d2+a2 - - - | - - - - | - - - . | . . . . | c2+g2 - - - | - - - - | - - - .",
      wind: "4: w . . . | . . w . | . . . . | w . . . | . . w . | . . . . | w . . . | . . w .",
    },
    b: {
      box: "4: . . . . | a5 . . . | . . . . | c6 . d6 . | c6 . . . | a5 . . . | g5 . f5 . | . . . .",
      whale: "4: . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | ?d3 - ~a2 -",
      toll: "4: d3 . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . .",
      drone: "4: d2+a2 - - - | - - - - | - - - - | - - - . | . . . . | f2+c3 - - - | c2+g2 - - - | - - - .",
      wind: "4: . . . . | w . . . | . . w . | . . . . | w . . . | . . . . | . . w . | . . . .",
    },
  },
  order: ["a", "b"],
});

// morning. the same music box, wound properly, and everybody joins in
export const dance = song({
  name: "dance",
  brief:
    "the ending: the town's tune at last in the major, on the same odd instruments, bouncing; happy, and still slightly strange",
  bpm: 112,
  key: "f major",
  gain: 1.45,
  loopFrom: 0,
  fx: { delay: { time: 0.75 } },
  instruments: pick("box", "pluck", "reed", "breath", "drum", "knock", "tick"),
  channels: {
    box: { instrument: "box", melodic: true },
    breath: { instrument: "breath" },
    reed: { instrument: "reed", poly: true },
    pluck: { instrument: "pluck" },
    kit: { instrument: "drum", kit: { d: "drum", k: "knock", t: "tick" } },
  },
  patterns: {
    a: {
      chords: "F | C | Dm | Bb | F | C | Bb | F",
      box: "8: a5 . c6 . d6 c6 a5 . | g5 . . a5 g5 . e5 . | f5 . a5 . c6 a5 f5 . | d5 . . . f5 . g5 . | a5 . c6 . d6 c6 f6 . | e6 . . d6 c6 . g5 . | bb5 . d6 . c6 . bb5 . | a5 . . . . . . .",
      reed: "8: . . a3+c4 . . . a3+c4 . | . . g3+c4 . . . g3+c4 . | . . a3+d4 . . . a3+d4 . | . . bb3+d4 . . . bb3+d4 . | . . a3+c4 . . . a3+c4 . | . . g3+c4 . . . g3+c4 . | . . bb3+d4 . . . bb3+d4 . | . . a3+c4 . a3+c4 . . .",
      pluck:
        "8: f2 . . . c3 . . . | c3 . . . g2 . . . | d3 . . . a2 . . . | bb2 . . . f2 . . . | f2 . . . c3 . . . | c3 . . . g2 . . . | bb2 . . . c3 . . . | f2 . c3 . f2 . . .",
      kit: "8: d . k t d . k . | d . k t d . k t | % | d . k t d . k k | d . k t d . k . | d . k t d . k t | % | d . k . d k k k",
    },
    b: {
      chords: "Dm | Am | Bb | F | Gm | Dm | Bb | C",
      breath:
        "8: d5*3 e5 f5*2 d5*2 | c5*4 a4*2 c5*2 | d5*3 c5 bb4*2 d5*2 | c5*4 a4*4 | bb4*3 a4 g4*2 bb4*2 | a4*3 g4 f4*2 d4*2 | f4*2 g4*2 a4*2 bb4*2 | c5*4 . . . .",
      box: "8: . . a5 . . . a5 . | . . e5 . . . e5 . | . . f5 . . . f5 . | . . f5 . . . c5 . | . . d5 . . . d5 . | . . f5 . . . a5 . | . . d5 . . . f5 . | e5 . g5 . c6 . e6 .",
      reed: "8: . . a3+d4 . . . a3+d4 . | . . a3+c4 . . . a3+c4 . | . . bb3+d4 . . . bb3+d4 . | . . a3+c4 . . . a3+c4 . | . . bb3+d4 . . . bb3+d4 . | . . a3+d4 . . . a3+d4 . | . . bb3+d4 . . . bb3+d4 . | . . g3+c4 . g3+c4 . . .",
      pluck:
        "8: d3 . . . a2 . . . | a2 . . . e3 . . . | bb2 . . . f2 . . . | f2 . . . c3 . . . | g2 . . . d3 . . . | d3 . . . a2 . . . | bb2 . . . f2 . . . | c3 . g2 . c3 . e3 .",
      kit: "8: d . k t d . k . | d . k t d . k t | % | d . k t d . k k | d . k t d . k . | d . k t d . k t | % | d d k k d d k k",
    },
  },
  order: ["a", "a", "b", "a"],
});
