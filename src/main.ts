import "./styles.css";
import { Ambience } from "./audio/ambience";
import { BootError, type BootSource, Emulator } from "./emu/emulator";
import { frameSize } from "./emu/protocol";
import type { Action } from "./input/bindings";
import { DS } from "./input/bindings";
import { Input } from "./input/input";
import { onTypedWord } from "./input/typed";
import type { Cart, CartSpec } from "./scene/carts";
import { CONSOLES, type ConsoleId, consoleFor } from "./scene/consoles";
import { Dawn } from "./scene/dawn";
import { Scare } from "./scene/scare";
import { Stage } from "./scene/stage";
import { romTitle, type SaveState, storage } from "./storage/db";
import { type Command, SLOT_COUNT, Ui } from "./ui/ui";

/** Slot used by the quick save and quick load keys. */
const QUICK_SLOT = 1;

const BASE = import.meta.env.BASE_URL;
/** DS games on the shelf, built from games/ in this repo. */
const BUILT_IN: CartSpec[] = [
  {
    id: "sweet-slasher",
    title: "Sweet Slasher",
    rom: `${BASE}carts/sweet-slasher.wasm`,
    label: `${BASE}carts/sweet-slasher.png`,
    native: true,
    events: { 1: "finished", 2: "dread" },
    skipWord: "sweetdreams",
  },
  {
    id: "lamplighter",
    title: "Lamplighter",
    rom: `${BASE}carts/lamplighter.wasm`,
    label: `${BASE}carts/lamplighter.png`,
    native: true,
    events: { 1: "dawn" },
    skipWord: "daybreak",
  },
];
/** Game Boy Advance games on the shelf, built from games/ in this repo as real ROMs. */
const BUILT_IN_GBA: CartSpec[] = [
  {
    id: "nokemon",
    title: "Nokémon",
    rom: `${BASE}carts/nokemon.gba`,
    label: `${BASE}carts/nokemon.png`,
    savedUnder: [
      "cb8c7d2e96d5a7ad6d4d669444c3696893856712cdcd047900e755f24d8ba2d3",
      "20b308e0a87a36497a31b18de6dc3abafbf1eabf6dcbd2c63bcddf7b2f87931b",
    ],
  },
];
/** The see-through cartridges that take the player's own ROMs, one for each console. */
const GHOSTS: Record<ConsoleId, CartSpec> = {
  ds: { id: "your-rom", title: "your ROM" },
  gbasp: { id: "your-gba-rom", title: "your ROM" },
};

const canvas = document.querySelector<HTMLCanvasElement>(".scene") as HTMLCanvasElement;

let lastFrame: Uint8Array | null = null;
/** True while a cartridge goes in or comes out; other requests wait their turn. */
let busy = false;
let sentKeys = -1;
let sentTouch = "";
let shelfKeys = 0;
/** Whether the gate has been opened, so the shelf can be used. */
let entered = false;
/** Milliseconds the sound is given to start before the gate asks for a click instead. */
const SOUND_WAIT = 300;
/** The ending, while it plays. */
let scare: Scare | null = null;
let dawn: Dawn | null = null;

const emulator = new Emulator({
  frame(pixels) {
    lastFrame = pixels;
    stage.setFrame(pixels);
  },
  saved() {
    stage.device.blink();
  },
  gameEvent(code) {
    const event = stage.director.inserted?.spec.events?.[code];
    if (event === "dread" && !busy && stage.director.phase === "playing") ambience.dread(true);
    if (event === "finished") void finale();
    if (event === "dawn") void dawnBreaks();
  },
});

const ambience = new Ambience(emulator.audio.context, emulator.audio.master);

const ui = new Ui({
  command: runCommand,
  file: (file) => void insertFile(file),
  panelChange(open) {
    input.menuOpen = open;
    emulator.setPaused(open || document.hidden);
    updateDuck();
  },
  slotSave: (slot) => void saveState(slot),
  slotLoad: (slot) => void loadState(slot),
  volume(level) {
    emulator.audio.setLevel(level);
    showSound();
  },
});

const input = new Input({
  action: runAction,
  navigate: (direction) => ui.navigate(direction),
  controllerFound() {
    // on the shelf, where it can also reach the other consoles
    const shelf = entered && stage.director.phase === "shelf";
    ui.message(shelf ? "controller found: press down for the consoles" : "controller found");
  },
});

