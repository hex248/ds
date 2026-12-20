/// <reference lib="webworker" />
/**
 * Runs the mGBA core (core/dist, built by core/gba/build.sh) off the main thread, in
 * the loop every core shares (core-host.ts). It plays Game Boy Advance, Game Boy and
 * Game Boy Color games on the one screen.
 */
import createMgba, { type MgbaCore } from "../../core/dist/mgba.js";
import { hostCore } from "./core-host";

/** Stereo frames requested from the core per emulated frame; it returns what it has. */
const AUDIO_REQUEST = 4096;

let core: MgbaCore;

const copyOut = (pointer: number, length: number) => core.HEAPU8.slice(pointer, pointer + length).buffer;
const copyIn = (pointer: number, data: ArrayBuffer) => core.HEAPU8.set(new Uint8Array(data), pointer);

hostCore({
  // the gba and game boy both refresh at 4194304 / 70224 hz
  fps: 59.7275,
  async init(sampleRate) {
    core = await createMgba();
    core._gba_init(sampleRate);
  },
  load(rom, save) {
    copyIn(core._gba_rom_buffer(rom.byteLength), rom);
    if (save) copyIn(core._gba_save_buffer(save.byteLength), save);
    const result = core._gba_load_rom();
    if (result !== 0) return result;
    // one screen: the top, with nothing below it
    return { top: { width: core._gba_width(), height: core._gba_height() }, bottom: { width: 0, height: 0 } };
  },
  runFrame: (keys) => core._gba_run_frame(keys),
  frame: (bytes) => copyOut(core._gba_frame_buffer(), bytes),
  audio() {
    const count = core._gba_audio_fill(AUDIO_REQUEST);
    if (count <= 0) return null;
    const start = core._gba_audio_buffer() >> 1;
    const samples = new Float32Array(count * 2);
    for (let i = 0; i < samples.length; i++) samples[i] = core.HEAP16[start + i] / 32768;
    return samples.buffer;
  },
  saveChanged: () => core._gba_save_changed() !== 0,
  save() {
    const pointer = core._gba_save_pointer();
    return copyOut(pointer, core._gba_save_size());
  },
  stateSave() {
    const size = core._gba_state_save();
    return size > 0 ? copyOut(core._gba_state_pointer(), size) : null;
  },
  stateLoad(data) {
    copyIn(core._gba_state_buffer(data.byteLength), data);
    return core._gba_state_load() === 0;
  },
  reset: () => core._gba_reset(),
});
