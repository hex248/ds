// lays the soundtrack's instruments out as short sounds, for the stings, the effects and the cries.
// 16 khz, mono.
import { VOICES, type Voice, type VoiceName } from "./voices.ts";

/** a sound, and how loud it peaks (0 to 1) */
export interface Short {
  data: Float32Array;
  peak: number;
}

export const RATE = 16000;
export type Note = [voice: VoiceName, midi: number, at: number, gain: number, seconds?: number];

/** lays notes over each other; held ones swell in and out over their length */
export function notes(seconds: number, list: Note[], swell = 0): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const [name, midi, at, gain, length] of list) {
    const voice: Voice = VOICES[name];
    const step = (voice.rate / RATE) * 2 ** ((midi - voice.root) / 12);
    const start = Math.round(at * RATE);
    const count = length ? Math.round(length * RATE) : Math.floor((voice.data.length - 1) / step);
    for (let i = 0; i < count && start + i < out.length; i++) {
      let from = i * step;
      if (voice.loop !== undefined) from %= voice.data.length - 1;
      else if (from >= voice.data.length - 1) break;
      const whole = Math.floor(from);
      const value = voice.data[whole] + (voice.data[whole + 1] - voice.data[whole]) * (from - whole);
      const t = i / count;
      const shape = length ? (swell ? t ** swell : Math.min(1, t * 8)) * Math.min(1, (1 - t) * 12) : 1;
      out[start + i] += value * gain * shape;
    }
  }
  return out;
}

export function shaped(seconds: number, at: (t: number, random: () => number) => number): Float32Array {
  let s = 99;
  const random = () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x3fffffff - 1;
  };
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) out[i] = at(i / RATE, random);
  return out;
}

/** noise with its top and bottom taken off by soft filters: `low` lets less through the smaller it is */
export function soft(seconds: number, low: number, shape: (t: number) => number): Float32Array {
  let a = 0;
  let b = 0;
  let floor = 0;
  return shaped(seconds, (t, random) => {
    a += (random() - a) * low;
    b += (a - b) * low;
    floor += (b - floor) * 0.02;
    return (b - floor) * shape(t);
  });
}

/** adds sounds together, each at its own level */
export function together(...parts: [Float32Array, number][]): Float32Array {
  const out = new Float32Array(Math.max(...parts.map(([d]) => d.length)));
  for (const [data, gain] of parts) data.forEach((v, i) => (out[i] += v * gain));
  return out;
}

/** 8-bit samples as a wav, brought to its peak, its end faded so it can't click */
export function toWav({ data, peak }: Short): Buffer {
  const fade = Math.min(400, data.length >> 1);
  const value = (i: number) => data[i] * Math.min(1, (data.length - 1 - i) / fade);
  let most = 0;
  for (let i = 0; i < data.length; i++) most = Math.max(most, Math.abs(value(i)));
  const wav = Buffer.alloc(44 + data.length);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + data.length, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(data.length, 40);
  for (let i = 0; i < data.length; i++) wav.writeUInt8(Math.round(128 + ((value(i) * peak) / most) * 127), 44 + i);
  return wav;
}
