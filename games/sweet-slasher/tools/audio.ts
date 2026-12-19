// synthesises sweet slasher's sound effects and music as signed 8-bit pcm in gen/sounds.c.
// run from the game's directory: bun tools/audio.ts

import { writeFileSync } from "node:fs";
import { join } from "node:path";

export const RATE = 16384;
const gen = join(import.meta.dir, "..", "gen");

type Voice = (t: number) => number;

let noiseSeed = 1;
const noise = () => {
  noiseSeed = (noiseSeed * 1103515245 + 12345) & 0x7fffffff;
  return (noiseSeed / 0x3fffffff) - 1;
};
const square = (phase: number, duty = 0.5) => (phase % 1 < duty ? 1 : -1);
const triangle = (phase: number) => 1 - 4 * Math.abs((phase % 1) - 0.5);
const sine = (phase: number) => Math.sin(phase * Math.PI * 2);

/** renders seconds of audio from a function of time, with a short fade at each end */
function render(seconds: number, voice: Voice) {
  const n = Math.ceil(seconds * RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = voice(i / RATE);
  const fade = Math.min(64, n >> 2);
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return out;
}

/** a voice whose pitch follows f(t), integrating phase so glides stay smooth */
function glide(seconds: number, freq: (t: number) => number, wave: (p: number) => number, env: (t: number) => number) {
  let phase = 0;
  return render(seconds, (t) => {
    phase += freq(t) / RATE;
    return wave(phase) * env(t);
  });
}

const decay = (rate: number) => (t: number) => Math.exp(-t * rate);
/** a midi note number's frequency */
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

const sounds: Record<string, Float32Array> = {
  slash: (() => {
    const whoosh = render(0.16, (t) => noise() * Math.sin(Math.min(t / 0.16, 1) * Math.PI) * 0.5);
    const chirp = glide(0.16, (t) => 1400 - t * 5000, (p) => square(p, 0.25), decay(18));
    return whoosh.map((v, i) => v + chirp[i] * 0.35);
  })(),
  hit: glide(0.07, (t) => 900 - t * 8000, sine, decay(30)),
  pop: glide(0.11, (t) => 500 + t * 11000, (p) => square(p, 0.5), decay(22)).map((v) => v * 0.6),
  gem: (() => {
    let phase = 0;
    return render(0.09, (t) => {
      phase += (t < 0.035 ? 1568 : 2093) / RATE;
      return square(phase, 0.25) * 0.5 * Math.exp(-t * 14);
    });
  })(),
  levelup: (() => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    let phase = 0;
    return render(0.55, (t) => {
      const note = notes[Math.min(notes.length - 1, Math.floor(t / 0.08))];
      phase += note / RATE;
      return square(phase, 0.25) * 0.55 * Math.exp(-(t % 0.08) * 6) * (t > 0.4 ? Math.exp(-(t - 0.4) * 20) : 1);
    });
  })(),
  hurt: glide(0.22, (t) => 220 - t * 400, (p) => square(p, 0.5), decay(9)).map((v, i) => v * 0.5 + noise() * 0.15 * Math.exp(-i / RATE * 20)),
  crash: (() => {
    let phase = 0;
    return render(1.0, (t) => {
      phase += (880 * Math.pow(0.25, t) * (1 + 0.03 * Math.sin(t * 40))) / RATE;
      return square(phase, 0.5) * 0.5 * Math.exp(-t * 2.5);
    });
  })(),
  select: glide(0.05, () => 1760, (p) => square(p, 0.25), decay(40)).map((v) => v * 0.6),
  start: (() => {
    const notes = [783.99, 1046.5, 1318.5, 1567.98, 2093];
    let phase = 0;
    return render(0.4, (t) => {
      phase += notes[Math.min(notes.length - 1, Math.floor(t / 0.05))] / RATE;
      return triangle(phase) * 0.6 * Math.exp(-t * 4);
    });
  })(),
  // a bonbon's charge: a short, soft whoosh of air
  dash: render(0.14, (t) => {
    const swell = Math.sin(Math.min(t / 0.14, 1) * Math.PI);
    return noise() * 0.35 * swell * swell;
  }),
  // candy corn spitting a pellet
  shoot: glide(0.08, (t) => 760 - t * 5000, (p) => square(p, 0.5), decay(28)).map((v) => v * 0.5),
  // pop rocks: a crackle of tiny pops
  burst: render(0.18, (t) => {
    const crackle = noise() > 0.7 ? noise() : 0;
    return crackle * Math.exp(-t * 14) + square(t * (1800 - t * 6000), 0.5) * 0.15 * Math.exp(-t * 30);
  }),
  // a pickup: a quick sparkle up the scale
  powerup: (() => {
    const notes = [1046.5, 1318.5, 1568, 2093];
    let phase = 0;
    return render(0.28, (t) => {
      phase += notes[Math.min(notes.length - 1, Math.floor(t / 0.05))] / RATE;
      return triangle(phase) * 0.6 * Math.exp(-(t % 0.05) * 10) * Math.exp(-t * 3);
    });
  })(),
  // a fizz bomb arming: a short fizzing hiss with a rising tick
  fuse: render(0.3, (t) => noise() * 0.3 * (0.5 + 0.5 * Math.sin(t * 90)) * Math.exp(-t * 4) + square(t * (600 + t * 2000), 0.5) * 0.08),
  // a fizz bomb going off: a deep thump under a burst of noise
  boom: (() => {
    let phase = 0;
    return render(0.45, (t) => {
      phase += (110 * Math.exp(-t * 6) + 40) / RATE;
      return sine(phase) * 0.7 * Math.exp(-t * 7) + noise() * 0.45 * Math.exp(-t * 10);
    });
  })(),
  // a macaron landing: a soft, low boing
  hop: glide(0.12, (t) => 220 - t * 900, sine, decay(20)).map((v) => v * 0.8),
  // a gum bubble popping
  bubble: glide(0.06, (t) => 900 + t * 6000, (p) => square(p, 0.5), decay(45)).map((v, i) => v * 0.5 + noise() * 0.2 * Math.exp((-i / RATE) * 60)),
  // a stampede on its way: a rising two-tone whistle
  stampede: glide(0.5, (t) => (t < 0.25 ? 900 + t * 2400 : 1500 + (t - 0.25) * 2400), triangle, (t) => Math.min(1, t * 20) * Math.exp(-t * 2)),
  // the nightmare's arrival: everything bursting at once, wet
  splat: render(0.6, (t) => noise() * 0.6 * Math.exp(-t * 5) * (0.6 + 0.4 * Math.sin(t * 120)) + sine(t * (70 - t * 40)) * 0.5 * Math.exp(-t * 4)),
  // pip crying: a wavering whimper, falling
  sob: glide(0.9, (t) => 520 - t * 180 + Math.sin(t * 22) * 30, (p) => triangle(p) * 0.7 + sine(p * 2) * 0.2, (t) => Math.min(1, t * 8) * Math.exp(-t * 2.2)),
  // a lurcher or stalker lunging: a short, harsh rasp
  lunge: render(0.16, (t) => (noise() * 0.5 + square(t * (300 - t * 900), 0.5) * 0.3) * Math.exp(-t * 14)),
  // a weeper's tears: a wet drip
  weep: glide(0.12, (t) => 700 - t * 3000, sine, decay(22)).map((v, i) => v * 0.6 + noise() * 0.1 * Math.exp((-i / RATE) * 50)),
  // a stalker vanishing: a sucked-in hiss
  blink: render(0.25, (t) => noise() * 0.4 * Math.min(1, t * 10) * Math.exp(-((t - 0.1) ** 2) * 80)),
  // hands bursting out of the floor
  hands: render(0.3, (t) => noise() * 0.5 * Math.exp(-t * 9) + sine(t * 55) * 0.5 * Math.exp(-t * 8)),
  // the sweet tooth's roar: low, grinding, long
  roar: render(1.2, (t) => {
    const growl = square(t * (60 + Math.sin(t * 30) * 8), 0.4) * 0.4 + noise() * 0.35;
    return Math.tanh(growl * 2) * Math.min(1, t * 6) * Math.exp(-t * 1.6);
  }),
  // the butcher's cleaver: a whoosh then a chop
  cleave: render(0.3, (t) => (t < 0.18 ? noise() * 0.4 * (t / 0.18) : noise() * 0.6 * Math.exp(-(t - 0.18) * 30) + sine(t * 90) * 0.5 * Math.exp(-(t - 0.18) * 20))),
  // the end: a bright victory fanfare, rising to a held major chord over a bouncing bass
  win: (() => {
    const step = 0.105;
    // lead (midi, length in steps): a quick pickup, a climb, then a long held top note with a trill
    const lead: [number, number][] = [
      [72, 1], [72, 1], [72, 1], [76, 3],
      [74, 1], [76, 1], [79, 3], [77, 1], [79, 1], [84, 6], [83, 1], [84, 1], [86, 1], [84, 8],
    ];
    const total = lead.reduce((sum, [, n]) => sum + n, 0) * step + 0.4;
    const out = new Float32Array(Math.ceil(total * RATE));
    const note = (start: number, length: number, freq: number, wave: (p: number) => number, gain: number) => {
      const s0 = Math.floor(start * RATE);
      let phase = 0;
      for (let i = 0; i < length * RATE && s0 + i < out.length; i++) {
        const t = i / RATE;
        phase += (freq * (1 + 0.006 * Math.sin(t * 40) * Math.min(1, t * 4))) / RATE;
        out[s0 + i] += wave(phase) * gain * Math.min(1, t * 200) * Math.min(1, (length - t) * 60);
      }
    };
    let t = 0;
    for (const [m, n] of lead) {
      note(t, n * step * 0.95, midi(m), (p) => square(p, 0.25), 0.3);
      // a softer harmony a third below
      note(t, n * step * 0.95, midi(m - 4), (p) => square(p, 0.5), 0.1);
      t += n * step;
    }
    // bass: root and fifth bouncing under it, ending on a long low c
    const bass = [48, 55, 48, 55, 50, 57, 52, 59, 53, 60, 55, 62, 48, 55, 48, 48];
    bass.forEach((m, i) => note(i * step * 2, step * 1.8, midi(m), triangle, 0.35));
    note(bass.length * step * 2, step * 6, midi(48), triangle, 0.35);
    return out;
  })(),
  // straight after the fanfare: its last chord sags out of tune and drains away, the
  // first sign something's wrong (the site's drone carries on from here)
  sour: (() => {
    const length = 2.4;
    const chord = [48, 60, 64, 67, 72];
    const out = new Float32Array(Math.ceil(length * RATE));
    chord.forEach((m, k) => {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / RATE;
        // each note sinks its own way, so the chord curdles as it goes
        const bend = (k % 2 ? 1.5 : 2.5) * (t / length) ** 1.5 + 0.08 * k * t;
        const wobble = 1 + 0.012 * Math.sin(t * (5 + k)) * Math.min(1, t);
        phase += (midi(m - bend) * wobble) / RATE;
        const wave = k === 0 ? triangle(phase) : square(phase, 0.25 + 0.2 * Math.min(1, t / length));
        out[i] += wave * (k === 0 ? 0.35 : 0.12) * Math.min(1, t * 80) * Math.exp(-t * 1.6);
      }
    });
    return out;
  })(),
  // a cake on its way: two low, slow notes
  warn: (() => {
    let phase = 0;
    return render(0.6, (t) => {
      phase += (t < 0.3 ? 196 : 147) / RATE;
      return square(phase, 0.5) * 0.5 * Math.exp(-(t % 0.3) * 5);
    });
  })(),
};

