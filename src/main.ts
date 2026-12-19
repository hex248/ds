import "./styles.css";
import { Ambience } from "./audio/ambience";
import { BootError, Emulator } from "./emu/emulator";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./emu/protocol";
import type { Action } from "./input/bindings";
import { Input } from "./input/input";
import { Stage } from "./scene/stage";
import { type SaveState, storage } from "./storage/db";
import { type Command, SLOT_COUNT, Ui } from "./ui/ui";

const TAPE_KEY = "ds:tape";
/** Slot used by the quick save and quick load keys. */
const QUICK_SLOT = 1;

const canvas = document.querySelector<HTMLCanvasElement>(".scene") as HTMLCanvasElement;

let lastFrame: Uint8Array | null = null;
let booting = false;
let sentKeys = -1;
let sentTouch = "";

const emulator = new Emulator({
  frame(pixels) {
    lastFrame = pixels;
    stage.setFrame(pixels);
  },
  saved() {
    stage.device.blink();
  },
});

const ambience = new Ambience(emulator.audio.context, emulator.audio.master);

const ui = new Ui({
  command: runCommand,
  file: (file) => void insert(file),
  panelChange(open) {
    input.menuOpen = open;
    emulator.setPaused(open || document.hidden);
    updateDuck();
  },
  slotSave: (slot) => void saveState(slot),
  slotLoad: (slot) => void loadState(slot),
});

const input = new Input({
  action: runAction,
  navigate: (direction) => ui.navigate(direction),
});

const stage = await Stage.create(canvas, {
  touch(touch) {
    input.pointerTouch = touch;
  },
  idleTap() {
    if (!booting) ui.pickFile();
  },
  trackingPass() {
    ambience.trackingPass();
  },
  frame(dt) {
    const state = input.poll(dt);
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
});

let tape = localStorage.getItem(TAPE_KEY) !== "0";
stage.cleanScreens = !tape;
ui.setToggle("tape", tape);
ui.setToggle("sound", !emulator.audio.muted);
ui.setGameTitle(null);

document.addEventListener("visibilitychange", () => {
  emulator.setPaused(document.hidden || ui.openPanel() !== null);
  emulator.audio.setSuspended(document.hidden);
  updateDuck();
});

await ui.gate();
await emulator.audio.resume();
void ambience.start();

/** The bed sits under the game while it runs, and comes back up when it stops or pauses. */
function updateDuck() {
  ambience.duck(emulator.game !== null && !emulator.paused);
}

/** A full-frame flash and a thump, for things the player does. */
function impact() {
  stage.flash();
  ambience.thump();
}

async function insert(file: File) {
  if (booting) return;
  booting = true;
  ui.closePanels();
  ui.message("reading cartridge");
  try {
    await emulator.audio.resume();
    await emulator.boot(file);
    const game = emulator.game;
    if (!game) return;
    sentKeys = -1;
    stage.playing = true;
    ui.playing = true;
    impact();
    ui.setGameTitle(game.title);
    ui.message(game.title);
  } catch (error) {
    stage.playing = false;
    ui.playing = false;
    ui.setGameTitle(null);
    ui.message(error instanceof BootError ? error.message : "something went wrong loading that rom");
    if (!(error instanceof BootError)) console.error(error);
  } finally {
    booting = false;
    updateDuck();
  }
}

function runCommand(command: Command) {
  switch (command) {
    case "load":
      ui.pickFile();
      break;
    case "states":
      void showStates();
      break;
    case "controls":
      ui.show("controls");
      break;
    case "reset":
      if (!emulator.game) break;
      emulator.reset();
      ui.closePanels();
      impact();
      break;
    case "tape":
      tape = !tape;
      localStorage.setItem(TAPE_KEY, tape ? "1" : "0");
      stage.cleanScreens = !tape;
      ui.setToggle("tape", tape);
      break;
    case "sound":
      emulator.audio.setMuted(!emulator.audio.muted);
      ui.setToggle("sound", !emulator.audio.muted);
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
  return Promise.all(Array.from({ length: SLOT_COUNT }, (_, i) => storage.getState(game.id, i + 1)));
}

async function showStates() {
  ui.renderSlots(await readStates(), emulator.game !== null);
  ui.show("states");
}

/** The top screen as a PNG data URL, for a slot's picture. */
function thumbnail(): string {
  const thumb = document.createElement("canvas");
  thumb.width = SCREEN_WIDTH;
  thumb.height = SCREEN_HEIGHT;
  const ctx = thumb.getContext("2d") as CanvasRenderingContext2D;
  if (lastFrame) {
    const top = new ImageData(
      new Uint8ClampedArray(lastFrame.subarray(0, SCREEN_WIDTH * SCREEN_HEIGHT * 4)),
      SCREEN_WIDTH,
      SCREEN_HEIGHT,
    );
    ctx.putImageData(top, 0, 0);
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
  await storage.putState(game.id, slot, { data, thumbnail: thumbnail(), created: Date.now() });
  impact();
  ui.message(`saved to slot ${slot}`);
  if (ui.openPanel() === "states") ui.renderSlots(await readStates(), true);
}

async function loadState(slot: number) {
  const game = emulator.game;
  if (!game) return;
  const state = await storage.getState(game.id, slot);
  if (!state) {
    ui.message(`slot ${slot} is empty`);
    return;
  }
  if (!(await emulator.loadState(state.data))) {
    ui.message(`couldn't load slot ${slot}`);
    return;
  }
  ui.closePanels();
  impact();
  ui.message(`loaded slot ${slot}`);
}
