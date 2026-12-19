/**
 * Every control, for both input types. The controls menu is generated from
 * this table, so what it lists is always what the code does.
 */

/** Bit of each DS input in the core's key mask (see ds_run_frame in core/bridge.cpp). */
export const DS = {
  right: 1 << 0,
  left: 1 << 1,
  down: 1 << 2,
  up: 1 << 3,
  select: 1 << 4,
  start: 1 << 5,
  b: 1 << 6,
  a: 1 << 7,
  y: 1 << 8,
  x: 1 << 9,
  l: 1 << 10,
  r: 1 << 11,
  mic: 1 << 14,
} as const;

export type DsButton = keyof typeof DS;
export type Action = "menu" | "quick-save" | "quick-load";

/** Standard Gamepad API button indices. */
export const PAD = {
  south: 0,
  east: 1,
  west: 2,
  north: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  back: 8,
  start: 9,
  l3: 10,
  r3: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
  home: 16,
} as const;

export interface Binding {
  label: string;
  /** KeyboardEvent.code values. */
  keys: string[];
  /** Gamepad button indices. */
  pad: number[];
  /** How the controller column reads, when it isn't just buttons. */
  padLabel?: string;
}

export const DS_BINDINGS: Record<DsButton, Binding> = {
  up: { label: "d-pad up", keys: ["ArrowUp"], pad: [PAD.up], padLabel: "d-pad / left stick" },
  down: { label: "d-pad down", keys: ["ArrowDown"], pad: [PAD.down], padLabel: "d-pad / left stick" },
  left: { label: "d-pad left", keys: ["ArrowLeft"], pad: [PAD.left], padLabel: "d-pad / left stick" },
  right: { label: "d-pad right", keys: ["ArrowRight"], pad: [PAD.right], padLabel: "d-pad / left stick" },
  a: { label: "a", keys: ["KeyX"], pad: [PAD.south] },
  b: { label: "b", keys: ["KeyZ"], pad: [PAD.east] },
  x: { label: "x", keys: ["KeyS"], pad: [PAD.west] },
  y: { label: "y", keys: ["KeyA"], pad: [PAD.north] },
  l: { label: "l", keys: ["KeyQ"], pad: [PAD.lb] },
  r: { label: "r", keys: ["KeyW"], pad: [PAD.rb] },
  start: { label: "start", keys: ["Enter"], pad: [PAD.start] },
  select: { label: "select", keys: ["ShiftLeft", "ShiftRight"], pad: [PAD.back] },
  mic: { label: "blow into mic", keys: ["KeyM"], pad: [PAD.r3] },
};

export const ACTION_BINDINGS: Record<Action, Binding> = {
  menu: { label: "menu", keys: ["Escape"], pad: [PAD.l3, PAD.home] },
  "quick-save": { label: "save state", keys: ["F2"], pad: [] },
  "quick-load": { label: "load state", keys: ["F4"], pad: [] },
};

/** Touch screen, which has no single binding. */
export const TOUCH_HELP = {
  keyboard: "mouse on the lower screen",
  controller: "right stick to aim, right trigger to touch",
};

/** Left stick deflection that counts as a d-pad press. */
export const STICK_DEADZONE = 0.5;
/** Right stick deflection below which the stylus doesn't move. */
export const CURSOR_DEADZONE = 0.15;
/** Stylus speed at full right stick deflection, in DS pixels per second. */
export const CURSOR_SPEED = 260;
/** Trigger value that counts as pressed. */
export const TRIGGER_THRESHOLD = 0.4;

const KEY_NAMES: Record<string, string> = {
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  ShiftLeft: "shift",
  ShiftRight: "shift",
  Enter: "enter",
  Escape: "esc",
};

const PAD_NAMES: Record<number, string> = {
  [PAD.south]: "a / cross",
  [PAD.east]: "b / circle",
  [PAD.west]: "x / square",
  [PAD.north]: "y / triangle",
  [PAD.lb]: "left bumper",
  [PAD.rb]: "right bumper",
  [PAD.lt]: "left trigger",
  [PAD.rt]: "right trigger",
  [PAD.back]: "view / share",
  [PAD.start]: "menu / options",
  [PAD.l3]: "left stick press",
  [PAD.r3]: "right stick press",
  [PAD.up]: "d-pad up",
  [PAD.down]: "d-pad down",
  [PAD.left]: "d-pad left",
  [PAD.right]: "d-pad right",
  [PAD.home]: "home",
};

export function keyName(code: string): string {
  return KEY_NAMES[code] ?? code.replace(/^Key|^Digit/, "").toLowerCase();
}

export function describeKeys(binding: Binding): string {
  return [...new Set(binding.keys.map(keyName))].join(" / ") || "–";
}

export function describePad(binding: Binding): string {
  return binding.padLabel ?? (binding.pad.map((b) => PAD_NAMES[b]).join(" / ") || "–");
}
