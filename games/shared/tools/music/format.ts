// the shape of a song. songs are written in each game's tools/music/songs,
// compiled by tools/music/build.ts into its gen/music.c, and played by
// source/synth.c.
//
// a part is a line of text per channel, bar by bar:
//
//   "c5 . e5 g5*2 . | %"     (16ths unless the line starts with a grid, like "8:")
//
//   c5, f#4, bb3   a note; it lasts one step, or n steps with *n
//   -              holds the note before for another step
//   .              rest
//   %              (a whole bar) the bar before again
//   c4+e4+g4       notes struck together (on a poly channel)
//   c4:min         a note arpeggiated through a chord (see CHORDS, or the song's own)
//   ~d5            slides from the note before rather than striking again
//   !c5, ?c5       accented, or ghosted
//   k, s, h        on a kit channel, the drum that letter names
//
// grids: 4 quarters, 8 eighths, 12 triplet eighths, 16 sixteenths, 24 triplet 16ths, 32 thirty-seconds.

export type Wave = "pulse" | "saw" | "triangle" | "sine" | "noise" | "metal";

export interface Instrument {
  wave: Wave;
  /** the pitch a kit hit plays at, as a note name or midi number */
  note?: string | number;
  /** 1 to 3 oscillators, detuned by `detune` semitones in all, spread 0..1 across the stereo field */
  unison?: number;
  detune?: number;
  spread?: number;
  /** pulse width, 0..1 (0.5 is square, 0.125 thin and nasal) */
  width?: number;
  pwm?: { depth: number; rate: number };
  /** a square an octave down, as a level */
  sub?: number;
  /** milliseconds, and sustain as a level 0..1 */
  attack?: number;
  decay?: number;
  sustain?: number;
  release?: number;
  filter?: {
    type: "low" | "high" | "band";
    /** hz */
    cutoff: number;
    resonance?: number;
    /** octaves the cutoff starts above itself, falling away over `decay` ms */
    env?: number;
    decay?: number;
    /** 0..1: how much the cutoff follows the note's pitch */
    keytrack?: number;
  };
  /** the pitch starts `from` semitones away and arrives over `time` ms (kicks, zaps) */
  pitch?: { from: number; time: number };
  /** semitones, hz, and ms before it starts */
  vibrato?: { depth: number; rate: number; delay?: number };
  /** ms to slide into a tied (~) note */
  glide?: number;
  /** ms per arpeggio step */
  arpRate?: number;
  /** drive into a soft clipper: 0 is clean, 4 is dirty */
  drive?: number;
  /** bit depth to crush to, 0 for none */
  bits?: number;
  gain?: number;
  /** -1 left to 1 right */
  pan?: number;
  /** sends, 0..1 */
  delay?: number;
  reverb?: number;
  /** pulled down by the sidechain */
  ducked?: boolean;
  /** sets the sidechain off (the kick) */
  ducks?: boolean;
}

export interface Channel {
  instrument: string;
  /** notes stack instead of cutting each other (pads, chords) */
  poly?: boolean;
  /** a drum channel: letters naming instruments */
  kit?: Record<string, string>;
  /** checked for range and leaps like a tune */
  melodic?: boolean;
}

/** lines of a part, by channel; `chords` is a line of chord symbols per bar, for checking only */
export type Pattern = Record<string, string>;

export interface OrderEntry {
  pattern: string;
  /** semitones, for everything but kit channels */
  transpose?: number;
}

export interface Song {
  name: string;
  /** what it's for and how it should feel */
  brief: string;
  bpm: number;
  /** 0..1: how late odd 16ths fall (1 is a triplet shuffle) */
  swing?: number;
  /** the tonic and mode, e.g. "c major", "d phrygian"; used by the checks */
  key: string;
  /** loop back to this entry of the order when it ends, or play once */
  loopFrom?: number;
  gain?: number;
  fx?: {
    /** time in beats (0.75 is a dotted eighth) */
    delay?: { time: number; feedback?: number; tone?: number };
    reverb?: { size?: number; damping?: number; level?: number };
    /** depth 0..1, release ms */
    duck?: { depth: number; release: number };
  };
  instruments: Record<string, Instrument>;
  channels: Record<string, Channel>;
  /** arpeggio chords of up to four offsets, on top of the built-in ones */
  chords?: Record<string, number[]>;
  patterns: Record<string, Pattern>;
  order: (string | OrderEntry)[];
}

export const CHORDS: Record<string, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  dom7: [0, 4, 7, 10],
  add9: [0, 4, 7, 14],
  five: [0, 7],
  oct: [0, 12],
  majo: [0, 4, 7, 12],
  mino: [0, 3, 7, 12],
};

export function song(s: Song): Song {
  return s;
}