// --- music: 16 bars at 140 bpm in c major, bouncy square lead over triangle bass --------------

const BPM = 140;
const BEAT = 60 / BPM;
const BARS = 16;

// chord roots per bar (midi) and their triads
const progression = [60, 57, 53, 55, 60, 57, 53, 55, 53, 55, 52, 57, 53, 55, 60, 60];
const triad = (root: number) => {
  const minor = root === 57 || root === 52;
  return [root, root + (minor ? 3 : 4), root + 7];
};

// lead: eighth notes per bar as offsets into the bar's chord (null = rest); octave above
const phrases: (number | null)[][] = [
  [0, null, 1, 2, 3, 2, 1, null],
  [2, null, 2, 1, 0, null, 1, 2],
  [3, 2, 1, 0, 1, null, 2, null],
  [4, null, 3, 2, 1, 2, 3, 4],
];
// the second half climbs and answers
const phrasesB: (number | null)[][] = [
  [2, 3, 4, null, 4, 3, 2, null],
  [1, 2, 3, null, 2, null, 4, 3],
  [0, 1, 2, 3, 4, 3, 2, 1],
  [4, null, 4, 3, 5, null, 5, null],
];

function chordTone(root: number, step: number) {
  const tones = triad(root);
  const octave = Math.floor(step / 3);
  return tones[step % 3] + octave * 12;
}

