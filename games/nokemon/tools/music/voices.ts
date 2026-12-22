// the instruments, synthesised into small 8-bit samples for the gba's mixer. each is one note, played
// faster or slower for the others: held sounds loop, struck ones die away.

export interface Voice {
  /** -1 to 1 */
  data: Float32Array;
  /** samples a second when it sounds its root */
  rate: number;
  /** the midi note it was made at */
  root: number;
  /** where it loops from, to its end */
  loop?: number;
  /** ms: how a held note swells and falls away. struck ones have neither, and ring on */
  attack?: number;
  release?: number;
  vibrato?: { depth: number; speed: number };
  /** channels its notes take turns on, so one can ring over the next */
  lanes?: number;
}

const RATE = 16000;
const TAU = Math.PI * 2;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** repeatable noise */
function noise(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return (s / 0x3fffffff - 1) as number;
  };
}

function level(data: Float32Array, peak = 0.95) {
  let most = 0;
  for (const v of data) most = Math.max(most, Math.abs(v));
  return data.map((v) => (v * peak) / most);
}

type Partial = [harmonic: number, level: number];

/**
 * a held tone that loops cleanly: `cycles` whole cycles fit the loop, and each of the detuned copies fits
 * a whole number of its own, so nothing clicks at the seam
 */
function held(
  root: number,
  partials: Partial[],
  options: Omit<Voice, "data" | "rate" | "root"> & { copies?: number[]; cycles?: number; breath?: number },
): Voice {
  const { copies = [0], cycles = 64, breath = 0, ...rest } = options;
  const length = Math.round((RATE * cycles) / hz(root));
  const data = new Float32Array(length);
  copies.forEach((extra, copy) => {
    for (const [harmonic, amount] of partials) {
      const turns = (cycles + extra) * harmonic;
      if (turns / length > 0.45) continue;
      const phase = copy * 1.7 + harmonic * harmonic * 0.9;
      for (let i = 0; i < length; i++) data[i] += amount * Math.sin((TAU * turns * i) / length + phase);
    }
  });
  if (breath) {
    // a band of air: noise built from whole turns of the loop too
    const random = noise(91);
    for (let k = 0; k < 70; k++) {
      const turns = Math.round(cycles * (1.5 + (random() + 1) * 2.5));
      const phase = random() * TAU;
      for (let i = 0; i < length; i++) data[i] += (breath / 9) * Math.sin((TAU * turns * i) / length + phase);
    }
  }
  return { data: level(data), rate: (hz(root) * length) / cycles, root, loop: 0, ...rest };
}

/** a struck tone: partials at any ratio, each dying at its own rate (seconds to a tenth) */
function struck(
  root: number,
  seconds: number,
  partials: [ratio: number, level: number, dies: number][],
  options: { click?: number; lanes?: number; bend?: number } = {},
): Voice {
  const data = new Float32Array(Math.round(seconds * RATE));
  const random = noise(17);
  for (let i = 0; i < data.length; i++) {
    const t = i / RATE;
    for (const [ratio, amount, dies] of partials) {
      const f = hz(root) * ratio;
      if (f > RATE * 0.45) continue;
      data[i] += amount * 10 ** (-t / dies) * Math.sin(TAU * f * (t + (options.bend ?? 0) * Math.sin(t * 9)));
    }
    if (options.click) data[i] += options.click * random() * Math.exp(-t * 700);
    // no click at either end
    data[i] *= Math.min(1, i / 12) * Math.min(1, (data.length - i) / 400);
  }
  return { data: level(data), rate: RATE, root, lanes: options.lanes ?? 2 };
}

/** a drum or noise, always played at c4 */
function hit(seconds: number, at: (t: number, random: () => number) => number, seed = 5): Voice {
  const random = noise(seed);
  const data = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < data.length; i++) data[i] = at(i / RATE, random) * Math.min(1, (data.length - i) / 160);
  return { data: level(data), rate: RATE, root: 60 };
}

/** noise through a one-pole low pass and high pass, by how far each lets through (0 to 1) */
function coloured(low: number, high: number, shape: (t: number) => number) {
  let a = 0;
  let b = 0;
  return (t: number, random: () => number) => {
    a += (random() - a) * low;
    b += (a - b) * high;
    return (a - b) * shape(t);
  };
}

