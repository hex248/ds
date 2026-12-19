import type { TouchInput } from "../emu/protocol";
import { DS_LAYOUT, type ScreenSize } from "../emu/protocol";
import {
  ACTION_BINDINGS,
  type Action,
  CURSOR_DEADZONE,
  CURSOR_SPEED,
  DS,
  DS_BINDINGS,
  type DsButton,
  PAD,
  STICK_DEADZONE,
  TRIGGER_THRESHOLD,
} from "./bindings";

export type Navigation = "up" | "down" | "left" | "right" | "activate" | "back";

export interface InputEvents {
  action(action: Action): void;
  /** Controller presses while a menu has focus. */
  navigate(direction: Navigation): void;
}

export interface InputState {
  keys: number;
  touch: TouchInput;
  /** Controller stylus position in DS pixels, or null when it isn't in use. */
  cursor: { x: number; y: number; down: boolean } | null;
}

const NAVIGATION: [number, Navigation][] = [
  [PAD.up, "up"],
  [PAD.down, "down"],
  [PAD.left, "left"],
  [PAD.right, "right"],
  [PAD.south, "activate"],
  [PAD.east, "back"],
];

/** Seconds of stylus inactivity before the controller cursor hides. */
const CURSOR_HIDE_AFTER = 4;

/**
 * Merges keyboard, gamepad and pointer input into the DS key mask and touch
 * position, and raises menu actions on their own.
 */
export class Input {
  /** When true, controller presses navigate menus instead of reaching the game. */
  menuOpen = false;
  /** Touch from the mouse or a finger on the lower screen, set by the scene. */
  pointerTouch: TouchInput = null;

  private held = new Set<string>();
  private padPrevious = new Set<number>();
  private stickPrevious: Navigation | null = null;
  /** The touch screen's size in pixels, for the controller stylus. */
  private touchArea: ScreenSize = DS_LAYOUT.bottom;
  private cursor = { x: DS_LAYOUT.bottom.width / 2, y: DS_LAYOUT.bottom.height / 2, idle: Infinity };

  constructor(private events: InputEvents) {
    window.addEventListener("keydown", (event) => this.onKey(event, true));
    window.addEventListener("keyup", (event) => this.onKey(event, false));
    // keys held while the window loses focus would otherwise stick
    window.addEventListener("blur", () => this.held.clear());
  }

  private onKey(event: KeyboardEvent, down: boolean) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    const typing = target?.closest("input, textarea, select");
    if (typing) return;

    if (down) {
      for (const [action, binding] of Object.entries(ACTION_BINDINGS) as [Action, (typeof ACTION_BINDINGS)[Action]][]) {
        if (!binding.keys.includes(event.code)) continue;
        // escape is the dialog's own close key; let it handle that itself
        if (action === "menu" && this.menuOpen) return;
        event.preventDefault();
        if (!event.repeat) this.events.action(action);
        return;
      }
    }

    if (this.menuOpen) return;
    const isGameKey = Object.values(DS_BINDINGS).some((b) => b.keys.includes(event.code));
    if (!isGameKey) return;
    event.preventDefault();
    if (down) this.held.add(event.code);
    else this.held.delete(event.code);
  }

  /** Call once per animation frame. */
  poll(dt: number): InputState {
    let keys = 0;
    for (const [button, binding] of Object.entries(DS_BINDINGS) as [DsButton, (typeof DS_BINDINGS)[DsButton]][]) {
      if (binding.keys.some((code) => this.held.has(code))) keys |= DS[button];
    }

    const pad = this.readPad();
    let padTouch = false;
    if (pad) {
      const pressed = new Set(pad.buttons.flatMap((b, i) => (b.pressed ? [i] : [])));
      this.padActions(pressed);

      if (this.menuOpen) {
        this.padNavigate(pressed, pad.axes);
      } else {
        for (const [button, binding] of Object.entries(DS_BINDINGS) as [DsButton, (typeof DS_BINDINGS)[DsButton]][]) {
          if (binding.pad.some((index) => pressed.has(index))) keys |= DS[button];
        }
        const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
        if (lx < -STICK_DEADZONE) keys |= DS.left;
        if (lx > STICK_DEADZONE) keys |= DS.right;
        if (ly < -STICK_DEADZONE) keys |= DS.up;
        if (ly > STICK_DEADZONE) keys |= DS.down;
        padTouch = this.moveCursor(rx, ry, (pad.buttons[PAD.rt]?.value ?? 0) > TRIGGER_THRESHOLD, dt);
      }
      this.padPrevious = pressed;
    }

    const showCursor = this.cursor.idle < CURSOR_HIDE_AFTER;
    const cursor = showCursor ? { x: this.cursor.x, y: this.cursor.y, down: padTouch } : null;
    const touch =
      this.pointerTouch ?? (padTouch ? { x: Math.round(this.cursor.x), y: Math.round(this.cursor.y) } : null);
    return { keys, touch, cursor };
  }

  private readPad(): Gamepad | null {
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (pad?.connected) return pad;
    }
    return null;
  }

  private padActions(pressed: Set<number>) {
    for (const [action, binding] of Object.entries(ACTION_BINDINGS) as [Action, (typeof ACTION_BINDINGS)[Action]][]) {
      if (binding.pad.some((index) => pressed.has(index) && !this.padPrevious.has(index))) this.events.action(action);
    }
  }

  private padNavigate(pressed: Set<number>, axes: readonly number[]) {
    for (const [index, direction] of NAVIGATION) {
      if (pressed.has(index) && !this.padPrevious.has(index)) this.events.navigate(direction);
    }
    const [lx = 0, ly = 0] = axes;
    let stick: Navigation | null = null;
    if (ly < -STICK_DEADZONE) stick = "up";
    else if (ly > STICK_DEADZONE) stick = "down";
    else if (lx < -STICK_DEADZONE) stick = "left";
    else if (lx > STICK_DEADZONE) stick = "right";
    if (stick && stick !== this.stickPrevious) this.events.navigate(stick);
    this.stickPrevious = stick;
  }

  /** Sizes the controller stylus's range to the running game's touch screen, and centres it. */
  setTouchArea(area: ScreenSize) {
    this.touchArea = area;
    this.cursor.x = area.width / 2;
    this.cursor.y = area.height / 2;
  }

  /** Moves the controller stylus; returns whether it is touching. */
  private moveCursor(x: number, y: number, trigger: boolean, dt: number): boolean {
    const magnitude = Math.hypot(x, y);
    this.cursor.idle += dt;
    if (magnitude > CURSOR_DEADZONE) {
      // rescale past the deadzone so slow aiming is possible
      const speed = ((magnitude - CURSOR_DEADZONE) / (1 - CURSOR_DEADZONE)) * CURSOR_SPEED * dt;
      const { width, height } = this.touchArea;
      this.cursor.x = Math.min(width - 1, Math.max(0, this.cursor.x + (x / magnitude) * speed));
      this.cursor.y = Math.min(height - 1, Math.max(0, this.cursor.y + (y / magnitude) * speed));
      this.cursor.idle = 0;
    }
    if (trigger) this.cursor.idle = 0;
    return trigger;
  }
}