const music = (() => {
  const seconds = BARS * 4 * BEAT;
  const n = Math.round(seconds * RATE);
  const out = new Float32Array(n);
  const addNote = (start: number, length: number, freq: number, wave: (p: number) => number, gain: number, env: (t: number) => number) => {
    const s = Math.floor(start * RATE);
    const e = Math.min(n, Math.floor((start + length) * RATE));
    let phase = 0;
    for (let i = s; i < e; i++) {
      const t = (i - s) / RATE;
      // a little vibrato makes the lead sound sweeter
      phase += (freq * (1 + 0.004 * Math.sin(t * 34))) / RATE;
      out[i] += wave(phase) * gain * env(t) * Math.min(1, (e - i) / 40);
    }
  };
  for (let bar = 0; bar < BARS; bar++) {
    const root = progression[bar];
    const t0 = bar * 4 * BEAT;
    // bass: root on the beat, fifth on the and
    for (let beat = 0; beat < 4; beat++) {
      addNote(t0 + beat * BEAT, BEAT * 0.45, midi(root - 24), triangle, 0.5, () => 1);
      addNote(t0 + (beat + 0.5) * BEAT, BEAT * 0.4, midi(root - 17), triangle, 0.35, () => 1);
    }
    // sparkle arpeggio in sixteenths, quiet
    for (let i = 0; i < 16; i++) {
      addNote(t0 + i * (BEAT / 4), BEAT / 4, midi(chordTone(root, i % 4) + 12), (p) => square(p, 0.125), 0.07, decay(18));
    }
    // lead
    const phrase = (bar < 8 ? phrases : phrasesB)[bar % 4];
    phrase.forEach((step, i) => {
      if (step === null) return;
      const held = phrase[i + 1] === null ? 2 : 1;
      addNote(t0 + i * (BEAT / 2), (BEAT / 2) * held * 0.92, midi(chordTone(root, step) + 12), (p) => square(p, 0.25), 0.22, decay(2.2));
    });
    // drums: kick on 1 and 3, snare on 2 and 4, hats on eighths
    for (let beat = 0; beat < 4; beat++) {
      const at = Math.floor((t0 + beat * BEAT) * RATE);
      if (beat % 2 === 0) {
        let phase = 0;
        for (let i = 0; i < RATE * 0.12 && at + i < n; i++) {
          const t = i / RATE;
          phase += (150 * Math.exp(-t * 30) + 45) / RATE;
          out[at + i] += sine(phase) * 0.55 * Math.exp(-t * 25);
        }
      } else {
        for (let i = 0; i < RATE * 0.1 && at + i < n; i++) out[at + i] += noise() * 0.28 * Math.exp((-i / RATE) * 30);
      }
      for (const half of [0, 0.5]) {
        const h = Math.floor((t0 + (beat + half) * BEAT) * RATE);
        for (let i = 0; i < RATE * 0.03 && h + i < n; i++) out[h + i] += noise() * 0.08 * Math.exp((-i / RATE) * 120);
      }
    }
  }
  return out;
})();
sounds.music = music;

