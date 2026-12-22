import {
  CanvasTexture,
  Color,
  EdgesGeometry,
  LinearFilter,
  LineBasicMaterial,
  LineSegments,
  type Material,
  type Mesh,
  MeshBasicMaterial,
  Object3D,
  type ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { GameEvent } from "../emu/protocol";
import type { ConsoleSpec } from "./consoles";
import { SCREEN_LAYER } from "./device";
import { PALETTE } from "./look";
import { createLabelMaterial, createSurfaceMaterial } from "./materials";

/** A cartridge on the shelf: a built-in game, or the ghost that takes the player's own rom. */
export interface CartSpec {
  id: string;
  title: string;
  /** URL of the rom, for built-in games: a ds rom, or a native game's WebAssembly. */
  rom?: string;
  /**
   * SHA-256 of a built-in rom's earlier releases, newest first, for those from when saves were kept
   * under the rom's hash: a save made in one of them is carried over.
   */
  savedUnder?: string[];
  /** Built for this site's 3DS XL (WebAssembly with its own screens), rather than a DS ROM. */
  native?: boolean;
  /** URL of the label art (128x112 pixel art, any scale), for built-in games. */
  label?: string;
  /** A native game's event codes (see game_event in games/shared/source/cart.h), as the site names them. */
  events?: Record<number, GameEvent>;
  /** Typed while a native game runs, jumps straight to its win and the ending after (game_skip_to_win). */
  skipWord?: string;
}

const SHELL = new Color("#5a3446");
const MARK = new Color("#4a2b3b");
const CONTACTS = new Color("#f2c0a8");
/** Height of the drawn label canvas the lettering's sizes are set for. */
const LABEL_LETTERING_HEIGHT = 448;
/** Share of the hover glow the shell gets. */
const HOVER_SHELL_GLOW = 0.25;
/** Crease angle for the ghost's outline, in degrees. */
const GHOST_EDGE_ANGLE = 25;

function labelTexture(texture: Texture) {
  texture.colorSpace = SRGBColorSpace;
  // gltf uvs run top down
  texture.flipY = false;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** The ghost's label: lettering only, so the shell shows through. `hint` says what it takes. */
async function drawGhostLabel(canvas: HTMLCanvasElement, title: string | null, hint: string) {
  const em = Math.min(canvas.height / LABEL_LETTERING_HEIGHT, (canvas.width / 512) * 1.2);
  await document.fonts.load('500 64px "Geist Mono"');
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const line = (text: string, y: number, base: number, color: string) => {
    const size = base * em;
    ctx.font = `500 ${size}px "Geist Mono", ui-monospace, monospace`;
    ctx.letterSpacing = `${size * 0.2}px`;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // letter spacing trails the last glyph; shift back by half of it to centre
    ctx.fillText(text, canvas.width / 2 + size * 0.1, y, canvas.width * 0.9);
  };
  if (title) {
    line(title, canvas.height * 0.45, 52, "#ffd9e4");
    line("your ROM", canvas.height * 0.62, 28, "#ffb3c8aa");
  } else {
    line("your ROM", canvas.height * 0.45, 64, "#ffd9e4");
    line(hint, canvas.height * 0.62, 28, "#ffb3c8aa");
  }
}

export class Cart {
  /** Placed by the director in world space. */
  readonly root = new Object3D();
  /** Meshes the pointer can pick. */
  readonly targets: Object3D[] = [];
  /** 0..1, eased towards 1 while the cartridge is under the pointer. */
  hover = 0;

  private label: ReturnType<typeof createLabelMaterial>;
  private shell: ShaderMaterial | null = null;
  private ghostCanvas: HTMLCanvasElement | null = null;
  private ghostHint = "";

  private constructor(
    readonly spec: CartSpec,
    model: Object3D,
    label: Texture,
    readonly ghost: boolean,
  ) {
    this.root.add(model);
    this.label = createLabelMaterial(label);

    const shell = createSurfaceMaterial(SHELL, 0.05);
    const surfaces: Record<string, Material> = ghost
      ? {}
      : {
          CartShell: shell,
          CartMark: createSurfaceMaterial(MARK, 0.05),
          CartContacts: createSurfaceMaterial(CONTACTS, 0.2),
          CartDark: createSurfaceMaterial(PALETTE.bezel, 0),
        };
    if (!ghost) this.shell = shell;
    const ghostFill = new MeshBasicMaterial({
      color: PALETTE.hot,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
    });
    const ghostLine = new LineBasicMaterial({ color: PALETTE.hot, transparent: true, opacity: 0.85 });

    model.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as Material).name;
      this.targets.push(mesh);
      if (name === "CartLabel") {
        mesh.material = this.label;
        // the label goes in the full resolution pass with the screens, so it stays legible
        mesh.layers.enable(SCREEN_LAYER);
        return;
      }
      if (ghost) {
        // small details on the back would show through and scribble over the label
        if (name !== "CartShell") {
          mesh.visible = false;
          return;
        }
        mesh.material = ghostFill;
        mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry, GHOST_EDGE_ANGLE), ghostLine));
        return;
      }
      if (surfaces[name]) mesh.material = surfaces[name];
    });
  }

  /** A console's cartridges: its built-in games, then the ghost for the player's own (see consoles.ts). */
  static async loadAll(owner: ConsoleSpec, base: string, specs: CartSpec[], ghost: CartSpec) {
    const gltf = await new GLTFLoader().loadAsync(base + owner.cart);
    const loader = new TextureLoader();
    const carts = await Promise.all(
      specs.map(async (spec) => {
        const label = labelTexture(await loader.loadAsync(spec.label ?? ""));
        return new Cart(spec, gltf.scene.clone(true), label, false);
      }),
    );
    const canvas = document.createElement("canvas");
    canvas.width = owner.label.width;
    canvas.height = owner.label.height;
    await drawGhostLabel(canvas, null, owner.hint);
    const ghostCart = new Cart(ghost, gltf.scene.clone(true), labelTexture(new CanvasTexture(canvas)), true);
    ghostCart.ghostCanvas = canvas;
    ghostCart.ghostHint = owner.hint;
    return [...carts, ghostCart];
  }

  /** Writes the player's rom title on the ghost's label, or clears it. */
  async setGhostTitle(title: string | null) {
    if (!this.ghostCanvas) return;
    await drawGhostLabel(this.ghostCanvas, title, this.ghostHint);
    this.label.uniforms.uLabel.value.needsUpdate = true;
  }

  setGlow(amount: number) {
    this.label.uniforms.uGlow.value = amount;
    // the shell only warms a little, or the bloom swallows its shape
    if (this.shell) this.shell.uniforms.uGlow.value = amount * HOVER_SHELL_GLOW;
  }
}
