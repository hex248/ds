import { song } from "../../../../shared/tools/music/format.ts";
import { up } from "../../../../shared/tools/music/helpers.ts";
import { candyKit, hats } from "./kit.ts";

// the bass: root and octave, bouncing, walking into the next bar
const bounce = (roots: string[], walks: string[]) =>
  roots
    .map((r, i) => `${r} . ${up(r, 12)} ${r} . ${r} ${up(r, 12)} . ${r} . ${up(r, 12)} ${r} . ${r} ${walks[i]} .`)
    .join(" | ");

// pip's motif: up a fourth, up a third, and step home (g c e d c)
const theme =
  "8: g4 c5 - e5 d5 c5 - . | e5 a5 - g5 e5 c5 - . | f5 - e5 f5 a5 - g5 f5 | e5 - d5 - b4 - g4 . | g4 c5 - e5 d5 c5 - . | e5 a5 - c6 b5 a5 - g5 | a5 - c6 a5 g5 f5 e5 d5 | e5 - d5 - g5 - - .";
// the same again, reaching higher, over dm in the seventh bar
const themeHigh =
  "8: g4 c5 - e5 d5 c5 - g5 | e5 a5 - g5 e5 c5 - e5 | f5 - e5 f5 a5 - c6 a5 | g5 - f5 - d5 - b4 . | g4 c5 - e5 d5 c5 - g5 | e5 a5 - c6 b5 a5 - g5 | f5 - a5 f5 d5 e5 f5 a5 | g5 - f5 - d5 - b4 -";
// the middle: slower, lower, sliding between notes
const bridge =
  "8: a4 - - c5 ~d5 - c5 a4 | b4 - - - g4 - a4 b4 | b4 - - g4 e5 - d5 b4 | c5 - - - a4 - - . | . . . . . . . . | . . . . . . . . | f5 - - e5 d5 - c5 d5 | b4 - - - d5 - g4 .";
// the counter answers while the lead rests
const answer = "4: . . . . | . . . . | . . . . | . . . . | a4 - c5 - | b4 - d5 - | . . . . | . . . .";
const counter = "4: e4 - g4 - | c4 - e4 - | a3 - c4 - | b3 - d4 - | e4 - g4 - | c4 - e4 - | d4 - f4 - | d4 - b3 -";

const loop = ["c2", "a1", "f2", "g2", "c2", "a1", "f2", "g2"];
const loopDm = ["c2", "a1", "f2", "g2", "c2", "a1", "d2", "g2"];
const walks = ["b1", "c2", "e2", "b2", "b1", "c2", "e2", "b2"];

const groove =
  "k . . . c . . . k . . . c . . . | % | % | k . . . c . . . k . . . c . k . | % | % | % | k . . . c . . . k . c . c . c c";
const offbeats =
  "h ?h o ?h h ?h o ?h h ?h o ?h h ?h o ?h | % | % | % | % | % | % | h ?h o ?h h ?h o ?h h h h h o . . .";

