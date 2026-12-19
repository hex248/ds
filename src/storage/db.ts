/**
 * Battery saves and save states in IndexedDB, keyed by a hash of the ROM so
 * they follow the game whatever its file is called.
 */

const DB_NAME = "ds";
const DB_VERSION = 1;
const SAVES = "saves";
const STATES = "states";

export interface SaveState {
  data: ArrayBuffer;
  /** Top screen at the moment of saving, as a PNG data URL. */
  thumbnail: string;
  created: number;
}

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(SAVES);
      request.result.createObjectStore(STATES);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

async function run<T>(store: string, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = action(db.transaction(store, mode).objectStore(store));
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => reject(request.error);
  });
}

const stateKey = (game: string, slot: number) => `${game}:${slot}`;

export const storage = {
  getSave: (game: string) => run<ArrayBuffer | undefined>(SAVES, "readonly", (s) => s.get(game)),
  putSave: (game: string, data: ArrayBuffer) => run<void>(SAVES, "readwrite", (s) => s.put(data, game)),
  getState: (game: string, slot: number) =>
    run<SaveState | undefined>(STATES, "readonly", (s) => s.get(stateKey(game, slot))),
  putState: (game: string, slot: number, state: SaveState) =>
    run<void>(STATES, "readwrite", (s) => s.put(state, stateKey(game, slot))),
};

/** Hex SHA-256 of the ROM, used as its id. */
export async function hashRom(rom: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", rom);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Header title most homebrew toolchains leave in place, which says nothing. */
const GENERIC_TITLES = new Set(["homebrew", "nds.homebrew"]);

/** The game title from the ROM header, or null if it has none worth showing. */
export function romTitle(rom: ArrayBuffer): string | null {
  const bytes = new Uint8Array(rom, 0, Math.min(12, rom.byteLength));
  const title = String.fromCharCode(...bytes)
    .replace(/\0.*$/, "")
    .trim()
    .toLowerCase();
  return /^[\x20-\x7e]+$/.test(title) && !GENERIC_TITLES.has(title) ? title : null;
}
