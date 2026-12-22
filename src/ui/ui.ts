import type { Navigation } from "../input/input";
import type { SaveState } from "../storage/db";
import { renderControls } from "./controls-table";

export type Command = "load" | "eject" | "states" | "controls" | "reset" | "sound" | "consoles";
export type Panel = "menu" | "states" | "controls";

export interface UiEvents {
  command(command: Command): void;
  file(file: File): void;
  /** A panel opened or the last one closed. */
  panelChange(open: boolean): void;
  slotSave(slot: number): void;
  slotLoad(slot: number): void;
  /** The volume slider moved, 0..1. */
  volume(level: number): void;
}

export const SLOT_COUNT = 4;

/** Seconds without mouse movement before the bar fades while playing. */
const BAR_HIDE_AFTER = 2.5;
/** How long a status message stays up, in milliseconds. */
const STATUS_TIME = 3500;

const $ = <T extends Element>(selector: string, root: ParentNode = document) => {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`missing ${selector}`);
  return element;
};

export class Ui {
  private dialogs: Record<Panel, HTMLDialogElement> = {
    menu: $("#menu"),
    states: $("#states"),
    controls: $("#controls"),
  };
  private fileInput = $<HTMLInputElement>(".rom-input");
  private status = $<HTMLElement>(".status");
  private volumeSlider = $<HTMLInputElement>(".volume-slider");
  private statusTimer: ReturnType<typeof setTimeout> | undefined;
  private barTimer: ReturnType<typeof setTimeout> | undefined;
  private dragDepth = 0;
  playing = false;

  constructor(private events: UiEvents) {
    renderControls(this.dialogs.controls);

    this.volumeSlider.addEventListener("input", () => this.events.volume(this.volumeSlider.valueAsNumber));
    // arrow keys on a focused slider are for the slider, not the game
    this.volumeSlider.addEventListener("keydown", (event) => event.stopPropagation());

    document.addEventListener("click", (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-command], [data-close]");
      if (!target) return;
      if (target.hasAttribute("data-close")) {
        target.closest("dialog")?.close();
        return;
      }
      this.events.command(target.dataset.command as Command);
    });

    for (const dialog of Object.values(this.dialogs)) {
      dialog.addEventListener("close", () => this.events.panelChange(this.openPanel() !== null));
      // a click on the backdrop (the dialog itself, outside the panel) closes it
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    }

    this.fileInput.addEventListener("change", () => {
      const file = this.fileInput.files?.[0];
      this.fileInput.value = "";
      if (file) this.events.file(file);
    });

