/// <reference lib="webworker" />
/**
 * The loop an emulator worker runs around its core: it paces frames to the
 * core's refresh rate, posts every frame with the audio it produced, watches
 * the battery save for writes and answers the main thread's requests (see
 * protocol.ts). Each core plugs in through a `CoreAdapter`.
 */
import { type FromWorker, frameSize, type ScreenLayout, type TouchInput, type ToWorker } from "./protocol";

export interface CoreAdapter {
  /** Frames per second the core runs at. */
  fps: number;
  init(sampleRate: number): Promise<void>;
  /** Loads the program and its battery save: the screens it draws, or an error code. */
  load(rom: ArrayBuffer, save: ArrayBuffer | null): ScreenLayout | number;
  runFrame(keys: number, touch: TouchInput): void;
  /** The screens as RGBA, laid out as the layout `load` gave. */
  frame(bytes: number): ArrayBuffer;
  /** Interleaved stereo samples made since the last call, or null if none. */
  audio(): ArrayBuffer | null;
  /** True when the battery save has been written to since the last call. */
  saveChanged(): boolean;
  save(): ArrayBuffer;
  stateSave(): ArrayBuffer | null;
  stateLoad(data: ArrayBuffer): boolean;
  reset(): void;
}

/** Most frames run to catch up after a stall, before the clock is reset. */
const MAX_CATCH_UP = 4;
/** Frames between checks of the battery save for changes. */
const SAVE_CHECK_FRAMES = 30;
/** Checks with no further writes before a changed save is posted. */
const SAVE_QUIET_CHECKS = 2;

export function hostCore(core: CoreAdapter) {
  const scope = self as unknown as DedicatedWorkerGlobalScope;
  const frameMs = 1000 / core.fps;

  let running = false;
  let paused = false;
  let keys = 0;
  let touch: TouchInput = null;
  let frameBytes = 0;
  let nextFrameAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let framesSinceSaveCheck = 0;
  let saveDirty = false;
  let quietChecks = 0;

  const post = (message: FromWorker, transfer: Transferable[] = []) => scope.postMessage(message, transfer);

  function load(rom: ArrayBuffer, save: ArrayBuffer | null) {
    const result = core.load(rom, save);
    if (typeof result === "number") {
      post({ type: "error", code: result });
      return;
    }
    const size = frameSize(result);
    frameBytes = size.width * size.height * 4;
    core.saveChanged();
    running = true;
    nextFrameAt = performance.now();
    post({ type: "loaded", layout: result });
    schedule();
  }

  function postSave() {
    saveDirty = false;
    const data = core.save();
    post({ type: "save", data }, [data]);
  }

  function checkSave() {
    if (core.saveChanged()) {
      saveDirty = true;
      quietChecks = 0;
      return;
    }
    if (!saveDirty || ++quietChecks < SAVE_QUIET_CHECKS) return;
    postSave();
  }

  function flush(id: number) {
    if (running && (core.saveChanged() || saveDirty)) postSave();
    post({ type: "flushed", id });
  }

  function runFrame() {
    core.runFrame(keys, touch);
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
      nextFrameAt += frameMs;
      frames++;
    }
    // after a long stall (a hidden tab, a debugger), drop the backlog
    if (now - nextFrameAt > frameMs * MAX_CATCH_UP) nextFrameAt = now + frameMs;

    if (frames > 0) {
      const pixels = core.frame(frameBytes);
      const audio = core.audio();
      post({ type: "frame", pixels, audio }, audio ? [pixels, audio] : [pixels]);
    }
    schedule();
  }

  /** One pending tick at a time, so pausing and resuming never doubles the loop. */
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(tick, Math.max(0, nextFrameAt - performance.now()));
  }

  scope.onmessage = (event: MessageEvent<ToWorker>) => {
    const message = event.data;
    switch (message.type) {
      case "init":
        void core.init(message.sampleRate).then(() => post({ type: "ready" }));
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
        core.reset();
        break;
      case "state-save": {
        const data = core.stateSave();
        post({ type: "state-saved", id: message.id, data }, data ? [data] : []);
        break;
      }
      case "state-load":
        post({ type: "state-loaded", id: message.id, ok: core.stateLoad(message.data) });
        break;
      case "flush":
        flush(message.id);
        break;
    }
  };
}
