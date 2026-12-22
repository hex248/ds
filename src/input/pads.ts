import { PAD, STICK_DEADZONE } from "./bindings";

/** Every connected controller read as one, in the standard layout. */
export interface PadState {
  /** Buttons held, as standard button indices (see PAD). */
  pressed: Set<number>;
  left: { x: number; y: number };
  right: { x: number; y: number };
  /** How far the right trigger is pulled, 0..1. */
  trigger: number;
}

/**
 * Where the buttons are on a controller the browser doesn't recognise, in the order linux's xpad
 * driver gives them, which most others follow: the d-pad comes as a pair of axes.
 */
const RAW_BUTTONS: number[] = [
  PAD.south,
  PAD.east,
  PAD.west,
  PAD.north,
  PAD.lb,
  PAD.rb,
  PAD.back,
  PAD.start,
  PAD.home,
  PAD.l3,
  PAD.r3,
];
const RAW_AXES = 8;

/** The further from the middle of two readings. */
const further = (a: number, b: number) => (Math.abs(b) > Math.abs(a) ? b : a);

function read(pad: Gamepad): PadState {
  const { buttons, axes } = pad;
  const held = buttons.flatMap((button, index) => (button.pressed ? [index] : []));
  const [lx = 0, ly = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0, hatX = 0, hatY = 0] = axes;
  if (pad.mapping === "standard" || axes.length < RAW_AXES) {
    return {
      pressed: new Set(held),
      left: { x: lx, y: ly },
      right: { x: a2, y: a3 },
      trigger: buttons[PAD.rt]?.value ?? 0,
    };
  }
  const pressed = new Set<number>(held.flatMap((index) => RAW_BUTTONS[index] ?? []));
  if (hatX < -STICK_DEADZONE) pressed.add(PAD.left);
  if (hatX > STICK_DEADZONE) pressed.add(PAD.right);
  if (hatY < -STICK_DEADZONE) pressed.add(PAD.up);
  if (hatY > STICK_DEADZONE) pressed.add(PAD.down);
  // its triggers are axes too, resting at -1; they read 0 until they've first been moved
  return { pressed, left: { x: lx, y: ly }, right: { x: a3, y: a4 }, trigger: Math.max(a5, 0) };
}

/**
 * Reads whatever controllers are connected, or null when there are none. All of them count: a mouse
 * or keyboard dongle can turn up as a controller that never does anything, ahead of the real one.
 */
export function readPads(): PadState | null {
  const pads = (navigator.getGamepads?.() ?? []).filter((pad): pad is Gamepad => pad?.connected ?? false);
  if (pads.length === 0) return null;
  return pads.map(read).reduce((all, pad) => ({
    pressed: new Set([...all.pressed, ...pad.pressed]),
    left: { x: further(all.left.x, pad.left.x), y: further(all.left.y, pad.left.y) },
    right: { x: further(all.right.x, pad.right.x), y: further(all.right.y, pad.right.y) },
    trigger: Math.max(all.trigger, pad.trigger),
  }));
}
