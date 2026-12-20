import {
  type Color,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  NoColorSpace,
  Object3D,
  type ShaderMaterial,
  type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { frameSize, type ScreenLayout } from "../emu/protocol";
import { DS, type DsButton } from "../input/bindings";
import type { ConsoleSpec } from "./consoles";
import { createGlassMaterial, createScreenMaterial, createSurfaceMaterial } from "./materials";

/** Layer of the screens' full resolution legible pass (they are on layer 0 too). */
export const SCREEN_LAYER = 1;

/** How far a pressed button sinks, in model units. */
const PRESS_DEPTH = 0.012;
/** D-pad tilt towards the pressed direction, in radians. */
const DPAD_TILT = 0.12;
/** How far the circle pad slides towards the pressed direction, in model units. */
const CIRCLE_PAD_TRAVEL = 0.016;
/** Rate buttons move, per second. */
const BUTTON_RATE = 30;
/** How far a device sinks to go out of sight, in world units. */
const AWAY_DROP = 2.6;
/** Self-lit share of the shell's colour. */
const BODY_EMISSION = 0.06;

export interface Pose {
  /** Tilt of the whole device towards the camera, in radians. */
  tilt: number;
  /** Turn about the vertical axis, in radians; 0 faces the camera. */
  spin: number;
  /** Lid lifted from lying flat open, in radians; pi is closed. */
  lid: number;
  /** Height of the hinge in the frame. */
  y: number;
}

interface Button {
  mask: number;
  object: Object3D;
  material: ShaderMaterial;
  restY: number;
  amount: number;
}

const damp = (current: number, target: number, rate: number, dt: number) =>
  target + (current - target) * Math.exp(-rate * dt);

/**
 * A handheld (see consoles.ts): its model, styled by material name, posed by the
 * director, its buttons moving with the player's input and its screens showing the game.
 */
export class Device {
  readonly root = new Object3D();
  /** The top screen, and the bottom one on a DS. */
  readonly screens: { top: Mesh; bottom: Mesh | null };
  readonly screenMaterials: ShaderMaterial[];

  /** The model as loaded; cartridges are placed in its space. */
  readonly model: Object3D;
  /** The handheld cracked into pieces (scripts/model/ds.js), hidden until it's broken; empty if it has none. */
  readonly broken: Object3D;
  readonly pieces: Mesh[] = [];
  /** Set by the director every frame. */
  pose: Pose = { tilt: 0, spin: 0, lid: Math.PI, y: 0 };

  private detail: Texture;
  private lid: Object3D;
  private dpad: Object3D;
  /** The circle pad, on a 3DS. */
  private circlePad: Object3D | null;
  private circlePadRest = { x: 0, z: 0 };
  private led: ShaderMaterial;
  private buttons: Button[] = [];
  private ledFlicker = 0;
  private time = 0;

  playing = false;
  /** -1..1 pointer position, for a little parallax. */
  readonly pointer = { x: 0, y: 0 };
  /** 0 out on the stage, 1 sunk away out of sight while another console is out. */
  away = 0;

  private constructor(
    readonly spec: ConsoleSpec,
    model: Object3D,
    broken: Object3D,
    frame: Texture,
    idle: Texture,
  ) {
    // the device turns about its hinge
    model.position.y = -spec.hingeHeight;
    this.root.scale.setScalar(spec.scale);
    this.root.add(model);
    this.model = model;
    broken.position.y = -spec.hingeHeight;
    broken.visible = false;
    this.root.add(broken);
    this.broken = broken;

    // the model carries its baked detail atlas as its materials' base colour
    // texture (scripts/model/detail.js); the pieces share the same atlas
    const maps: Texture[] = [];
    model.traverse((object) => {
      const map = ((object as Mesh).material as MeshStandardMaterial | undefined)?.map;
      if (map) maps.push(map);
    });
    const detail = maps[0];
    if (!detail) throw new Error("model is missing its detail texture");
    detail.colorSpace = NoColorSpace;
    this.detail = detail;
    const palette = spec.palette;
    const surface = (color: Color, emission: number) =>
      createSurfaceMaterial(color, emission, { detail, toneColor: palette.trim });

    const surfaces: Record<string, Material> = {
      Body: surface(palette.body, BODY_EMISSION),
      Trim: surface(palette.trim, 0.12),
      // speaker grilles, camera and the slot
      Bezel: surface(palette.bezel, 0.4),
      // buttons with no input of their own (home, power, the light)
      Button: surface(palette.button, 0.05),
    };

    const find = (name: string) => {
      const object = model.getObjectByName(name);
      if (!object) throw new Error(`model is missing ${name}`);
      return object;
    };
    const findOptional = (name: string) => model.getObjectByName(name) ?? null;

    model.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as Material).name;
      if (surfaces[name]) mesh.material = surfaces[name];
    });

    // buttons each get their own material, to light up on their own
    const buttonMaterial = () => surface(palette.button, 0.05);
    for (const [button, name] of Object.entries(spec.buttons) as [DsButton, string][]) {
      const object = find(name);
      const material = name === "Btn_L" || name === "Btn_R" ? surface(palette.trim, 0.12) : buttonMaterial();
      (object as Mesh).material = material;
      this.buttons.push({ mask: DS[button], object, material, restY: object.position.y, amount: 0 });
    }
    this.dpad = find("DPad");
    (this.dpad as Mesh).material = buttonMaterial();
    this.circlePad = findOptional("CirclePad");
    if (this.circlePad) {
      (this.circlePad as Mesh).material = buttonMaterial();
      this.circlePadRest = { x: this.circlePad.position.x, z: this.circlePad.position.z };
    }

    this.led = surface(palette.led, 0);
    (find("Led") as Mesh).material = this.led;

    this.lid = find("Lid");

    const top = find("ScreenTop") as Mesh;
    const bottom = findOptional("ScreenBottom") as Mesh | null;
    this.screenMaterials = [createScreenMaterial(frame, idle, 0)];
    top.material = this.screenMaterials[0];
    if (bottom) {
      this.screenMaterials.push(createScreenMaterial(frame, idle, 1));
      bottom.material = this.screenMaterials[1];
    }
    this.screens = { top, bottom };

    // the glass around each screen goes in the full resolution pass with it,
    // so the picture sits flush in a crisp frame
    const glass = createGlassMaterial(palette.bezel, palette.body, BODY_EMISSION);
    for (const name of ["ScreenTop", "ScreenBottom", "BezelTop", "BezelBottom"]) {
      const part = findOptional(name);
      if (!part) continue;
      if (name.startsWith("Bezel")) (part as Mesh).material = glass;
      part.layers.enable(SCREEN_LAYER);
    }
  }

  static async load(spec: ConsoleSpec, base: string, frame: Texture, idle: Texture) {
    const loader = new GLTFLoader();
    const [gltf, pieces] = await Promise.all([
      loader.loadAsync(base + spec.model),
      spec.pieces ? loader.loadAsync(base + spec.pieces) : null,
    ]);
    const device = new Device(spec, gltf.scene, pieces?.scene ?? new Object3D(), frame, idle);
    device.stylePieces();
    return device;
  }

  /**
   * The pieces look like the handheld, screens dark. Each piece gets its own
   * materials, so one can glow under the pointer on its own.
   */
  private stylePieces() {
    const palette = this.spec.palette;
    const surface = (color: Color, emission: number) =>
      createSurfaceMaterial(color, emission, { detail: this.detail, toneColor: palette.trim });
    const style = (name: string) => {
      switch (name) {
        case "Trim":
          return surface(palette.trim, 0.12);
        case "Bezel":
        case "Screen":
          return surface(palette.bezel, 0.1);
        case "Button":
        case "Led":
          return surface(palette.button, 0.05);
        default:
          return surface(palette.body, BODY_EMISSION);
      }
    };
    for (const child of this.broken.children) {
      const piece = child as Mesh;
      if (!piece.isMesh && !child.children.length) continue;
      const cache = new Map<string, ShaderMaterial>();
      child.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh) return;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const styled = materials.map((m) => {
          const name = (m as Material).name;
          if (!cache.has(name)) cache.set(name, style(name));
          return cache.get(name) as ShaderMaterial;
        });
        mesh.material = Array.isArray(mesh.material) ? styled : styled[0];
      });
      (child as Mesh).userData.materials = [...cache.values()];
      this.pieces.push(child as Mesh);
    }
  }

  /** Lights up a piece of the broken handheld, 0..1. */
  glowPiece(piece: Object3D, amount: number) {
    for (const m of piece.userData.materials as ShaderMaterial[]) m.uniforms.uGlow.value = amount;
  }

  /** Swaps the whole handheld for its pieces, or back. */
  setBroken(broken: boolean) {
    this.model.visible = !broken;
    this.broken.visible = broken;
  }

  /**
   * Points the screens at their part of a frame laid out as `layout`. A wide
   * top screen (a native 3DS game's) fills the whole top LCD, where a DS
   * picture sits in its middle.
   */
  setLayout(layout: ScreenLayout, frame: Texture) {
    const size = frameSize(layout);
    const screens = [layout.top, layout.bottom];
    // as many as the device has: the gba sp's one shows the top of the frame
    this.screenMaterials.forEach((material, index) => {
      const screen = screens[index];
      const uniforms = material.uniforms;
      uniforms.uFrame.value = frame;
      uniforms.uFrameSize.value = [size.width, size.height];
      uniforms.uRect.value.set(
        0,
        index === 0 ? 0 : layout.top.height / size.height,
        screen.width / size.width,
        screen.height / size.height,
      );
      uniforms.uPicture.value = [screen.width, screen.height];
    });
    const top = this.screens.top;
    const native = this.spec.screen;
    if (this.spec.fit === "window") {
      // the quad lies flat in its own xz plane: shrink it to the picture, pixel for pixel
      top.scale.x = Math.min(1, layout.top.width / native.width);
      top.scale.z = Math.min(1, layout.top.height / native.height);
    } else {
      top.scale.x = layout.top.width / layout.top.height / (native.width / native.height);
    }
  }

  /** Briefly flickers the LED, as when the game writes its save. */
  blink() {
    this.ledFlicker = 0.6;
  }

  setCursor(cursor: { x: number; y: number; down: boolean } | null) {
    const touchScreen = this.screenMaterials[1];
    if (!touchScreen) return;
    const value = touchScreen.uniforms.uCursor.value;
    if (cursor) value.set(cursor.x, cursor.y, cursor.down ? 1 : 0, 1);
    else value.w = 0;
  }

  /** Places the device from its pose, with a little parallax from the pointer. */
  applyPose() {
    const parallax = this.playing ? 0.02 : 0.06;
    const { tilt, spin, lid, y } = this.pose;
    this.root.rotation.set(tilt + this.pointer.y * parallax, spin + this.pointer.x * parallax, 0, "YXZ");
    // sinking away, it drops out of the frame and into the dark
    this.root.position.y = y - this.away * this.away * AWAY_DROP;
    this.root.visible = this.away < 0.999;
    this.lid.rotation.x = lid;
  }

  update(dt: number, keys: number) {
    this.time += dt;
    this.applyPose();

    for (const button of this.buttons) {
      const pressed = (keys & button.mask) !== 0;
      button.amount = damp(button.amount, pressed ? 1 : 0, BUTTON_RATE, dt);
      button.object.position.y = button.restY - button.amount * PRESS_DEPTH;
      button.material.uniforms.uGlow.value = button.amount * 0.9;
    }

    const dx = (keys & DS.right ? 1 : 0) - (keys & DS.left ? 1 : 0);
    const dy = (keys & DS.down ? 1 : 0) - (keys & DS.up ? 1 : 0);
    this.dpad.rotation.z = damp(this.dpad.rotation.z, -dx * DPAD_TILT, BUTTON_RATE, dt);
    this.dpad.rotation.x = damp(this.dpad.rotation.x, dy * DPAD_TILT, BUTTON_RATE, dt);
    (this.dpad as Mesh<never, ShaderMaterial>).material.uniforms.uGlow.value = dx || dy ? 0.6 : 0;
    // the circle pad slides with the same input (towards the player is +z)
    const pad = this.circlePad;
    if (pad) {
      pad.position.x = damp(pad.position.x, this.circlePadRest.x + dx * CIRCLE_PAD_TRAVEL, BUTTON_RATE, dt);
      pad.position.z = damp(pad.position.z, this.circlePadRest.z + dy * CIRCLE_PAD_TRAVEL, BUTTON_RATE, dt);
      (pad as Mesh<never, ShaderMaterial>).material.uniforms.uGlow.value = dx || dy ? 0.6 : 0;
    }

    this.ledFlicker = Math.max(0, this.ledFlicker - dt);
    const flicker = this.ledFlicker > 0 && Math.sin(this.time * 60) > 0 ? 0.3 : 1;
    this.led.uniforms.uGlow.value = this.playing ? 2.2 * flicker : 0;
  }
}
