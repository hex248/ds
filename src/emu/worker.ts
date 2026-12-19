/// <reference lib="webworker" />
/**
 * Runs the DeSmuME core (core/dist, built by core/build.sh) off the main
 * thread. Paces itself to the DS refresh rate and posts every frame with the
 * audio it produced.
 */
import createDesmume, { type DesmumeCore as Core } from "../../core/dist/desmume.js";
import { DS_LAYOUT, type FromWorker, frameSize, type TouchInput, type ToWorker } from "./protocol";

/** DS refresh rate, in frames per second. */
const DS_FPS = 59.8261;
const FRAME_MS = 1000 / DS_FPS;
/** Most frames run to catch up after a stall, before the clock is reset. */
const MAX_CATCH_UP = 4;
/** Stereo frames requested from the core per emulated frame; it returns what it has. */
const AUDIO_REQUEST = 4096;
/** Frames between checks of the battery save for changes. */
const SAVE_CHECK_FRAMES = 30;
/** Checks with no further writes before a changed save is posted. */
const SAVE_QUIET_CHECKS = 2;
const FRAME_BYTES = frameSize(DS_LAYOUT).width * frameSize(DS_LAYOUT).height * 4;

const scope = self as unknown as DedicatedWorkerGlobalScope;

let core: Core | null = null;
let running = false;
let paused = false;
let keys = 0;
let touch: TouchInput = null;
let nextFrameAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let framesSinceSaveCheck = 0;
let saveDirty = false;
let quietChecks = 0;

function post(message: FromWorker, transfer: Transferable[] = []) {
  scope.postMessage(message, transfer);
}

function copyOut(pointer: number, length: number): ArrayBuffer {
  return (core as Core).HEAPU8.slice(pointer, pointer + length).buffer;
}

function copyIn(pointer: number, data: ArrayBuffer) {
  (core as Core).HEAPU8.set(new Uint8Array(data), pointer);
}

async function init(sampleRate: number) {
  const loaded = await createDesmume();
  loaded._ds_init(sampleRate);
  core = loaded;
  post({ type: "ready" });
}

function load(rom: ArrayBuffer, save: ArrayBuffer | null) {
  const c = core as Core;
  copyIn(c._ds_rom_buffer(rom.byteLength), rom);
  if (save) copyIn(c._ds_save_buffer(save.byteLength), save);
  const result = c._ds_load_rom();
  if (result !== 0) {
    post({ type: "error", code: result });
    return;
  }
  c._ds_save_changed();
  running = true;
  nextFrameAt = performance.now();
  post({ type: "loaded", layout: DS_LAYOUT });
  schedule();
}

function readAudio(): ArrayBuffer | null {
  const c = core as Core;
  const count = c._ds_audio_fill(AUDIO_REQUEST);
  if (count <= 0) return null;
  const start = c._ds_audio_buffer() >> 1;
  const samples = new Float32Array(count * 2);
  for (let i = 0; i < samples.length; i++) samples[i] = c.HEAP16[start + i] / 32768;
  return samples.buffer;
}

function postSave() {
  const c = core as Core;
  saveDirty = false;
  const data = copyOut(c._ds_save_pointer(), c._ds_save_size());
  post({ type: "save", data }, [data]);
}

function checkSave() {
  const c = core as Core;
  if (c._ds_save_changed()) {
    saveDirty = true;
    quietChecks = 0;
    return;
  }
  if (!saveDirty || ++quietChecks < SAVE_QUIET_CHECKS) return;
  postSave();
}

function flush(id: number) {
  if (running && ((core as Core)._ds_save_changed() || saveDirty)) postSave();
  post({ type: "flushed", id });
}

function runFrame() {
  const c = core as Core;
  c._ds_run_frame(keys, touch ? 1 : 0, touch?.x ?? 0, touch?.y ?? 0);
  if (++framesSinceSaveCheck >= SAVE_CHECK_FRAMES) {
    framesSinceSaveCheck = 0;
    checkSave();
  }
}

function tick() {
  if (!running || paused) return;
  const now = performance.now();
  let frames = 0;
  while (now >= nextFrameAt && frames < MAX_CATCH_UP) {
    runFrame();
    nextFrameAt += FRAME_MS;
    frames++;
  }
  // after a long stall (a hidden tab, a debugger), drop the backlog
  if (now - nextFrameAt > FRAME_MS * MAX_CATCH_UP) nextFrameAt = now + FRAME_MS;

  if (frames > 0) {
    const c = core as Core;
    const pixels = copyOut(c._ds_frame_buffer(), FRAME_BYTES);
    const audio = readAudio();
    post({ type: "frame", pixels, audio }, audio ? [pixels, audio] : [pixels]);
  }
  schedule();
}

/** One pending tick at a time, so pausing and resuming never doubles the loop. */
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(tick, Math.max(0, nextFrameAt - performance.now()));
}

function saveState(id: number) {
  const c = core as Core;
  const size = c._ds_state_save();
  const data = size > 0 ? copyOut(c._ds_state_pointer(), size) : null;
  post({ type: "state-saved", id, data }, data ? [data] : []);
}

function loadState(id: number, data: ArrayBuffer) {
  const c = core as Core;
  copyIn(c._ds_state_buffer(data.byteLength), data);
  post({ type: "state-loaded", id, ok: c._ds_state_load() === 0 });
}

scope.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  switch (message.type) {
    case "init":
      void init(message.sampleRate);
      break;
    case "load":
      load(message.rom, message.save);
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
      core?._ds_reset();
      break;
    case "state-save":
      saveState(message.id);
      break;
    case "state-load":
      loadState(message.id, message.data);
      break;
    case "flush":
      flush(message.id);
      break;
  }
};