export const VOICES = {
  // a music box that's been wound too often: tines a little out with themselves
  box: struck(
    84,
    1.5,
    [
      [1, 1, 0.7],
      [1.004, 0.5, 0.6],
      [2.01, 0.25, 0.3],
      [5.42, 0.3, 0.08],
      [8.9, 0.14, 0.04],
    ],
    { click: 0.5, lanes: 3 },
  ),
  // a far off bell, low and unsure of its note
  toll: struck(
    50,
    3,
    [
      [1, 1, 1.7],
      [0.5, 0.5, 2.2],
      [1.19, 0.45, 1.1],
      [1.56, 0.3, 0.8],
      [2.02, 0.45, 0.7],
      [2.74, 0.2, 0.4],
      [4.1, 0.12, 0.2],
    ],
    { lanes: 2 },
  ),
  drone: held(
    38,
    [
      [1, 1],
      [2, 0.55],
      [3, 0.3],
      [4, 0.1],
      [5, 0.12],
      [7, 0.05],
    ],
    { copies: [0, 1, -1], cycles: 96, attack: 900, release: 1400 },
  ),
  // breath over the top of a bottle
  breath: held(
    62,
    [
      [1, 1],
      [2, 0.12],
      [3, 0.16],
    ],
    { breath: 0.9, cycles: 160, attack: 260, release: 500, vibrato: { depth: 3, speed: 4 } },
  ),
  // something very big, a long way down
  whale: held(
    50,
    [
      [1, 1],
      [2, 0.5],
      [3, 0.36],
      [4, 0.16],
      [5, 0.12],
      [6, 0.05],
    ],
    { copies: [0, 1], cycles: 80, attack: 420, release: 900, vibrato: { depth: 5, speed: 3 } },
  ),
  // a cluster of voices that can't agree
  murmur: held(
    57,
    [
      [1, 1],
      [2, 0.7],
      [3, 0.4],
      [4, 0.45],
      [5, 0.2],
      [8, 0.08],
    ],
    { copies: [0, 1, -2, 3], cycles: 128, attack: 700, release: 1100 },
  ),
  pluck: struck(
    50,
    0.7,
    [
      [1, 1, 0.32],
      [2, 0.7, 0.2],
      [3, 0.5, 0.13],
      [4, 0.3, 0.09],
      [5, 0.24, 0.07],
      [6, 0.14, 0.05],
    ],
    { click: 0.3 },
  ),
  static: hit(
    0.42,
    coloured(
      0.9,
      0.5,
      (t) => (Math.sin(t * 173) * Math.sin(t * 61) > 0.1 ? 0.9 : 0.16) * Math.min(1, t * 30) * Math.exp(-t * 4),
    ),
    23,
  ),
  crackle: hit(
    0.05,
    coloured(1, 0.8, (t) => Math.exp(-t * 160)),
    31,
  ),
  tick: hit(0.05, (t, random) => Math.sin(TAU * 2300 * t) * Math.exp(-t * 170) + random() * 0.4 * Math.exp(-t * 500)),
  heart: hit(0.36, (t) => Math.sin(TAU * (46 * t + 1.6 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 12)),
  // a harmonium with a slow leak, in a cold room
  reed: held(
    57,
    [
      [1, 1],
      [2, 0.62],
      [3, 0.5],
      [4, 0.2],
      [5, 0.24],
      [6, 0.12],
      [7, 0.1],
    ],
    { copies: [0, 1], cycles: 140, attack: 120, release: 260 },
  ),
  // the mains, through a wall
  hum: held(
    40,
    [
      [1, 0.5],
      [2, 1],
      [4, 0.42],
      [6, 0.3],
      [8, 0.12],
      [10, 0.16],
      [14, 0.08],
    ],
    { copies: [0, 1], cycles: 90, attack: 600, release: 700 },
  ),
  // a wave coming in and drawing back over shingle
  surf: hit(
    3.4,
    coloured(0.22, 0.02, (t) => Math.sin(Math.min(1, t / 3.4) ** 0.6 * Math.PI) ** 2),
    41,
  ),
  wind: hit(
    3.8,
    coloured(0.09, 0.012, (t) => Math.sin((t / 3.8) * Math.PI) ** 2 * (0.7 + 0.3 * Math.sin(t * 5))),
    67,
  ),
  knock: hit(0.12, (t) => (Math.sin(TAU * 310 * t) + 0.5 * Math.sin(TAU * 742 * t)) * Math.exp(-t * 46)),
  drum: hit(
    0.3,
    (t, random) =>
      Math.sin(TAU * (78 * t + 0.9 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 14) +
      random() * 0.12 * Math.exp(-t * 60),
  ),
} satisfies Record<string, Voice>;

export type VoiceName = keyof typeof VOICES;
