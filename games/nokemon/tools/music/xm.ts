// writes a compiled song (games/shared/tools/music) as a fasttracker 2 module, which butano's maxmod
// plays on the gba. twelve rows a beat, so sixteenths and triplets both land on a row.
import { type Compiled, TICKS_PER_BEAT } from "../../../shared/tools/music/compile.ts";
import type { Song } from "../../../shared/tools/music/format.ts";
import { VOICES, type Voice, type VoiceName } from "./voices.ts";

const ROWS_PER_BEAT = 12;
const TICKS_PER_ROW = TICKS_PER_BEAT / ROWS_PER_BEAT;
/** four bars: a module's pattern can't be longer than 256 rows */
const MAX_ROWS = ROWS_PER_BEAT * 16;
/** what butano mixes at once for music (BN_CFG_AUDIO_MAX_MUSIC_CHANNELS) */
const MAX_CHANNELS = 16;
const NOTE_OFF = 97;
const MIDDLE_C_RATE = 8363;

interface Cell {
  note?: number;
  instrument?: number;
  volume?: number;
  effect?: [number, number];
}

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

export function toXm(song: Song, c: Compiled): { bytes: Uint8Array; channels: number; samples: number } {
  const names = Object.keys(song.instruments) as VoiceName[];
  const voices = names.map((name) => {
    const voice: Voice | undefined = VOICES[name];
    if (!voice) throw new Error(`${song.name}: no voice "${name}"`);
    return voice;
  });
  const rows = c.lengthTicks / TICKS_PER_ROW;
  // ticks come faster than the tempo where they can, so envelopes and slides are smoother
  const hurry = song.bpm * 2 <= 255 ? 2 : 1;
  const speed = 2 * hurry;
  const tickMs = 2500 / (song.bpm * hurry);

  // --- lay the notes out on the module's channels: a chord takes several, and struck notes take turns
  const lines: Cell[][] = [];
  const pans: number[] = [];
  const line = (pan: number) => {
    lines.push(Array.from({ length: rows }, () => ({})));
    pans.push(pan);
    return lines.length - 1;
  };
  const channelNames = Object.keys(song.channels);
  channelNames.forEach((name, index) => {
    const events = c.events.filter((e) => e.channel === index);
    if (!events.length) return;
    const channel = song.channels[name];
    const main = song.instruments[channel.instrument];
    const byTick = Map.groupBy(events, (e) => e.tick);
    const width = Math.max(...[...byTick.values()].map((es) => es.length));
    const lanes = channel.kit || width > 1 ? width : (VOICES[channel.instrument as VoiceName].lanes ?? 1);
    // the echo is the channel again, later and quieter
    const echo =
      main.delay && song.fx?.delay ? { rows: Math.round(song.fx.delay.time * ROWS_PER_BEAT), level: main.delay } : null;
    const place = (late: number, level: number, pan: number) => {
      const at = Array.from({ length: lanes }, () => line(pan));
      let turn = 0;
      for (const [tick, together] of byTick) {
        together.forEach((e, i) => {
          const lane = lines[at[width > 1 ? i : turn++ % lanes]];
          const voice = voices[e.instrument];
          const instrument = song.instruments[names[e.instrument]];
          const row = (tick / TICKS_PER_ROW + late) | 0;
          if (row >= rows) return;
          const volume = clamp(
            Math.round((e.velocity / 127) * (instrument.gain ?? 0.5) * (song.gain ?? 1) * level * 64),
            1,
            64,
          );
          const length = Math.max(1, Math.round(e.length / TICKS_PER_ROW));
          const note = channel.kit ? 60 : e.note;
          const cell: Cell = { note: note - 11, instrument: e.instrument + 1, volume };
          if (e.glide) {
            // slides there from the note before, without striking again
            for (let r = row; r < Math.min(row + length, rows); r++) lane[r].effect = [3, 10];
            lane[row] = { ...cell, effect: [3, 10] };
          } else lane[row] = cell;
          if (voice.loop === undefined) return;
          const end = row + length;
          if (end < rows && lane[end].note === undefined) lane[end] = { note: NOTE_OFF };
          if (voice.vibrato && !e.glide && length >= 6)
            for (let r = row + 4; r < Math.min(end, rows); r++)
              if (lane[r].note === undefined) lane[r].effect = [4, (voice.vibrato.speed << 4) | voice.vibrato.depth];
        });
      }
    };
    const pan = main.pan ?? 0;
    place(0, 1, pan);
    if (echo) place(echo.rows, echo.level, clamp(-pan || 0.4, -1, 1));
  });
  // a held note still sounding when the song comes round is let go by the first row
  if (lines.length > MAX_CHANNELS) throw new Error(`${song.name}: ${lines.length} channels, more than ${MAX_CHANNELS}`);
  if (lines.length % 2) line(0);

  // --- cut it into patterns, with one starting where the loop does
  const loopRow = c.loopTick / TICKS_PER_ROW;
  const cuts: number[] = [];
  for (let at = 0; at < rows; ) {
    cuts.push(at);
    at = Math.min(at + MAX_ROWS, rows, at < loopRow ? loopRow : rows);
  }
  const loopPattern = Math.max(0, cuts.indexOf(loopRow));

  const out: number[] = [];
  const u8 = (...v: number[]) => out.push(...v.map((x) => x & 0xff));
  const u16 = (v: number) => u8(v, v >> 8);
  const u32 = (v: number) => u8(v, v >> 8, v >> 16, v >> 24);
  const text = (s: string, n: number) => u8(...Array.from({ length: n }, (_, i) => s.charCodeAt(i) || 0));

  text("Extended Module: ", 17);
  text(song.name, 20);
  u8(0x1a);
  text("nokemon", 20);
  u16(0x0104);
  u32(276);
  u16(cuts.length);
  u16(loopPattern);
  u16(lines.length);
  u16(cuts.length);
  u16(names.length);
  u16(1);
  u16(speed);
  u16(song.bpm * hurry);
  for (let i = 0; i < 256; i++) u8(i < cuts.length ? i : 0);

  cuts.forEach((from, index) => {
    const to = cuts[index + 1] ?? rows;
    const body: number[] = [];
    for (let row = from; row < to; row++)
      lines.forEach((lane, channel) => {
        const cell = { ...lane[row] };
        // each channel's place in the stereo field, set once at its first row
        if (row === from && !cell.effect) cell.effect = [8, clamp(Math.round(128 + pans[channel] * 100), 0, 255)];
        // round again from the loop, or stop
        if (row === rows - 1 && channel === lines.length - 1) cell.effect = c.loops ? [0xb, loopPattern] : [0xf, 0];
        let mask = 0x80;
        const bytes: number[] = [];
        if (cell.note !== undefined) (mask |= 1), bytes.push(cell.note);
        if (cell.instrument !== undefined) (mask |= 2), bytes.push(cell.instrument);
        if (cell.volume !== undefined) (mask |= 4), bytes.push(0x10 + cell.volume);
        if (cell.effect) (mask |= 24), bytes.push(cell.effect[0], cell.effect[1]);
        body.push(mask, ...bytes);
      });
    u32(9);
    u8(0);
    u16(to - from);
    u16(body.length);
    for (const b of body) out.push(b);
  });

  let samples = 0;
  names.forEach((name, i) => {
    const voice = voices[i];
    const looped = voice.loop !== undefined;
    const envelope = looped && (voice.attack ?? 0) > 0;
    const rise = Math.max(1, Math.round((voice.attack ?? 0) / tickMs));
    u32(263);
    text(name, 22);
    u8(0);
    u16(1);
    u32(40);
    for (let n = 0; n < 96; n++) u8(0);
    // the volume envelope: up over the attack, then held there until the note's let go
    const points = envelope
      ? [
          [0, 6],
          [rise, 64],
          [rise + 1, 64],
        ]
      : [
          [0, 64],
          [1, 64],
          [2, 64],
        ];
    for (let p = 0; p < 12; p++) {
      u16(points[p]?.[0] ?? 0);
      u16(points[p]?.[1] ?? 0);
    }
    for (let p = 0; p < 24; p++) u16(0);
    u8(points.length, 0, 1, 0, 0, 0, 0, 0);
    u8(looped ? 3 : 0, 0);
    u8(0, 0, 0, 0);
    // how fast it fades once let go: 65536 is full, taken off this much a tick
    u16(looped ? clamp(Math.round(32768 / Math.max(1, (voice.release ?? 60) / tickMs)), 16, 4095) : 0);
    u16(0);
    for (let p = 0; p < 20; p++) u8(0);

    const n = voice.data.length;
    samples += n;
    const pitch = 12 * Math.log2(voice.rate / MIDDLE_C_RATE) + 60 - voice.root;
    const relative = Math.round(pitch);
    u32(n);
    u32(voice.loop ?? 0);
    u32(looped ? n - (voice.loop ?? 0) : 0);
    u8(
      64,
      Math.round((pitch - relative) * 128),
      looped ? 1 : 0,
      clamp(Math.round(128 + (song.instruments[name].pan ?? 0) * 100), 0, 255),
      relative,
      0,
    );
    text(name, 22);
    let last = 0;
    for (const v of voice.data) {
      const now = Math.round(v * 127);
      out.push((now - last) & 0xff);
      last = now;
    }
  });
  return { bytes: Uint8Array.from(out), channels: lines.length, samples };
}
