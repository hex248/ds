import { Color } from "three";

/**
 * Fraction of the display resolution the 3D scene renders at. The game
 * screens are drawn separately at full resolution so they stay legible.
 */
export const RENDER_SCALE = 0.25;

/** Highest device pixel ratio rendered; beyond this costs fill rate for nothing. */
export const MAX_DPR = 2;

/** The one hue family: a saturated pink, pale tints of it and a hot near-white. */
export const PALETTE = {
  body: new Color("#c42f66"),
  trim: new Color("#6e1433"),
  button: new Color("#ffc4d5"),
  bezel: new Color("#0c0609"),
  led: new Color("#ffd9e4"),
  /** Light leaking out: flashes, the LED, pressed buttons. */
  hot: new Color(1.0, 0.45, 0.6),
};
