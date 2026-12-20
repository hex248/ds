/** Messages between the main thread and the emulator worker. */

export type TouchInput = { x: number; y: number } | null;

export interface ScreenSize {
  width: number;
  height: number;
}

/**
 * The size of each screen. Frames hold the top screen, then the bottom screen
 * left-aligned under it, in a buffer as wide as the wider of the two.
 */
export interface ScreenLayout {
  top: ScreenSize;
  bottom: ScreenSize;
}

export const DS_LAYOUT: ScreenLayout = { top: { width: 256, height: 192 }, bottom: { width: 256, height: 192 } };

export function frameSize(layout: ScreenLayout): ScreenSize {
  return {
    width: Math.max(layout.top.width, layout.bottom.width),
    height: layout.top.height + layout.bottom.height,
  };
}

export type ToWorker =
  | { type: "init"; sampleRate: number }
  /** `rom` is the program: a ds rom, or a native game's WebAssembly. */
  | { type: "load"; rom: ArrayBuffer; save: ArrayBuffer | null }
  | { type: "input"; keys: number; touch: TouchInput }
  | { type: "pause"; paused: boolean }
  | { type: "reset" }
  /** A native game jumps straight to its win screen, and the ending after it. */
  | { type: "skip-win" }
  | { type: "state-save"; id: number }
  | { type: "state-load"; id: number; data: ArrayBuffer }
  /** Post any battery save not yet sent, then answer. */
  | { type: "flush"; id: number };

export type FromWorker =
  | { type: "ready" }
  | { type: "loaded"; layout: ScreenLayout }
  | { type: "error"; code: number }
  /** Both screens as RGBA, laid out as the layout sent with "loaded", plus the audio made with them. */
  | { type: "frame"; pixels: ArrayBuffer; audio: ArrayBuffer | null }
  | { type: "save"; data: ArrayBuffer }
  | { type: "state-saved"; id: number; data: ArrayBuffer | null }
  | { type: "state-loaded"; id: number; ok: boolean }
  | { type: "flushed"; id: number }
  /** News from a native game for the site, as the game's own code (see CartSpec.events). */
  | { type: "event"; code: number };

/** What a native game can tell the site, once its cart has named its codes (CartSpec.events). */
export type GameEvent = "finished" | "dread" | "dawn";

/** Load errors reported by the core (see core/bridge.cpp). */
export const ERROR_ENCRYPTED_ROM = -1001;
