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

/** Header bytes as a title, or null if they're not one worth showing. */
function headerText(rom: ArrayBuffer, offset: number, length: number): string | null {
  if (rom.byteLength < offset + length) return null;
  const title = String.fromCharCode(...new Uint8Array(rom, offset, length))
    .replace(/\0.*$/, "")
    .trim()
    .toLowerCase();
  return /^[\x20-\x7e]+$/.test(title) && !GENERIC_TITLES.has(title) ? title : null;
}

/**
 * The game title from the ROM header, or null if it has none worth showing: a DS
 * ROM's, or on the GBA SP a Game Boy Advance or (Color) Game Boy ROM's.
 */
export function romTitle(rom: ArrayBuffer, platform: "ds" | "gbasp" = "ds"): string | null {
  if (platform === "ds") return headerText(rom, 0, 12);
  // a gba header has the fixed value 0x96 at 0xb2
  const bytes = new Uint8Array(rom, 0, Math.min(0x150, rom.byteLength));
  if (bytes[0xb2] === 0x96) return headerText(rom, 0xa0, 12);
  // a game boy title fills 0x134..0x143, less the last byte when it's the color flag
  return headerText(rom, 0x134, bytes[0x143] & 0x80 ? 15 : 16);
}