export default song({
  name: "candy",
  brief: "the candy world while you play: bright, bouncy and sweet, pumping under a four-on-the-floor kick",
  bpm: 140,
  swing: 0.3,
  key: "c major",
  gain: 0.8,
  loopFrom: 0,
  fx: {
    delay: { time: 0.75, feedback: 0.3, tone: 0.45 },
    reverb: { size: 0.55, damping: 0.5, level: 1 },
    duck: { depth: 0.55, release: 180 },
  },
  instruments: {
    lead: {
      wave: "pulse",
      width: 0.25,
      unison: 2,
      detune: 0.12,
      spread: 0.4,
      attack: 2,
      decay: 260,
      sustain: 0.55,
      release: 90,
      vibrato: { depth: 0.25, rate: 6, delay: 160 },
      glide: 45,
      gain: 0.3,
      delay: 0.32,
      reverb: 0.25,
      ducked: true,
    },
    counter: {
      wave: "pulse",
      width: 0.125,
      attack: 8,
      decay: 400,
      sustain: 0.5,
      release: 160,
      gain: 0.26,
      pan: 0.45,
      reverb: 0.35,
      ducked: true,
    },
    bass: {
      wave: "saw",
      sub: 0.35,
      attack: 1,
      decay: 160,
      sustain: 0.55,
      release: 30,
      filter: { type: "low", cutoff: 600, resonance: 1.8, env: 2.2, decay: 140, keytrack: 0.5 },
      gain: 0.36,
      ducked: true,
    },
    pad: {
      wave: "saw",
      unison: 3,
      detune: 0.22,
      spread: 0.9,
      attack: 180,
      decay: 800,
      sustain: 0.7,
      release: 450,
      filter: { type: "low", cutoff: 1500, resonance: 0.8 },
      gain: 0.1,
      reverb: 0.55,
      ducked: true,
    },
    ...candyKit,
  },
  channels: {
    lead: { instrument: "lead", melodic: true },
    counter: { instrument: "counter", melodic: true },
    bass: { instrument: "bass" },
    pad: { instrument: "pad", poly: true },
    drums: { instrument: "kick", kit: { k: "kick", s: "snare", c: "clap" } },
    hats: { instrument: "hat", kit: hats },
  },
  patterns: {
    // the theme over a light beat
    a: {
      chords: "C | Am | F | G | C | Am | F | G",
      lead: theme,
      bass: bounce(loop, walks),
      drums:
        "k . . . s . . k k . . . s . . . | % | % | k . . . s . . k k . . . s . s s | k . . . s . . k k . . . s . . . | % | % | k . . . s . . k k . s . s s s s",
      hats: ". . h . . . h . . . h . . . h . | % | % | % | % | % | % | . . h . . . h . . . h . o . . .",
    },
    // higher, with a counter-melody, chords and the full groove
    b: {
      chords: "C | Am | F | G | C | Am | Dm | G",
      lead: themeHigh,
      counter,
      bass: bounce(loopDm, walks),
      pad: "4: c4+e4+g4*4 | a3+c4+e4*4 | a3+c4+f4*4 | b3+d4+g4*4 | c4+e4+g4*4 | a3+c4+e4*4 | a3+d4+f4*4 | b3+d4+g4*4",
      drums: groove,
      hats: offbeats,
    },
    // the bridge: half-time, sliding, then a roll back in
    c: {
      chords: "F | G | Em | Am | F | G | Dm | G",
      lead: bridge,
      counter: answer,
      bass: "8: f2 - f2 c3 f2 - f2 a2 | g2 - g2 d3 g2 - g2 b2 | e2 - e2 b2 e2 - e2 g2 | a2 - a2 e3 a2 - g2 e2 | f2 - f2 c3 f2 - f2 a2 | g2 - g2 d3 g2 - g2 b2 | d2 - d2 a2 d2 - d2 f2 | g2 - g2 d3 g2 a2 b2 d3",
      pad: "4: a3+c4+f4*4 | b3+d4+g4*4 | b3+e4+g4*4 | a3+c4+e4*4 | a3+c4+f4*4 | b3+d4+f4*4 | a3+d4+f4*4 | b3+d4+g4*4",
      drums:
        "k . . . . . . . s . . . . . . . | % | % | k . . . . . k . s . . . . . . . | % | % | % | k . . . s . . . k . s . s s s s",
      hats: "8: h . h . h . h . | % | % | % | % | % | % | h h h h h h h h",
    },
    // the theme again with everything
    d: {
      chords: "C | Am | F | G | C | Am | F | G",
      lead: theme,
      counter,
      bass: bounce(loop, walks),
      pad: "4: c4+e4+g4*4 | a3+c4+e4*4 | a3+c4+f4*4 | b3+d4+g4*4 | c4+e4+g4*4 | a3+c4+e4*4 | a3+c4+f4*4 | b3+d4+g4*4",
      drums: groove,
      hats: offbeats,
    },
  },
  order: ["a", "b", "c", "d"],
});
