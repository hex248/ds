/// <reference lib="webworker" />
/**
 * Runs a native game: one written for this site's 3DS XL rather than a DS
 * ROM, built as standalone WebAssembly (see games/sweet-slasher/source/core.h
 * for the functions it exports). Speaks the same protocol as worker.ts, so the
 * rest of the site treats it like any other cartridge.
 */
import {
  type FromWorker,
  frameSize,
  type GameEvent,
  type ScreenLayout,
  type TouchInput,
  type ToWorker,
} from "./protocol";

interface NativeGame {
  memory: WebAssembly.Memory;
  _initialize(): void;
  ss_init(sampleRate: number): void;
  ss_save_buffer(): number;
  ss_boot(): void;
  ss_frame(keys: number, touching: number, x: number, y: number): void;
  ss_audio(frames: number): number;
  ss_audio_buffer(): number;
  ss_save_changed(): number;
  ss_save_size(): number;
  ss_save_sync(): void;
  ss_reset(): void;
  ss_state_save(): number;
  ss_state_buffer(): number;
  ss_state_load(size: number): number;
  ss_screens_pointer(): number;
  ss_event(): number;
  ss_skip_to_win(): void;
}

/** The game's event codes (SS_EVENT_*), as the site names them. */
const EVENTS: Record<number, GameEvent> = { 1: "finished", 2: "dread" };

/** The 3DS XL's screens. */
const LAYOUT: ScreenLayout = { top: { width: 400, height: 240 }, bottom: { width: 320, height: 240 } };
const FRAME = frameSize(LAYOUT);
const FPS = 60;
const FRAME_MS = 1000 / FPS;
/** Most frames run to catch up after a stall, before the clock is reset. */
const MAX_CATCH_UP = 4;

const scope = self as unknown as DedicatedWorkerGlobalScope;

let game: NativeGame | null = null;
let sampleRate = 48000;
/** Audio frames owed but not yet mixed, carried between video frames. */
let audioDebt = 0;
let running = false;
let paused = false;
let keys = 0;
let touch: TouchInput = null;
let nextFrameAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function post(message: FromWorker, transfer: Transferable[] = []) {
  scope.postMessage(message, transfer);
}

function bytes(pointer: number, length: number) {
  return new Uint8Array((game as NativeGame).memory.buffer, pointer, length);
}

async function load(program: ArrayBuffer, save: ArrayBuffer | null) {
  try {
    const { instance } = await WebAssembly.instantiate(program, {});
    game = instance.exports as unknown as NativeGame;
  } catch {
    post({ type: "error", code: 0 });
    return;
  }
  game._initialize();
  game.ss_init(sampleRate);
  if (save) {
    // an older save may be shorter than the current one; the game reads what it can
    const size = game.ss_save_size();
    bytes(game.ss_save_buffer(), size).set(new Uint8Array(save).subarray(0, size));
  }
  game.ss_boot();
  running = true;
  nextFrameAt = performance.now();
  post({ type: "loaded", layout: LAYOUT });
  schedule();
}

/** Runs one frame and returns the audio it made, as interleaved float stereo. */
function runFrame(): Float32Array {
  const g = game as NativeGame;
  g.ss_frame(keys, touch ? 1 : 0, touch?.x ?? 0, touch?.y ?? 0);
  if (g.ss_save_changed()) postSave();
  const event = EVENTS[g.ss_event()];
  if (event) post({ type: "event", event });
  audioDebt += sampleRate / FPS;
  const count = g.ss_audio(Math.floor(audioDebt));
  audioDebt -= count;
  const samples = new Int16Array(g.memory.buffer, g.ss_audio_buffer(), count * 2);
  const out = new Float32Array(count * 2);
  for (let i = 0; i < out.length; i++) out[i] = samples[i] / 32768;
  return out;
}

function postSave() {
  const g = game as NativeGame;
  const data = bytes(g.ss_save_buffer(), g.ss_save_size()).slice().buffer;
  post({ type: "save", data }, [data]);
}

function tick() {
  if (!running || paused) return;
  const now = performance.now();
  const audio: Float32Array[] = [];
  while (now >= nextFrameAt && audio.length < MAX_CATCH_UP) {
    audio.push(runFrame());
    nextFrameAt += FRAME_MS;
  }
  // after a long stall (a hidden tab, a debugger), drop the backlog
  if (now - nextFrameAt > FRAME_MS * MAX_CATCH_UP) nextFrameAt = now + FRAME_MS;

  if (audio.length > 0) {
    const g = game as NativeGame;
    const pixels = bytes(g.ss_screens_pointer(), FRAME.width * FRAME.height * 4).slice().buffer;
    const joined = new Float32Array(audio.reduce((total, part) => total + part.length, 0));
    let offset = 0;
    for (const part of audio) {
      joined.set(part, offset);
      offset += part.length;
    }
    post({ type: "frame", pixels, audio: joined.buffer }, [pixels, joined.buffer]);
  }
  schedule();
}

/** One pending tick at a time, so pausing and resuming never doubles the loop. */
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(tick, Math.max(0, nextFrameAt - performance.now()));
}

function saveState(id: number) {
  const g = game as NativeGame;
  const size = g.ss_state_save();
  const data = bytes(g.ss_state_buffer(), size).slice().buffer;
  post({ type: "state-saved", id, data }, [data]);
}

function loadState(id: number, data: ArrayBuffer) {
  const g = game as NativeGame;
  // the state buffer holds exactly one state; anything else isn't one of ours
  const size = g.ss_state_save();
  const ok = data.byteLength === size;
  if (ok) bytes(g.ss_state_buffer(), size).set(new Uint8Array(data));
  post({ type: "state-loaded", id, ok: ok && g.ss_state_load(size) === 0 });
}

scope.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  switch (message.type) {
    case "init":
      sampleRate = message.sampleRate;
      post({ type: "ready" });
      break;
    case "load":
      void load(message.rom, message.save);
      break;
    case "input":
      keys = message.keys;
      touch = message.touch;
      break;
    case "pause":
      paused = message.paused;
      if (!paused && running) {
        nextFrameAt = performance.now();
        schedule();
      }
      break;
    case "reset":
      game?.ss_reset();
      break;
    case "skip-win":
      game?.ss_skip_to_win();
      break;
    case "state-save":
      saveState(message.id);
      break;
    case "state-load":
      loadState(message.id, message.data);
      break;
    case "flush":
      // the candydex counts up during a run; bring the save up to date before the game stops
      if (game) {
        game.ss_save_sync();
        if (game.ss_save_changed()) postSave();
      }
      post({ type: "flushed", id: message.id });
      break;
  }
};