    this.bindDrop();
    this.bindBar();
  }

  /** Resolves when the enter gate is pressed, which also unlocks audio. */
  gate(): Promise<void> {
    const gate = $<HTMLElement>(".gate");
    const button = $<HTMLButtonElement>("button", gate);
    button.focus();
    return new Promise((resolve) => {
      button.addEventListener(
        "click",
        () => {
          gate.dataset.state = "fading";
          gate.addEventListener("transitionend", () => (gate.dataset.state = "gone"), { once: true });
          resolve();
        },
        { once: true },
      );
    });
  }

  /** Opens the gate, as pressing its button does. */
  enter() {
    $<HTMLButtonElement>(".gate button").click();
  }

  pickFile() {
    this.fileInput.click();
  }

  openPanel(): Panel | null {
    for (const [name, dialog] of Object.entries(this.dialogs) as [Panel, HTMLDialogElement][]) {
      if (dialog.open) return name;
    }
    return null;
  }

  show(panel: Panel) {
    // one panel at a time
    for (const [name, dialog] of Object.entries(this.dialogs)) if (name !== panel && dialog.open) dialog.close();
    const dialog = this.dialogs[panel];
    if (!dialog.open) dialog.showModal();
    this.events.panelChange(true);
  }

  closePanels() {
    for (const dialog of Object.values(this.dialogs)) if (dialog.open) dialog.close();
  }

  toggleMenu() {
    if (this.openPanel()) this.closePanels();
    else this.show("menu");
  }

  /** Controller navigation within the open panel. */
  navigate(direction: Navigation) {
    const panel = this.openPanel();
    if (!panel) return;
    const dialog = this.dialogs[panel];
    if (direction === "back") {
      dialog.close();
      return;
    }
    const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
    if (buttons.length === 0) return;
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (direction === "activate") {
      buttons[current]?.click();
      return;
    }
    const step = direction === "up" || direction === "left" ? -1 : 1;
    const next = current < 0 ? 0 : (current + step + buttons.length) % buttons.length;
    buttons[next].focus({ focusVisible: true } as FocusOptions);
  }

  message(text: string) {
    this.status.textContent = text;
    this.status.dataset.visible = "";
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => delete this.status.dataset.visible, STATUS_TIME);
  }

  setGameTitle(title: string | null) {
    for (const element of document.querySelectorAll("[data-game-title]")) {
      element.textContent = title ?? "no cartridge";
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-command="reset"]')) {
      button.disabled = title === null;
    }
    // eject only makes sense with a cartridge in, and choosing a console only without one
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-command="eject"]')) {
      button.hidden = title === null;
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-command="consoles"]')) {
      button.hidden = title !== null;
    }
  }

  setToggle(command: "sound", on: boolean) {
    for (const button of document.querySelectorAll<HTMLButtonElement>(`[data-command="${command}"]`)) {
      button.textContent = `${command} ${on ? "on" : "off"}`;
      button.setAttribute("aria-pressed", String(on));
    }
  }

  /** Marks the "consoles" button as showing the console picker, or not. */
  setConsolesOpen(open: boolean) {
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-command="consoles"]')) {
      button.setAttribute("aria-expanded", String(open));
    }
  }

  /** Shows the level on the volume slider, 0..1. */
  setVolume(level: number) {
    this.volumeSlider.value = String(level);
    this.volumeSlider.setAttribute("aria-valuetext", level > 0 ? `${Math.round(level * 100)}%` : "muted");
    this.volumeSlider.style.setProperty("--level", String(level));
  }

  renderSlots(states: (SaveState | undefined)[], enabled: boolean) {
    const list = $<HTMLOListElement>(".slots", this.dialogs.states);
    const format = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
    list.replaceChildren(
      ...states.map((state, index) => {
        const slot = index + 1;
        const item = document.createElement("li");
        item.className = "slot";

        const picture = document.createElement("div");
        picture.className = "slot-picture";
        if (state) {
          const image = document.createElement("img");
          image.src = state.thumbnail;
          image.alt = `top screen when slot ${slot} was saved`;
          picture.append(image);
        } else {
          picture.textContent = "empty";
        }

        const label = document.createElement("p");
        label.className = "slot-label";
        label.textContent = slot === 1 ? "slot 1 · quick" : `slot ${slot}`;

        const time = document.createElement("p");
        time.className = "slot-time";
        time.textContent = state ? format.format(state.created).toLowerCase() : "–";

        const actions = document.createElement("div");
        actions.className = "slot-actions";
        const save = this.slotButton("save", !enabled, () => this.events.slotSave(slot));
        const load = this.slotButton("load", !enabled || !state, () => this.events.slotLoad(slot));
        actions.append(save, load);

        item.append(picture, label, time, actions);
        return item;
      }),
    );
  }

  private slotButton(text: string, disabled: boolean, action: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button";
    button.textContent = text;
    button.disabled = disabled;
    button.addEventListener("click", action);
    return button;
  }

  private bindDrop() {
    const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    window.addEventListener("dragenter", (event) => {
      if (!hasFile(event)) return;
      event.preventDefault();
      this.dragDepth++;
      document.body.dataset.dragging = "";
    });
    window.addEventListener("dragover", (event) => {
      if (hasFile(event)) event.preventDefault();
    });
    window.addEventListener("dragleave", () => {
      this.dragDepth = Math.max(0, this.dragDepth - 1);
      if (this.dragDepth === 0) delete document.body.dataset.dragging;
    });
    window.addEventListener("drop", (event) => {
      event.preventDefault();
      this.dragDepth = 0;
      delete document.body.dataset.dragging;
      const file = event.dataTransfer?.files[0];
      if (file) this.events.file(file);
    });
  }

  private bindBar() {
    const wake = () => {
      delete document.body.dataset.idle;
      clearTimeout(this.barTimer);
      this.barTimer = setTimeout(() => {
        if (this.playing && !this.openPanel()) document.body.dataset.idle = "";
      }, BAR_HIDE_AFTER * 1000);
    };
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    document.addEventListener("focusin", wake);
    wake();
  }
}
