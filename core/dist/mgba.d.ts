/** The core's exports (see core/gba/bridge.c). Hand written; build.sh leaves it alone. */
export interface MgbaCore {
  HEAPU8: Uint8Array;
  HEAP16: Int16Array;
  _gba_init(sampleRate: number): number;
  _gba_rom_buffer(length: number): number;
  _gba_save_buffer(length: number): number;
  _gba_load_rom(): number;
  _gba_width(): number;
  _gba_height(): number;
  _gba_reset(): void;
  _gba_run_frame(keys: number): void;
  _gba_frame_buffer(): number;
  _gba_audio_fill(wanted: number): number;
  _gba_audio_buffer(): number;
  _gba_save_changed(): number;
  _gba_save_pointer(): number;
  _gba_save_size(): number;
  _gba_state_save(): number;
  _gba_state_pointer(): number;
  _gba_state_buffer(length: number): number;
  _gba_state_load(): number;
}

export default function createMgba(): Promise<MgbaCore>;
