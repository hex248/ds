/** Messages between the main thread and the emulator worker. */

export type TouchInput = { x: number; y: number } | null;

export type ToWorker =
  | { type: "init"; sampleRate: number }
  | { type: "load"; rom: ArrayBuffer; save: ArrayBuffer | null }
  | { type: "input"; keys: number; touch: TouchInput }
  | { type: "pause"; paused: boolean }
  | { type: "reset" }
  | { type: "state-save"; id: number }
  | { type: "state-load"; id: number; data: ArrayBuffer }
  /** Post any battery save not yet sent, then answer. */
  | { type: "flush"; id: number };

export type FromWorker =
  | { type: "ready" }
  | { type: "loaded" }
  | { type: "error"; code: number }
  /** Both screens stacked, top first, 256x384 RGBA, plus the audio made with it. */
  | { type: "frame"; pixels: ArrayBuffer; audio: ArrayBuffer | null }
  | { type: "save"; data: ArrayBuffer }
  | { type: "state-saved"; id: number; data: ArrayBuffer | null }
  | { type: "state-loaded"; id: number; ok: boolean }
  | { type: "flushed"; id: number };

export const SCREEN_WIDTH = 256;
export const SCREEN_HEIGHT = 192;

/** Load errors reported by the core (see core/bridge.cpp). */
export const ERROR_ENCRYPTED_ROM = -1001;
