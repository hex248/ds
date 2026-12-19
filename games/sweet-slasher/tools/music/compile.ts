// turns a song's text into the synth's events, and checks it the way a
// musician would read a score: bar lengths, key, range, leaps, chord tones on
// the beat, repetition and the loop's seam.

import { CHORDS, type Channel, type Instrument, type OrderEntry, type Song } from "./format.ts";

export const TICKS_PER_BEAT = 48;
const BEATS_PER_BAR = 4;
const TICKS_PER_BAR = TICKS_PER_BEAT * BEATS_PER_BAR;
const GRIDS = [4, 8, 12, 16, 24, 32];
const VELOCITY = { normal: 96, accent: 127, ghost: 60 };

export interface Event {
  tick: number;
  length: number;
  channel: number;
  instrument: number;
  note: number;
  velocity: number;
  arp: number;
  glide: boolean;
}

export interface Compiled {
  song: Song;
  instruments: Instrument[];
  events: Event[];
  arps: number[][];
  polyChannels: number;
  lengthTicks: number;
  loopTick: number;
  loops: boolean;
  report: string[];
  warnings: string[];
}

interface Step {
  kind: "rest" | "tie" | "hit";
  notes: number[];
  instrument?: string;
  velocity: number;
  glide: boolean;
  arp?: string;
}

/** a note that has been placed in time, for the checks */
interface Placed {
  channel: string;
  tick: number;
  length: number;
  notes: number[];
  /** bar number across the whole song, from 0 */
  bar: number;
}

const PITCH_CLASSES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const NAMES = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "ab", "a", "bb", "b"];