const stage = await Stage.create(
  canvas,
  {
    touch(touch) {
      input.pointerTouch = touch;
    },
    pick(cart) {
      void choose(cart);
    },
    chooseConsole(id) {
      void switchConsole(id);
    },
    trackingPass() {
      ambience.trackingPass();
    },
    frame(dt) {
      const state = input.poll(dt);
      browseShelf(state.keys);
      scare?.press(state.keys);
      scare?.update(dt);
      dawn?.update(dt);
      stage.director.update(dt);
      stage.device.update(dt, emulator.paused ? 0 : state.keys);
      stage.device.setCursor(emulator.game && !input.menuOpen ? state.cursor : null);
      if (!emulator.game) return;
      const touch = state.touch ? `${state.touch.x},${state.touch.y}` : "";
      if (state.keys !== sentKeys || touch !== sentTouch) {
        emulator.setInput(state.keys, state.touch);
        sentKeys = state.keys;
        sentTouch = touch;
      }
    },
  },
  {
    ds: { carts: BUILT_IN, ghost: GHOSTS.ds },
    gbasp: { carts: BUILT_IN_GBA, ghost: GHOSTS.gbasp },
  },
);
/** A console's ghost cartridge, for the player's own ROMs. */
const ghostOf = (id: ConsoleId) => stage.cartsOf(id).find((cart) => cart.ghost) as Cart;
for (const director of stage.directors()) director.sound = (name) => ambience.device(name);

showSound();
ui.setGameTitle(null);

document.addEventListener("visibilitychange", () => {
  emulator.setPaused(document.hidden || ui.openPanel() !== null);
  emulator.audio.setSuspended(document.hidden);
  updateDuck();
});

await ui.gate();
entered = true;
await emulator.audio.resume();
void ambience.start();
ui.message("pick a cartridge");

/** The bed sits under the game while it runs, and comes back up when it stops or pauses. */
function updateDuck() {
  ambience.duck(emulator.game !== null && !emulator.paused);
}

/** Brings the console picker out under the handheld, or puts it away. */
function showConsoles(open: boolean) {
  stage.selector.open = open;
  ui.setConsolesOpen(open);
}

/** Shows the sound's state on the menu's toggle and the bar's slider. */
function showSound() {
  ui.setToggle("sound", !emulator.audio.muted);
  ui.setVolume(emulator.audio.level);
}

/** A full-frame flash and a thump, for things the player does. */
function impact() {
  stage.flash();
  ambience.thump();
}

/**
 * Opens the gate from a controller. Some browsers only allow sound after a click or a key, so it stays
 * shut, and says so, unless the sound can start.
 */
async function enterWithController() {
  const { context } = emulator.audio;
  void context.resume();
  await new Promise((resolve) => setTimeout(resolve, SOUND_WAIT));
  if (entered) return;
  if (context.state === "running") ui.enter();
  else ui.message("click, or press a key, to start");
}

/**
 * The d-pad and a (or start) pick a cartridge from the shelf too, and down brings out the consoles, to
 * pick from the same way.
 */
function browseShelf(keys: number) {
  const pressed = keys & ~shelfKeys;
  shelfKeys = keys;
  if (!entered) {
    if (pressed & (DS.a | DS.start)) void enterWithController();
    return;
  }
  const { director, selector } = stage;
  if (director.phase !== "shelf" || busy || input.menuOpen || !pressed) return;
  const carts = director.carts;
  const { entries } = selector;
  if (selector.open && selector.hovered) {
    const at = entries.indexOf(selector.hovered);
    if (pressed & (DS.left | DS.right)) {
      const step = pressed & DS.left ? -1 : 1;
      selector.hovered = entries[Math.min(entries.length - 1, Math.max(0, at + step))];
    } else if (pressed & (DS.a | DS.start)) {
      const { id } = selector.hovered;
      showConsoles(false);
      void switchConsole(id).then(() => {
        stage.director.hovered = stage.director.carts[0];
      });
    } else if (pressed & (DS.up | DS.b)) {
      showConsoles(false);
      director.hovered = carts[0];
    }
    return;
  }
  if (pressed & DS.down) {
    showConsoles(true);
    director.hovered = null;
    selector.hovered = entries.find((entry) => entry.id === selector.selected) ?? entries[0];
    return;
  }
  const index = director.hovered ? carts.indexOf(director.hovered) : -1;
  if (pressed & (DS.left | DS.right)) {
    const step = pressed & DS.left ? -1 : 1;
    director.hovered = carts[index < 0 ? 0 : Math.min(carts.length - 1, Math.max(0, index + step))];
  } else if (pressed & (DS.a | DS.start) && director.hovered) {
    void choose(director.hovered);
  }
}