// --- the nightmare's music: 16 bars at 168 bpm in d phrygian, distorted and driving ----------------

const nightmare = (() => {
  const bpm = 168;
  const beat = 60 / bpm;
  const bars = 16;
  const n = Math.round(bars * 4 * beat * RATE);
  const out = new Float32Array(n);
  const add = (start: number, length: number, freq: number, wave: (p: number, t: number) => number, gain: number) => {
    const s0 = Math.floor(start * RATE);
    const e = Math.min(n, Math.floor((start + length) * RATE));
    let phase = 0;
    for (let i = s0; i < e; i++) {
      const t = (i - s0) / RATE;
      phase += freq / RATE;
      out[i] += wave(phase, t) * gain * Math.min(1, (e - i) / 60);
    }
  };
  // distortion: a hard-driven saw, clipped
  const saw = (p: number) => 2 * (p % 1) - 1;
  const dirty = (p: number) => Math.tanh((saw(p) + saw(p * 1.007)) * 2.2) * 0.8;
  // roots per bar: d, e flat, d, c, d, e flat, b flat, a
  const roots = [38, 39, 38, 36, 38, 39, 34, 33, 38, 39, 38, 36, 41, 39, 38, 37];
  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * 4 * beat;
    const root = roots[bar];
    // bass: chugging sixteenths, accents on the beat
    for (let i = 0; i < 16; i++) {
      const accent = i % 4 === 0 ? 1 : 0.6;
      const note = i % 8 === 7 ? root + 1 : root;
      add(t0 + i * (beat / 4), beat / 4 * 0.8, midi(note), (p, t) => dirty(p) * Math.exp(-t * 9), 0.32 * accent);
    }
    // a low drone under it all, swelling and fading with the bar
    add(t0, 4 * beat, midi(root - 12), (p, t) => sine(p) * (0.6 + 0.4 * Math.sin(t * 7)), 0.18);
    // the lead: a high, wavering line that circles round the minor second
    const leadNotes = [74, 75, 74, 72, 74, 77, 75, 74];
    if (bar >= 4) {
      for (let i = 0; i < 4; i++) {
        const note = leadNotes[(bar * 2 + i) % leadNotes.length] + (bar >= 12 ? 12 : 0);
        add(t0 + i * beat, beat * 0.9, midi(note), (p, t) => {
          const vibrato = Math.sin(t * 38) * 0.01;
          return (sine(p * (1 + vibrato)) * 0.6 + square(p * 1.003, 0.3) * 0.25) * Math.min(1, t * 30) * Math.exp(-t * 1.5);
        }, 0.2);
      }
    }
    // drums: four on the floor with a double kick, snare on two and four, sixteenth hats
    for (let b = 0; b < 4; b++) {
      for (const off of b === 3 ? [0, 0.5] : [0]) {
        const at = Math.floor((t0 + (b + off) * beat) * RATE);
        let phase = 0;
        for (let i = 0; i < RATE * 0.15 && at + i < n; i++) {
          const t = i / RATE;
          phase += (160 * Math.exp(-t * 35) + 42) / RATE;
          out[at + i] += Math.tanh(sine(phase) * 2) * 0.6 * Math.exp(-t * 18);
        }
      }
      if (b % 2 === 1) {
        const at = Math.floor((t0 + b * beat) * RATE);
        for (let i = 0; i < RATE * 0.18 && at + i < n; i++) out[at + i] += noise() * 0.42 * Math.exp((-i / RATE) * 16);
      }
      for (let h = 0; h < 4; h++) {
        const at = Math.floor((t0 + (b + h / 4) * beat) * RATE);
        for (let i = 0; i < RATE * 0.025 && at + i < n; i++) out[at + i] += noise() * 0.07 * Math.exp((-i / RATE) * 140);
      }
    }
  }
  return out;
})();
sounds.nightmare = nightmare;