export function noteNumber(name: string): number {
  const m = /^([a-g])(#|b)?(-?\d)$/.exec(name.toLowerCase());
  if (!m) throw new Error(`"${name}" isn't a note`);
  return 12 * (Number(m[3]) + 1) + PITCH_CLASSES[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

export function noteName(n: number) {
  return `${NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
}

const MODES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  "harmonic minor": [0, 2, 3, 5, 7, 8, 11],
};

function scale(key: string): Set<number> {
  const m = /^([a-g])(#|b)?\s+(.+)$/.exec(key.toLowerCase().trim());
  if (!m || !MODES[m[3]])
    throw new Error(`key "${key}" should look like "c major" or "d phrygian" (${Object.keys(MODES).join(", ")})`);
  const tonic = PITCH_CLASSES[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return new Set(MODES[m[3]].map((i) => (tonic + i + 12) % 12));
}

const CHORD_QUALITIES: Record<string, number[]> = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  "5": [0, 7],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  m7b5: [0, 3, 6, 10],
  add9: [0, 2, 4, 7],
};

/** a chord symbol's pitch classes, or null for no chord ("n.c.", ".") */
function chordTones(symbol: string): Set<number> | null {
  if (symbol === "." || symbol.toLowerCase() === "n.c.") return null;
  const m = /^([A-G])(#|b)?([a-z0-9]*)(?:\/[A-G][#b]?)?$/.exec(symbol);
  if (!m || !(m[3] in CHORD_QUALITIES)) throw new Error(`"${symbol}" isn't a chord symbol`);
  const root = PITCH_CLASSES[m[1].toLowerCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return new Set(CHORD_QUALITIES[m[3]].map((i) => (root + i + 12) % 12));
}

function parseToken(token: string, channel: Channel, where: string): Step[] {
  if (token === ".") return [{ kind: "rest", notes: [], velocity: 0, glide: false }];
  if (token === "-") return [{ kind: "tie", notes: [], velocity: 0, glide: false }];
  const m = /^(~)?([!?])?([a-z0-9#+]+?)(?::([a-z0-9]+))?(?:\*(\d+))?$/i.exec(token);
  if (!m) throw new Error(`${where}: can't read "${token}"`);
  const [, glide, mark, body, arp, times] = m;
  const velocity = mark === "!" ? VELOCITY.accent : mark === "?" ? VELOCITY.ghost : VELOCITY.normal;
  const step: Step = { kind: "hit", notes: [], velocity, glide: !!glide, arp };
  if (channel.kit) {
    const instrument = channel.kit[body];
    if (!instrument) throw new Error(`${where}: "${body}" isn't in the kit (${Object.keys(channel.kit).join(" ")})`);
    step.instrument = instrument;
  } else {
    step.notes = body.split("+").map((n) => {
      try {
        return noteNumber(n);
      } catch {
        throw new Error(`${where}: "${n}" isn't a note`);
      }
    });
  }
  const steps = [step];
  for (let i = 1; i < Number(times ?? 1); i++) steps.push({ kind: "tie", notes: [], velocity: 0, glide: false });
  return steps;
}

/** a line's steps, bar by bar, and how many ticks each step lasts */
function parseLine(text: string, channel: Channel, where: string) {
  let body = text.trim();
  let grid = 16;
  const g = /^(\d+):\s*/.exec(body);
  if (g) {
    grid = Number(g[1]);
    if (!GRIDS.includes(grid)) throw new Error(`${where}: grid ${grid} should be one of ${GRIDS.join(", ")}`);
    body = body.slice(g[0].length);
  }
  const perBar = (grid * BEATS_PER_BAR) / 4;
  const bars: Step[][] = [];
  const texts: string[] = [];
  body.split("|").forEach((barText, i) => {
    const trimmed = barText.trim();
    if (trimmed === "%") {
      if (!bars.length) throw new Error(`${where}: % needs a bar before it`);
      bars.push(bars[bars.length - 1]);
      texts.push(texts[texts.length - 1]);
      return;
    }
    const steps = trimmed
      .split(/\s+/)
      .filter(Boolean)
      .flatMap((t) => parseToken(t, channel, `${where} bar ${i + 1}`));
    if (steps.length !== perBar)
      throw new Error(
        `${where} bar ${i + 1}: ${steps.length} steps, a bar of ${grid}ths needs ${perBar} ("${trimmed}")`,
      );
    bars.push(steps);
    texts.push(trimmed);
  });
  return { bars, texts, ticksPerStep: TICKS_PER_BAR / perBar };
}

function swung(tick: number, swing: number) {
  // odd 16ths fall late, by up to a third of a 16th
  const within = tick % (TICKS_PER_BEAT / 2);
  return within === TICKS_PER_BEAT / 4 ? tick + Math.round(swing * (TICKS_PER_BEAT / 12)) : tick;
}

export function compile(song: Song): Compiled {
  const warnings: string[] = [];
  const instrumentNames = Object.keys(song.instruments);
  const channelNames = Object.keys(song.channels);
  if (channelNames.length > 16) throw new Error(`${song.name}: at most 16 channels`);
  for (const [name, channel] of Object.entries(song.channels)) {
    for (const i of channel.kit ? Object.values(channel.kit) : [channel.instrument]) {
      if (!song.instruments[i]) throw new Error(`${song.name}: channel ${name} uses "${i}", which isn't an instrument`);
    }
  }
  const chordBook = { ...CHORDS, ...song.chords };
  const arps: number[][] = [[0, 0, 0, 0]];
  const arpIndex = new Map<string, number>();
  const arpFor = (name: string | undefined, where: string) => {
    if (!name) return 0;
    const offsets = chordBook[name];
    if (!offsets) throw new Error(`${where}: no chord "${name}"`);
    if (offsets.length > 4) throw new Error(`${where}: chord "${name}" has more than four notes`);
    if (!arpIndex.has(name)) {
      arpIndex.set(name, arps.length);
      arps.push([...offsets, 0, 0, 0, 0].slice(0, 4));
    }
    return arpIndex.get(name) as number;
  };

  const events: Event[] = [];
  const placed: Placed[] = [];
  const barSignatures = new Map<string, string[]>();
  const chordLine: (Set<number> | null)[] = [];
  const keyScale = scale(song.key);
  const order: OrderEntry[] = song.order.map((o) => (typeof o === "string" ? { pattern: o } : o));
  let tick = 0;
  let bar = 0;
  let loopTick = 0;

  order.forEach((entry, orderIndex) => {
    if (orderIndex === song.loopFrom) loopTick = tick;
    const pattern = song.patterns[entry.pattern];
    if (!pattern) throw new Error(`${song.name}: order names "${entry.pattern}", which isn't a pattern`);
    const transpose = entry.transpose ?? 0;
    let bars = -1;
    for (const [name, text] of Object.entries(pattern)) {
      if (name === "chords") continue;
      const channel = song.channels[name];
      if (!channel)
        throw new Error(`${song.name}: pattern ${entry.pattern} has a line for "${name}", which isn't a channel`);
      const where = `${song.name} ${entry.pattern}.${name}`;
      const line = parseLine(text, channel, where);
      if (bars >= 0 && line.bars.length !== bars)
        throw new Error(`${where}: ${line.bars.length} bars, other lines have ${bars}`);
      bars = line.bars.length;
      const c = channelNames.indexOf(name);
      const signatures = barSignatures.get(name) ?? [];
      line.texts.forEach((t) => {
        signatures.push(`${transpose}:${t}`);
      });
      barSignatures.set(name, signatures);

      const steps = line.bars.flat();
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        if (step.kind === "tie" && i === 0) throw new Error(`${where}: starts by holding a note that isn't there`);
        if (step.kind !== "hit") continue;
        let length = 1;
        while (i + length < steps.length && steps[i + length].kind === "tie") length++;
        const at = tick + i * line.ticksPerStep;
        const lengthTicks = length * line.ticksPerStep;
        const instrumentName = step.instrument ?? channel.instrument;
        const instrument = song.instruments[instrumentName];
        const notes = channel.kit
          ? [typeof instrument.note === "string" ? noteNumber(instrument.note) : (instrument.note ?? 60)]
          : step.notes.map((n) => n + transpose);
        for (const note of notes) {
          if (note < 0 || note > 127) throw new Error(`${where}: note ${note} is out of range`);
          events.push({
            tick: swung(at, song.swing ?? 0),
            length: lengthTicks,
            channel: c,
            instrument: instrumentNames.indexOf(instrumentName),
            note,
            velocity: step.velocity,
            arp: arpFor(step.arp, where),
            glide: step.glide,
          });
        }
        if (!channel.kit)
          placed.push({
            channel: name,
            tick: at,
            length: lengthTicks,
            notes,
            bar: bar + Math.floor((i * line.ticksPerStep) / TICKS_PER_BAR),
          });
      }
    }
    if (bars < 0) throw new Error(`${song.name}: pattern ${entry.pattern} is empty`);
    const chords = pattern.chords?.split("|").map((s) => s.trim());
    if (chords && chords.length !== bars)
      throw new Error(`${song.name} ${entry.pattern}.chords: ${chords.length} bars, the parts have ${bars}`);
    for (let b = 0; b < bars; b++) {
      const symbol = chords?.[b];
      const tones = symbol ? chordTones(symbol) : null;
      chordLine.push(tones ? new Set([...tones].map((pc) => (pc + transpose + 12) % 12)) : null);
    }
    tick += bars * TICKS_PER_BAR;
    bar += bars;
  });
  events.sort((a, b) => a.tick - b.tick || a.channel - b.channel);
  if (events.length > 65535) throw new Error(`${song.name}: too many events`);
  if (song.loopFrom !== undefined && (song.loopFrom < 0 || song.loopFrom >= order.length))
    throw new Error(`${song.name}: loopFrom is past the end of the order`);

  const polyChannels = channelNames.reduce((bits, name, i) => (song.channels[name].poly ? bits | (1 << i) : bits), 0);
  const seconds = (tick / TICKS_PER_BEAT) * (60 / song.bpm);
  const loops = song.loopFrom !== undefined;
  const report: string[] = [];
  report.push(
    `${song.name}: ${bar} bars at ${song.bpm} bpm, ${seconds.toFixed(1)} s, ${loops ? `loops from bar ${loopTick / TICKS_PER_BAR + 1}` : "plays once"}, ${events.length} events (${((events.length * 12) / 1024).toFixed(1)} KiB)`,
  );

  // --- checks, per channel --------------------------------------------------------------
  for (const name of channelNames) {
    const channel = song.channels[name];
    const signatures = barSignatures.get(name) ?? [];
    const unique = new Set(signatures).size;
    if (channel.kit) {
      report.push(`  ${name}: kit, ${unique} different bars of ${signatures.length}`);
      continue;
    }
    const mine = placed.filter((p) => p.channel === name);
    const all = mine.flatMap((p) => p.notes);
    if (!all.length) {
      report.push(`  ${name}: silent`);
      continue;
    }
    const outOfKey = mine.flatMap((p) =>
      p.notes.filter((n) => !keyScale.has(n % 12)).map((n) => `${p.bar + 1}:${noteName(n)}`),
    );
    const inKey = 1 - outOfKey.length / all.length;
    let line = `  ${name}: ${mine.length} notes, ${noteName(Math.min(...all))}..${noteName(Math.max(...all))}, ${(inKey * 100).toFixed(0)}% in key`;
    if (outOfKey.length) line += ` (outside: ${outOfKey.slice(0, 6).join(" ")}${outOfKey.length > 6 ? " ..." : ""})`;
    line += `, ${unique} different bars of ${signatures.length}`;
    if (channel.melodic) {
      const tops = mine.map((p) => Math.max(...p.notes));
      const moves = tops.slice(1).map((n, i) => Math.abs(n - tops[i]));
      const steps = moves.filter((m) => m <= 2).length;
      const leaps = moves.filter((m) => m > 7);
      line += `, ${moves.length ? ((steps / moves.length) * 100).toFixed(0) : 0}% steps, ${leaps.length} leaps over a fifth`;
      if (moves.length && Math.max(...moves) > 12)
        warnings.push(`${song.name} ${name}: a leap of ${Math.max(...moves)} semitones`);
      // chord tones on the beat, where the chords are written down
      const onBeat = mine.filter((p) => p.tick % TICKS_PER_BEAT === 0 && chordLine[p.bar]);
      if (onBeat.length) {
        const fits = onBeat.filter((p) => p.notes.some((n) => chordLine[p.bar]?.has(n % 12)));
        line += `, ${((fits.length / onBeat.length) * 100).toFixed(0)}% chord tones on the beat`;
      }
      const restBars = new Set(mine.map((p) => p.bar));
      const resting = bar - restBars.size;
      line += `, rests in ${resting} of ${bar} bars`;
    }
    report.push(line);
  }

  // --- the seam ---------------------------------------------------------------------------
  if (loops) {
    for (const name of channelNames.filter((n) => song.channels[n].melodic)) {
      const mine = placed.filter((p) => p.channel === name);
      const last = mine[mine.length - 1];
      // only a note right at the top of the loop follows on from the end
      const first = mine.find((p) => p.tick >= loopTick && p.tick < loopTick + TICKS_PER_BEAT);
      if (!last || !first) continue;
      const jump = Math.max(...first.notes) - Math.max(...last.notes);
      report.push(
        `  seam ${name}: ${noteName(Math.max(...last.notes))} -> ${noteName(Math.max(...first.notes))} (${jump >= 0 ? "+" : ""}${jump})`,
      );
      if (Math.abs(jump) > 12) warnings.push(`${song.name} ${name}: the loop jumps ${jump} semitones at the seam`);
      if (last.tick + last.length > tick) warnings.push(`${song.name} ${name}: a note runs past the end of the loop`);
    }
  }
  return {
    song,
    instruments: instrumentNames.map((n) => song.instruments[n]),
    events,
    arps,
    polyChannels,
    lengthTicks: tick,
    loopTick,
    loops,
    report,
    warnings,
  };
}
