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
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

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
