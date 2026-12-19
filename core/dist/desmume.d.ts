/** The core's exports (see core/bridge.cpp). Hand written; build.sh leaves it alone. */
export interface DesmumeCore {
  HEAPU8: Uint8Array;
  HEAP16: Int16Array;
  _ds_init(sampleRate: number): number;
  _ds_rom_buffer(length: number): number;
  _ds_save_buffer(length: number): number;
  _ds_load_rom(): number;
  _ds_reset(): void;
  _ds_run_frame(keys: number, touched: number, x: number, y: number): void;
  _ds_frame_buffer(): number;
  _ds_audio_fill(wanted: number): number;
  _ds_audio_buffer(): number;
  _ds_save_size(): number;
  _ds_save_pointer(): number;
  _ds_save_changed(): number;
  _ds_state_save(): number;
  _ds_state_pointer(): number;
  _ds_state_buffer(length: number): number;
  _ds_state_load(): number;
}

export default function createDesmume(): Promise<DesmumeCore>;
