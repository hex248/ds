/// <reference lib="webworker" />
/**
 * Runs the DeSmuME core (core/dist, built by core/build.sh) off the main
 * thread, in the loop every core shares (core-host.ts).
 */
import createDesmume, { type DesmumeCore } from "../../core/dist/desmume.js";
import { hostCore } from "./core-host";
import { DS_LAYOUT } from "./protocol";

/** Stereo frames requested from the core per emulated frame; it returns what it has. */
const AUDIO_REQUEST = 4096;

let core: DesmumeCore;

const copyOut = (pointer: number, length: number) => core.HEAPU8.slice(pointer, pointer + length).buffer;
const copyIn = (pointer: number, data: ArrayBuffer) => core.HEAPU8.set(new Uint8Array(data), pointer);

hostCore({
  fps: 59.8261,
  async init(sampleRate) {
    core = await createDesmume();
    core._ds_init(sampleRate);
  },
  load(rom, save) {
    copyIn(core._ds_rom_buffer(rom.byteLength), rom);
    if (save) copyIn(core._ds_save_buffer(save.byteLength), save);
    const result = core._ds_load_rom();
    return result === 0 ? DS_LAYOUT : result;
  },
  runFrame(keys, touch) {
    core._ds_run_frame(keys, touch ? 1 : 0, touch?.x ?? 0, touch?.y ?? 0);
  },
  frame: (bytes) => copyOut(core._ds_frame_buffer(), bytes),
  audio() {
    const count = core._ds_audio_fill(AUDIO_REQUEST);
    if (count <= 0) return null;
    const start = core._ds_audio_buffer() >> 1;
    const samples = new Float32Array(count * 2);
    for (let i = 0; i < samples.length; i++) samples[i] = core.HEAP16[start + i] / 32768;
    return samples.buffer;
  },
  saveChanged: () => core._ds_save_changed() !== 0,
  save: () => copyOut(core._ds_save_pointer(), core._ds_save_size()),
  stateSave() {
    const size = core._ds_state_save();
    return size > 0 ? copyOut(core._ds_state_pointer(), size) : null;
  },
  stateLoad(data) {
    copyIn(core._ds_state_buffer(data.byteLength), data);
    return core._ds_state_load() === 0;
  },
  reset: () => core._ds_reset(),
});
