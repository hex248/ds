import { type Material, type Mesh, Object3D, type ShaderMaterial, type Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DS, type DsButton } from "../input/bindings";
import { PALETTE } from "./look";
import { createGlassMaterial, createScreenMaterial, createSurfaceMaterial } from "./materials";

/** Layer of the screens' full resolution legible pass (they are on layer 0 too). */
export const SCREEN_LAYER = 1;

/** How far a pressed button sinks, in model units. */
const PRESS_DEPTH = 0.012;
/** D-pad tilt towards the pressed direction, in radians. */
const DPAD_TILT = 0.12;
/** Rate the device eases between poses, per second. */
const POSE_RATE = 2.2;
/** Rate buttons move, per second. */
const BUTTON_RATE = 30;
/** Self-lit share of the shell's colour. */
const BODY_EMISSION = 0.06;
/** Height of the hinge above the base's underside, in model units (see scripts/model/ds.js). */
const HINGE_HEIGHT = 0.115;

interface Pose {
  /** Tilt of the whole device towards the camera, in radians. */
  tilt: number;
  /** Lid lifted from lying flat open, in radians. */
  lid: number;
}

/** Playing: both screens about 15 degrees off facing the camera. */
const PLAY_POSE: Pose = { tilt: (75 * Math.PI) / 180, lid: (30 * Math.PI) / 180 };
/** No cartridge: half closed, turning slowly. */
const IDLE_POSE: Pose = { tilt: (52 * Math.PI) / 180, lid: (66 * Math.PI) / 180 };

const BUTTON_OBJECTS: Partial<Record<DsButton, string>> = {
  a: "Btn_A",
  b: "Btn_B",
  x: "Btn_X",
  y: "Btn_Y",
  l: "Btn_L",
  r: "Btn_R",
  start: "Btn_Start",
  select: "Btn_Select",
};

interface Button {
  mask: number;
  object: Object3D;
  material: ShaderMaterial;
  restY: number;
  amount: number;
}

const damp = (current: number, target: number, rate: number, dt: number) =>
  target + (current - target) * Math.exp(-rate * dt);

export class Device {
  readonly root = new Object3D();
  readonly screens: { top: Mesh; bottom: Mesh };
  readonly screenMaterials: ShaderMaterial[];

  private lid: Object3D;
  private dpad: Object3D;
  private led: ShaderMaterial;
  private buttons: Button[] = [];
  private pose: Pose = { ...IDLE_POSE };
  private spin = 0;
  private time = 0;
  private ledFlicker = 0;

  playing = false;
  /** -1..1 pointer position, for a little parallax. */
  readonly pointer = { x: 0, y: 0 };

  private constructor(model: Object3D, frame: Texture, idle: Texture) {
    // the device turns about its hinge
    model.position.y = -HINGE_HEIGHT;
    this.root.add(model);

    const surfaces: Record<string, Material> = {
      Body: createSurfaceMaterial(PALETTE.body, BODY_EMISSION),
      Trim: createSurfaceMaterial(PALETTE.trim, 0.12),
      // speaker slots
      Bezel: createSurfaceMaterial(PALETTE.bezel, 0.4),
    };

    const find = (name: string) => {
      const object = model.getObjectByName(name);
      if (!object) throw new Error(`model is missing ${name}`);
      return object;
    };

    model.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as Material).name;
      if (surfaces[name]) mesh.material = surfaces[name];
    });

    // buttons each get their own material, to light up on their own
    const buttonMaterial = () => createSurfaceMaterial(PALETTE.button, 0.05);
    for (const [button, name] of Object.entries(BUTTON_OBJECTS) as [DsButton, string][]) {
      const object = find(name);
      const material =
        name === "Btn_L" || name === "Btn_R" ? createSurfaceMaterial(PALETTE.trim, 0.12) : buttonMaterial();
      (object as Mesh).material = material;
      this.buttons.push({ mask: DS[button], object, material, restY: object.position.y, amount: 0 });
    }
    this.dpad = find("DPad");
    (this.dpad as Mesh).material = buttonMaterial();

    this.led = createSurfaceMaterial(PALETTE.led, 0);
    (find("Led") as Mesh).material = this.led;

    this.lid = find("Lid");

    const top = find("ScreenTop") as Mesh;
    const bottom = find("ScreenBottom") as Mesh;
    this.screenMaterials = [createScreenMaterial(frame, idle, 0), createScreenMaterial(frame, idle, 1)];
    top.material = this.screenMaterials[0];
    bottom.material = this.screenMaterials[1];
    this.screens = { top, bottom };

    // the glass around each screen goes in the full resolution pass with it,
    // so the picture sits flush in a crisp frame
    const glass = createGlassMaterial(PALETTE.bezel, PALETTE.body, BODY_EMISSION);
    for (const name of ["BezelTop", "BezelBottom"]) (find(name) as Mesh).material = glass;
    for (const name of ["ScreenTop", "ScreenBottom", "BezelTop", "BezelBottom"]) find(name).layers.enable(SCREEN_LAYER);
  }

  static async load(url: string, frame: Texture, idle: Texture) {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new Device(gltf.scene, frame, idle);
  }

  /** Briefly flickers the LED, as when the game writes its save. */
  blink() {
    this.ledFlicker = 0.6;
  }

  setCursor(cursor: { x: number; y: number; down: boolean } | null) {
    const value = this.screenMaterials[1].uniforms.uCursor.value;
    if (cursor) value.set(cursor.x, cursor.y, cursor.down ? 1 : 0, 1);
    else value.w = 0;
  }

  update(dt: number, keys: number) {
    this.time += dt;
    const target = this.playing ? PLAY_POSE : IDLE_POSE;
    this.pose.tilt = damp(this.pose.tilt, target.tilt, POSE_RATE, dt);
    this.pose.lid = damp(this.pose.lid, target.lid, POSE_RATE, dt);

    // idle: turn slowly; playing: settle square to the camera
    const sway = this.playing ? 0 : Math.sin(this.time * 0.25) * 0.55;
    this.spin = damp(this.spin, sway, POSE_RATE, dt);
    const parallax = this.playing ? 0.02 : 0.08;
    this.root.rotation.set(this.pose.tilt + this.pointer.y * parallax, this.spin + this.pointer.x * parallax, 0, "YXZ");
    this.root.position.y = this.playing ? 0 : Math.sin(this.time * 0.6) * 0.03;
    this.lid.rotation.x = this.pose.lid;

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

    this.ledFlicker = Math.max(0, this.ledFlicker - dt);
    const flicker = this.ledFlicker > 0 && Math.sin(this.time * 60) > 0 ? 0.3 : 1;
    this.led.uniforms.uGlow.value = this.playing ? 2.2 * flicker : 0;
  }
}
