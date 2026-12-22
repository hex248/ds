import type { ConsoleId } from "../scene/consoles";
import { hashRom, romTitle, storage } from "../storage/db";
import { Audio } from "./audio";
import {
  DS_LAYOUT,
  ERROR_ENCRYPTED_ROM,
  type FromWorker,
  type ScreenLayout,
  type TouchInput,
  type ToWorker,
} from "./protocol";

export interface Game {
  /** What its battery save is kept under. */
  id: string;
  /** What its states are kept under: a ROM's only load in the exact build that made them. */
  statesId: string;
  title: string;
}

/** What to boot: a ROM for one of the consoles, or a native game built for this site's 3DS XL. */
export type BootSource =
  | {
      kind: "rom";
      file: File;
      console: ConsoleId;
      /** A built-in game's title; the player's own are named from the ROM. */
      title?: string;
      /**
       * What a built-in game's save is kept under, so it survives new releases, and what it may have been
       * kept under before, newest first. The player's own ROMs go by their hash.
       */
      saves?: { id: string; before: string[] };
    }
  | {
      kind: "native";
      /** Saves and states are kept under this, so they survive rebuilds of the game. */
      id: string;
      title: string;
      /** URL of the game's WebAssembly. */
      url: string;
    };

export interface EmulatorEvents {
  /** Both screens as RGBA, laid out as `Emulator.layout`. */
  frame(pixels: Uint8Array): void;
  /** The battery save was written to storage. */
  saved(): void;
  /** A native game has news for the site, as its own event code. */
  gameEvent(code: number): void;
}

/** Thrown by `boot` with a message fit to show the player. */
export class BootError extends Error {}

/** Longest wait for the core to answer a request, in milliseconds. */
const REQUEST_TIMEOUT = 5000;

/**
 * Owns the emulator worker. A new worker is started for every ROM, so nothing
 * from one game can leak into the next.
 */
export class Emulator {
  readonly audio = new Audio();
  game: Game | null = null;
  paused = false;
  /** The running game's screens. */
  layout: ScreenLayout = DS_LAYOUT;

  private worker: Worker | null = null;
  private nextRequest = 0;
  private pending = new Map<number, (message: FromWorker) => void>();

  constructor(private events: EmulatorEvents) {}

  async boot(source: BootSource) {
    const { rom, id, statesId, title } = await this.read(source);
    const before = source.kind === "rom" ? (source.saves?.before ?? []) : [];
    const save = (await storage.getSave(id)) ?? (await storage.carrySave(before, id)) ?? null;

    this.stop();
    const worker =
      source.kind === "native"
        ? new Worker(new URL("./native-worker.ts", import.meta.url), { type: "module" })
        : source.console === "gbasp"
          ? new Worker(new URL("./gba-worker.ts", import.meta.url), { type: "module" })
          : new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    this.worker = worker;
    this.paused = false;

    await new Promise<void>((resolve, reject) => {
      worker.onerror = () => reject(new BootError("the emulator failed to start"));
      worker.onmessage = (event: MessageEvent<FromWorker>) => {
        const message = event.data;
        if (message.type === "ready") {
          this.send({ type: "load", rom, save }, save ? [rom, save] : [rom]);
        } else if (message.type === "loaded") {
          this.layout = message.layout;
          resolve();
        } else if (message.type === "error") {
          reject(
            new BootError(
              message.code === ERROR_ENCRYPTED_ROM
                ? "this ROM has an encrypted secure area. use a decrypted dump"
                : source.kind === "rom" && source.console === "gbasp"
                  ? "that file isn't a game the GBA SP can run"
                  : "that file isn't a ROM the emulator can run",
            ),
          );
        }
      };
      this.send({ type: "init", sampleRate: this.audio.sampleRate });
    }).catch((error) => {
      this.stop();
      throw error;
    });

    this.game = { id, statesId, title };
    worker.onmessage = (event: MessageEvent<FromWorker>) => this.receive(event.data);
    this.audio.clear();
  }

  private async read(source: BootSource) {
    if (source.kind === "native") {
      const response = await fetch(source.url);
      if (!response.ok) throw new BootError("couldn't read that cartridge");
      return { rom: await response.arrayBuffer(), id: source.id, statesId: source.id, title: source.title };
    }
    const rom = await source.file.arrayBuffer();
    if (rom.byteLength < 0x200) {
      throw new BootError(`that file is too small to be a ${source.console === "ds" ? "DS" : "GBA"} ROM`);
    }
    // read before the rom is handed to the worker, which detaches it
    const title = source.title ?? romTitle(rom, source.console) ?? source.file.name.replace(/\.\w+$/, "").toLowerCase();
    const hash = await hashRom(rom);
    return { rom, id: source.saves?.id ?? hash, statesId: hash, title };
  }

  /** Stores any unsaved battery save, then stops the game. */
  async eject() {
    await this.request((id) => ({ type: "flush", id }));
    this.stop();
  }

  stop() {
    this.worker?.terminate();
    this.worker = null;
    this.game = null;
    this.layout = DS_LAYOUT;
    for (const resolve of this.pending.values()) resolve({ type: "error", code: 0 });
    this.pending.clear();
  }

  setInput(keys: number, touch: TouchInput) {
    this.send({ type: "input", keys, touch });
  }

  setPaused(paused: boolean) {
    if (!this.worker || paused === this.paused) return;
    this.paused = paused;
    this.send({ type: "pause", paused });
    if (paused) this.audio.clear();
  }

  reset() {
    this.send({ type: "reset" });
  }

  /** Has a native game jump straight to its win screen; ds roms ignore it. */
  skipToWin() {
    this.send({ type: "skip-win" });
  }

  /** Snapshot of the whole machine, or null if the core couldn't make one. */
  async saveState(): Promise<ArrayBuffer | null> {
    const reply = await this.request((id) => ({ type: "state-save", id }));
    return reply?.type === "state-saved" ? reply.data : null;
  }

  async loadState(data: ArrayBuffer): Promise<boolean> {
    // the worker takes ownership of what it's sent, so keep the stored copy intact
    const copy = data.slice(0);
    const reply = await this.request((id) => ({ type: "state-load", id, data: copy }), [copy]);
    if (reply?.type !== "state-loaded" || !reply.ok) return false;
    this.audio.clear();
    return true;
  }

  private request(build: (id: number) => ToWorker, transfer: Transferable[] = []) {
    if (!this.worker) return Promise.resolve(null);
    const id = this.nextRequest++;
    return new Promise<FromWorker | null>((resolve) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        resolve(null);
      }, REQUEST_TIMEOUT);
      this.pending.set(id, (message) => {
        clearTimeout(timeout);
        resolve(message);
      });
      this.send(build(id), transfer);
    });
  }

  private send(message: ToWorker, transfer: Transferable[] = []) {
    this.worker?.postMessage(message, transfer);
  }

  private receive(message: FromWorker) {
    switch (message.type) {
      case "frame":
        this.events.frame(new Uint8Array(message.pixels));
        if (message.audio && !this.paused) this.audio.push(message.audio);
        break;
      case "save":
        if (this.game) void storage.putSave(this.game.id, message.data).then(() => this.events.saved());
        break;
      case "event":
        this.events.gameEvent(message.code);
        break;
      case "state-saved":
      case "state-loaded":
      case "flushed":
        this.pending.get(message.id)?.(message);
        this.pending.delete(message.id);
        break;
    }
  }
}
