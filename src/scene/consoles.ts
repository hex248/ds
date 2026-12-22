import { Color, Euler, Matrix4, Quaternion, Vector3 } from "three";
import { DS_LAYOUT, type ScreenLayout } from "../emu/protocol";
import type { DsButton } from "../input/bindings";
import type { Pose } from "./device";

/**
 * The handhelds the site plays, and what the scene needs to know about each: its
 * models (scripts/model), how it's coloured, where its parts and slot are, how it
 * stands on the shelf and in play, and which games it takes.
 */

export type ConsoleId = "ds" | "gbasp";

export interface Palette {
  body: Color;
  trim: Color;
  button: Color;
  bezel: Color;
  led: Color;
}

export interface ConsoleSpec {
  id: ConsoleId;
  /** As the selector shows it. */
  name: string;
  model: string;
  /** The handheld cracked into pieces, for the ending (the DS only). */
  pieces?: string;
  cart: string;
  /** Size of the model against the DS's, so both fill the frame alike. */
  scale: number;
  /** Height of the hinge above the base's underside, in model units (see the model's script). */
  hingeHeight: number;
  palette: Palette;
  /** The model's button for each input it has. */
  buttons: Partial<Record<DsButton, string>>;
  /** The top screen's quad is drawn this many pixels across and down. */
  screen: { width: number; height: number };
  /**
   * How a smaller picture fills the top screen: "stretch" widens the quad to the
   * picture's shape (a DS game on the wide 3DS top screen is pillarboxed by it),
   * "window" shows it pixel for pixel in the middle, as a Game Boy game on the SP.
   */
  fit: "stretch" | "window";
  /** The screens before a game says otherwise. */
  layout: ScreenLayout;
  /** On the shelf (the slot towards the camera), closed facing the camera, and in play. */
  poses: { shelf: Pose; front: Pose; play: Pose };
  /** A seated cartridge in the device's model space, and where it lines up before going in. */
  seated: Matrix4;
  entry: Matrix4;
  /** Scale of cartridges on the shelf, and the distance between their middles. */
  shelfScale: number;
  shelfSpacing: number;
  /** The player's own games: the files it takes, and the ghost cartridge's hint. */
  extensions: string[];
  hint: string;
  /** The ghost's label canvas, in the label quad's shape. */
  label: { width: number; height: number };
}

const TURN = Math.PI * 2;
const MM = 1.4 / 156;

/** A cartridge at (0, y, z) in the device's model space, turned `turn`. */
const at = (y: number, z: number, turn: Euler) =>
  new Matrix4().compose(new Vector3(0, y, z), new Quaternion().setFromEuler(turn), new Vector3(1, 1, 1));

export const CONSOLES: Record<ConsoleId, ConsoleSpec> = {
  ds: {
    id: "ds",
    name: "3DS XL",
    model: "models/ds.glb",
    pieces: "models/ds-pieces.glb",
    cart: "models/cart.glb",
    scale: 1,
    hingeHeight: 0.115,
    palette: {
      body: new Color("#c42f66"),
      trim: new Color("#6e1433"),
      button: new Color("#ffc4d5"),
      bezel: new Color("#0c0609"),
      led: new Color("#ffd9e4"),
    },
    buttons: {
      a: "Btn_A",
      b: "Btn_B",
      x: "Btn_X",
      y: "Btn_Y",
      l: "Btn_L",
      r: "Btn_R",
      start: "Btn_Start",
      select: "Btn_Select",
    },
    screen: { width: 256, height: 192 },
    fit: "stretch",
    layout: DS_LAYOUT,
    poses: {
      // the closed device from behind, its slot towards the camera, low in the frame
      shelf: { tilt: -0.72, spin: Math.PI, lid: Math.PI, y: -0.32 },
      front: { tilt: 0.95, spin: TURN, lid: Math.PI, y: 0 },
      // both screens about 15 degrees off facing the camera
      play: { tilt: (75 * Math.PI) / 180, spin: TURN, lid: (30 * Math.PI) / 180, y: 0 },
    },
    // in the slot in the back face, label down, as on a real DS Lite
    seated: at(0.047, 0.184 - 0.012, new Euler(0, 0, Math.PI)),
    entry: at(0.047, -0.32, new Euler(0, 0, Math.PI)),
    shelfScale: 1.4,
    shelfSpacing: 0.7,
    extensions: [".nds"],
    hint: "pick or drop a .nds",
    label: { width: 512, height: 448 },
  },
  gbasp: {
    id: "gbasp",
    name: "GBA SP",
    model: "models/gbasp.glb",
    cart: "models/gba-cart.glb",
    // as tall open as the ds, so it fills the frame the same
    scale: 1.15,
    hingeHeight: (14 + 5.15) * MM,
    palette: {
      // darker than the plastic itself: the site's rim light and glow lift it to silver
      body: new Color("#79808b"),
      trim: new Color("#45484f"),
      button: new Color("#5a5f68"),
      bezel: new Color("#0a0a0c"),
      led: new Color("#ff5a3c"),
    },
    buttons: {
      a: "Btn_A",
      b: "Btn_B",
      l: "Btn_L",
      r: "Btn_R",
      start: "Btn_Start",
      select: "Btn_Select",
    },
    screen: { width: 240, height: 160 },
    fit: "window",
    layout: { top: { width: 240, height: 160 }, bottom: { width: 0, height: 0 } },
    poses: {
      // closed from the front, its slot towards the camera and its lid tipped up to show
      shelf: { tilt: 0.42, spin: 0, lid: Math.PI, y: -0.02 },
      front: { tilt: 0.95, spin: TURN, lid: Math.PI, y: 0 },
      play: { tilt: (72 * Math.PI) / 180, spin: TURN, lid: (32 * Math.PI) / 180, y: 0.05 },
    },
    // in the slot along the front edge, label down. the slot is a black panel on the front
    // face, not a hole, so the cartridge's end stands a little proud of it to be seen
    seated: at(5.5 * MM, (79.5 - 17.5 + 3) * MM, new Euler(Math.PI, 0, 0)),
    entry: at(5.5 * MM, (79.5 + 17.5 + 30) * MM, new Euler(Math.PI, 0, 0)),
    shelfScale: 1.05,
    shelfSpacing: 0.78,
    extensions: [".gba", ".gb", ".gbc"],
    hint: "pick or drop a .gba",
    label: { width: 768, height: 341 },
  },
};

/** The console that plays a file, by its extension, or null if none does. */
export function consoleFor(fileName: string): ConsoleId | null {
  const name = fileName.toLowerCase();
  for (const spec of Object.values(CONSOLES)) {
    if (spec.extensions.some((extension) => name.endsWith(extension))) return spec.id;
  }
  return null;
}