/** A cartridge on the shelf was picked: built-in games go straight in, the ghost asks for a rom. */
async function choose(cart: Cart) {
  if (busy) return;
  if (cart.ghost) {
    ui.pickFile();
    return;
  }
  const url = cart.spec.rom;
  if (!url) return;
  try {
    if (cart.spec.native) {
      await play(cart, { kind: "native", id: `native:${cart.spec.id}`, title: cart.spec.title, url });
      return;
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status}`);
    const owner = stage.consoleOf(cart);
    const file = new File([await response.blob()], `${cart.spec.id}${CONSOLES[owner].extensions[0]}`);
    const saves = { id: `rom:${cart.spec.id}`, before: cart.spec.savedUnder ?? [] };
    await play(cart, { kind: "rom", file, console: owner, title: cart.spec.title, saves });
  } catch (error) {
    console.error(error);
    ui.message("couldn't read that cartridge");
  }
}

/**
 * A rom picked or dropped by the player goes in on the ghost cartridge of the console
 * that plays it, which comes out first if another one is.
 */
async function insertFile(file: File) {
  if (busy) return;
  const owner = consoleFor(file.name);
  if (!owner) {
    const kinds = Object.values(CONSOLES).flatMap((spec) => spec.extensions);
    ui.message(`that's not a ROM this site plays (${kinds.join(", ")})`);
    return;
  }
  const title = romTitle(await file.arrayBuffer(), owner) ?? file.name.replace(/\.\w+$/, "").toLowerCase();
  await play(ghostOf(owner), { kind: "rom", file, console: owner }, title);
}

/** Brings a console out on the stage, putting the other away, while nothing else is going on. */
async function switchConsole(id: ConsoleId) {
  if (busy || stage.director.phase !== "shelf") return;
  busy = true;
  try {
    await stage.setConsole(id);
  } finally {
    busy = false;
  }
}

/**
 * Puts a cartridge in and starts its game: out with the old one first, then
 * the insert sequence, with the game booting while the device turns round.
 */
async function play(cart: Cart, source: BootSource, ghostTitle?: string) {
  if (busy) return;
  busy = true;
  ui.closePanels();
  showConsoles(false);
  try {
    if (stage.director.phase === "playing") await ejectCart();
    const owner = stage.consoleOf(cart);
    if (owner !== stage.active) await stage.setConsole(owner);
    if (ghostTitle) await cart.setGhostTitle(ghostTitle);
    await emulator.audio.resume();

    let booting: Promise<void> = Promise.resolve();
    let bootError: unknown = null;
    let opened = false;
    await stage.director.insert(cart, {
      boot() {
        booting = emulator
          .boot(source)
          .then(() => {
            stage.setLayout(emulator.layout);
            input.setTouchArea(emulator.layout.bottom);
            // hold the game until the lid opens, so it starts where it can be seen
            if (!opened) emulator.setPaused(true);
          })
          .catch((error) => {
            bootError = error;
          });
      },
      open() {
        opened = true;
        stage.playing = true;
        if (emulator.game) emulator.setPaused(ui.openPanel() !== null || document.hidden);
      },
    });
    await booting;
    if (bootError) throw bootError;
    emulator.setPaused(ui.openPanel() !== null || document.hidden);
    const game = emulator.game;
    if (!game) throw new BootError("the emulator failed to start");
    sentKeys = -1;
    ui.playing = true;
    ui.setGameTitle(game.title);
    ui.message(game.title);
  } catch (error) {
    ui.message(error instanceof BootError ? error.message : "something went wrong loading that ROM");
    if (!(error instanceof BootError)) console.error(error);
    if (stage.director.phase !== "shelf") await ejectCart();
  } finally {
    busy = false;
    updateDuck();
  }
}

// a game's skip word, typed while it runs: straight to its win screen, and the ending after it
for (const spec of BUILT_IN) {
  const word = spec.skipWord;
  if (!word) continue;
  onTypedWord(word, () => {
    if (busy || emulator.paused || stage.director.inserted?.spec !== spec || stage.director.phase !== "playing") return;
    emulator.skipToWin();
  });
}

/**
 * The game's been beaten: the ending plays out on the handheld itself (see
 * scene/scare.ts), and once the player's put it back together the cartridge
 * comes out. The game saved its progress when it was won, and saves again
 * as it's ejected.
 */
async function finale() {
  if (busy || stage.director.phase !== "playing") return;
  busy = true;
  ui.closePanels();
  scare = new Scare(stage, ambience, stage.director.inserted, {
    message: (text) => ui.message(text),
    hush(silent) {
      if (silent) emulator.setPaused(true);
      ambience.silence(silent);
    },
  });
  try {
    await scare.run();
  } finally {
    scare = null;
  }
  try {
    await ejectCart();
  } finally {
    busy = false;
    updateDuck();
  }
}