// --- output ----------------------------------------------------------------------------------------

const header = ["// generated by tools/audio.ts; do not edit", "#pragma once", "#include <stdint.h>", "", `#define SOUND_RATE ${RATE}`, ""];
const source = ["// generated by tools/audio.ts; do not edit", '#include "sounds.h"', ""];
let total = 0;
for (const [name, samples] of Object.entries(sounds)) {
  // soft clip to 8 bits; sound channels need a length in whole words
  const length = Math.ceil(samples.length / 4) * 4;
  const bytes = new Int8Array(length);
  for (let i = 0; i < samples.length; i++) bytes[i] = Math.round(Math.tanh(samples[i] * 1.1) * 120);
  total += length;
  header.push(`extern const int8_t snd_${name}[${length}];`);
  const lines: string[] = [];
  for (let i = 0; i < length; i += 32) lines.push(`  ${Array.from(bytes.subarray(i, i + 32)).join(",")},`);
  source.push(`const int8_t snd_${name}[${length}] __attribute__((aligned(4))) = {`, ...lines, "};", "");
}
writeFileSync(join(gen, "sounds.h"), `${header.join("\n")}\n`);
writeFileSync(join(gen, "sounds.c"), `${source.join("\n")}\n`);

// a wav of the music for listening on the host
const wav = Buffer.alloc(44 + music.length * 2);
wav.write("RIFF", 0);
wav.writeUInt32LE(36 + music.length * 2, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE * 2, 28);
wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);
wav.write("data", 36);
wav.writeUInt32LE(music.length * 2, 40);
music.forEach((v, i) => wav.writeInt16LE(Math.round(Math.tanh(v * 1.1) * 30000), 44 + i * 2));
writeFileSync(join(gen, "music.wav"), wav);

console.log(`audio: ${Object.keys(sounds).length} sounds, ${(total / 1024).toFixed(0)} KiB`);
