// each monster's cry, worked out from what it is: its first type picks the instrument, its strength how low
// and long it is, and its line a few notes of the town's tune, so a line's cries are one voice growing up.
import { MONSTERS } from "../../data/monsters.ts";
import type { Type } from "../../data/types.ts";
import { type Note, notes, RATE, type Short, soft, together } from "./mix.ts";
import { STINGS } from "./stings.ts";
import { VOICES, type Voice, type VoiceName } from "./voices.ts";

/** steps of the town's scale (d minor pentatonic), in semitones from its middle */
const SCALE = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12];

function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}

/** a held voice following a bending pitch, with a soft start and end and a slow wobble */
function called(name: VoiceName, seconds: number, pitch: (u: number) => number, wobble = 0, speed = 7): Float32Array {
  const voice: Voice = VOICES[name];
  const out = new Float32Array(Math.round(seconds * RATE));
  let from = 0;
  for (let i = 0; i < out.length; i++) {
    const u = i / out.length;
    const at = pitch(u) + wobble * Math.sin((i / RATE) * Math.PI * 2 * speed);
    from = (from + (voice.rate / RATE) * 2 ** ((at - voice.root) / 12)) % (voice.data.length - 1);
    const whole = Math.floor(from);
    const value = voice.data[whole] + (voice.data[whole + 1] - voice.data[whole]) * (from - whole);
    out[i] = value * Math.min(1, u * 9) * Math.min(1, (1 - u) * 2.6);
  }
  return out;
}

/** a pitch gliding through its notes, easing between them */
const through = (tune: number[]) => (u: number) => {
  const at = Math.min(tune.length - 1.001, u * (tune.length - 1));
  const i = Math.floor(at);
  const t = at - i;
  const eased = t * t * (3 - 2 * t);
  return tune[i] + (tune[i + 1] - tune[i]) * eased;
};

/** a struck voice, one note after another */
const struck = (name: VoiceName, tune: number[], seconds: number, gain = 1): Note[] =>
  tune.map((midi, i): Note => [name, midi, (seconds * 0.6 * i) / tune.length, gain * (1 - i * 0.1)]);

const BY_TYPE: Record<Type, (tune: number[], seconds: number) => Float32Array> = {
  normal: (tune, s) => called("reed", s, through(tune), 0.15),
  fire: (tune, s) =>
    together([called("reed", s, through(tune), 0.4, 15), 1], [soft(s, 0.35, (t) => Math.exp(-t * 5)), 1.4]),
  water: (tune, s) => called("breath", s, through(tune.map((m) => m - 5)), 0.5, 9),
  grass: (tune, s) => together([notes(s, struck("pluck", tune, s)), 1], [called("breath", s, through(tune)), 0.25]),
  electric: (tune, s) =>
    together(
      [called("hum", s, through(tune), 0.3, 22), 1],
      [
        notes(
          s,
          struck(
            "box",
            tune.map((m) => m + 12),
            s * 0.5,
          ),
        ),
        0.5,
      ],
    ),
  ground: (tune, s) =>
    together([called("whale", s, through(tune.map((m) => m - 5)), 0.2), 1], [notes(s, [["drum", 55, 0, 1]]), 0.6]),
  rock: (tune, s) =>
    together([notes(s, struck("knock", tune, s)), 0.8], [called("whale", s, through(tune.map((m) => m - 7))), 0.7]),
  flying: (tune, s) => called("breath", s, through(tune.map((m) => m + 2)), 0.9, 12),
  bug: (tune, s) =>
    notes(
      s,
      struck(
        "box",
        [...tune, ...tune].map((m) => m + 10),
        s,
        0.9,
      ),
    ),
  poison: (tune, s) => called("reed", s, through(tune.map((m) => m - 3)), 1.1, 5),
  ghost: (tune, s) => called("murmur", s, through(tune), 0.4, 4),
  dark: (tune, s) => called("whale", s, through(tune), 0.3, 5),
};

/** takes the edge off the top, and brings every cry to the same loudness */
function settle(data: Float32Array): Short {
  let a = 0;
  let b = 0;
  const out = data.map((v) => {
    a += (v - a) * 0.5;
    b += (a - b) * 0.5;
    return b;
  });
  let most = 0;
  let sum = 0;
  for (const v of out) {
    most = Math.max(most, Math.abs(v));
    sum += v * v;
  }
  return { data: out, peak: Math.min(0.6, (0.1 * most) / Math.sqrt(sum / out.length)) };
}

// the ones there's only one of
const SPECIAL: Record<string, Float32Array> = {
  lensgeist: notes(1.5, [
    ["box", 98, 0, 0.7],
    ["box", 99, 0.12, 0.7],
    ["box", 93, 0.3, 0.9],
    ["breath", 74, 0, 0.4, 1.4],
  ]),
  deadair: together(
    [called("hum", 1.2, through([57, 57, 52, 45]), 0.2, 3), 1],
    [soft(1.2, 0.5, (t) => (Math.sin(t * 40) > 0.2 ? 0.7 : 0.1) * Math.exp(-t * 2)), 1.2],
  ),
  rollcall: notes(1.6, [
    ["toll", 69, 0, 1],
    ["toll", 69, 0.28, 0.8],
    ["murmur", 74, 0.1, 0.25, 1.2],
  ]),
  psalmon: together(
    [called("reed", 1.5, through([62, 69, 69]), 0.1), 1],
    [called("breath", 1.5, through([74, 81, 81]), 0.3), 0.5],
  ),
  hagstone: together(
    [
      notes(1.6, [
        ["toll", 45, 0, 1],
        ["knock", 45, 0, 0.6],
      ]),
      1,
    ],
    [called("whale", 1.6, through([45, 43, 38])), 0.5],
  ),
  // still the same call, from much further away
  deepcaller: STINGS.roar.data,
};

export const CRIES: Record<string, Short> = {};
{
  // whose line each is, from the first of it
  const first: Record<string, string> = {};
  for (const [id, m] of Object.entries(MONSTERS)) {
    first[id] ??= id;
    if (m.evolves) first[m.evolves.into] = first[id];
  }
  for (const [id, m] of Object.entries(MONSTERS)) {
    if (SPECIAL[id]) {
      CRIES[id] = settle(SPECIAL[id]);
      continue;
    }
    const strength = Math.min(1, Math.max(0, (m.base.reduce((a, b) => a + b) - 240) / 300));
    const seed = hash(first[id]);
    const start = 3 + (seed % 5);
    const tune = [0, (seed >> 4) % 5, (seed >> 8) % 5, (seed >> 12) % 5].map((move, i) => {
      const step = i ? move - 2 : 0;
      return SCALE[Math.min(SCALE.length - 1, Math.max(0, start + step * (1 + (i % 2))))];
    });
    // a tune that never moves isn't a cry
    if (new Set(tune).size === 1) tune[1] += 5;
    const middle = 76 - strength * 24 + ((seed >> 16) % 5) - 2;
    const seconds = 0.42 + strength * 0.5;
    CRIES[id] = settle(
      BY_TYPE[m.types[0]](
        tune.slice(0, strength > 0.45 ? 4 : 3).map((n) => middle + n),
        seconds,
      ),
    );
  }
}