/**
 * Dawn has broken in lamplighter: its wisps leave the screen, the lid closes
 * on the morning (see scene/dawn.ts) and the cartridge comes out. The game
 * saved its record when dawn came.
 */
async function dawnBreaks() {
  if (busy || stage.director.phase !== "playing") return;
  busy = true;
  ui.closePanels();
  dawn = new Dawn(stage, ambience, {
    hush(silent) {
      if (silent) emulator.setPaused(true);
    },
  });
  try {
    await dawn.run();
  } finally {
    dawn = null;
  }
  try {
    await ejectCart();
  } finally {
    busy = false;
    updateDuck();
  }
}

/** Stops the game, keeping its save, and takes the cartridge back out to the shelf. */
async function ejectCart() {
  const cart = stage.director.inserted;
  ambience.dread(false);
  stage.playing = false;
  ui.playing = false;
  ui.setGameTitle(null);
  // the sequence can't run backwards from the middle; let an insert finish first
  while (stage.director.phase === "inserting") await new Promise((resolve) => requestAnimationFrame(resolve));
  await emulator.eject();
  updateDuck();
  await stage.director.eject();
  const layout = CONSOLES[stage.active].layout;
  stage.setLayout(layout);
  input.setTouchArea(layout.bottom);
  if (cart?.ghost) await cart.setGhostTitle(null);
}

async function eject() {
  if (busy || stage.director.phase !== "playing") return;
  busy = true;
  try {
    await ejectCart();
  } finally {
    busy = false;
    updateDuck();
  }
}

function runCommand(command: Command) {
  switch (command) {
    case "load":
      ui.pickFile();
      break;
    case "eject":
      void eject();
      break;
    case "states":
      void showStates();
      break;
    case "controls":
      ui.show("controls");
      break;
    case "consoles":
      showConsoles(!stage.selector.open);
      break;
    case "reset":
      if (!emulator.game) break;
      emulator.reset();
      ambience.dread(false);
      ui.closePanels();
      impact();
      break;
    case "sound":
      emulator.audio.setMuted(!emulator.audio.muted);
      showSound();
      break;
  }
}

function runAction(action: Action) {
  switch (action) {
    case "menu":
      ui.toggleMenu();
      break;
    case "quick-save":
      void saveState(QUICK_SLOT);
      break;
    case "quick-load":
      void loadState(QUICK_SLOT);
      break;
  }
}

async function readStates(): Promise<(SaveState | undefined)[]> {
  const game = emulator.game;
  if (!game) return Array.from({ length: SLOT_COUNT }, () => undefined);
  return Promise.all(Array.from({ length: SLOT_COUNT }, (_, i) => storage.getState(game.statesId, i + 1)));
}

async function showStates() {
  ui.renderSlots(await readStates(), emulator.game !== null);
  ui.show("states");
}

/** The top screen as a PNG data URL, for a slot's picture. */
function thumbnail(): string {
  const { top } = emulator.layout;
  const stride = frameSize(emulator.layout).width;
  const thumb = document.createElement("canvas");
  thumb.width = top.width;
  thumb.height = top.height;
  const ctx = thumb.getContext("2d") as CanvasRenderingContext2D;
  if (lastFrame && lastFrame.length >= stride * top.height * 4) {
    const pixels = new Uint8ClampedArray(top.width * top.height * 4);
    for (let y = 0; y < top.height; y++) {
      pixels.set(lastFrame.subarray(y * stride * 4, (y * stride + top.width) * 4), y * top.width * 4);
    }
    ctx.putImageData(new ImageData(pixels, top.width, top.height), 0, 0);
  }
  return thumb.toDataURL("image/png");
}

async function saveState(slot: number) {
  const game = emulator.game;
  if (!game) return;
  const data = await emulator.saveState();
  if (!data) {
    ui.message("couldn't save a state");
    return;
  }
  await storage.putState(game.statesId, slot, { data, thumbnail: thumbnail(), created: Date.now() });
  impact();
  ui.message(`saved to slot ${slot}`);
  if (ui.openPanel() === "states") ui.renderSlots(await readStates(), true);
}

async function loadState(slot: number) {
  const game = emulator.game;
  if (!game) return;
  const state = await storage.getState(game.statesId, slot);
  if (!state) {
    ui.message(`slot ${slot} is empty`);
    return;
  }
  ambience.dread(false);
  if (!(await emulator.loadState(state.data))) {
    ui.message(`couldn't load slot ${slot}`);
    return;
  }
  ui.closePanels();
  impact();
  ui.message(`loaded slot ${slot}`);
}
