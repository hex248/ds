import {
  DataTexture,
  HalfFloatType,
  LinearFilter,
  MeshBasicMaterial,
  NearestFilter,
  type Object3D,
  PerspectiveCamera,
  Raycaster,
  RGBAFormat,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { DS_LAYOUT, frameSize, type ScreenLayout, type TouchInput } from "../emu/protocol";
import { Cart, type CartSpec } from "./carts";
import { CONSOLES, type ConsoleId } from "./consoles";
import { Device, SCREEN_LAYER } from "./device";
import { Director } from "./director";
import { createIdleCard } from "./idle-card";
import { MAX_DPR, RENDER_SCALE } from "./look";
import { screenSharp } from "./materials";
import { createPost } from "./post";
import { Selector } from "./selector";
import { sharedUniforms } from "./shared-uniforms";
import { TRACKING_WIDTH, trackingPosition } from "./tracking";
import { Wraith } from "./wraith";

const FOV = 30;

/**
 * Layer of things in front of everything, the screens included (an ending's wisps): drawn into the low
 * resolution scene for its glow, then again over the screens at full resolution. They stay out of the
 * depth pass that hides the screens behind the body, which would punch their whole quads out of them.
 */
export const OVERLAY_LAYER = 2;

function createFrameTexture(layout: ScreenLayout) {
  const { width, height } = frameSize(layout);
  const texture = new DataTexture(new Uint8Array(width * height * 4), width, height, RGBAFormat);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}
/** Model units kept in view around the open device (it is 1.4 wide, about 1.7 tall). */
const FRAME_WIDTH = 1.75;
const FRAME_HEIGHT = 2.15;
const FLASH_PEAK = 0.85;
/** Exponential decay time constant of a flash, in seconds. */
const FLASH_DECAY = 0.25;
/** Backlight with no cartridge in, 0..1. */
const IDLE_POWER = 0.45;
/** Rate the backlight follows its target, per second. */
const POWER_RATE = 3;

export interface StageEvents {
  /** Mouse or finger on the lower screen, in DS pixels, or null when lifted. */
  touch(touch: TouchInput): void;
  /** A cartridge on the shelf was clicked or tapped. */
  pick(cart: Cart): void;
  /** A console in the selector was clicked or tapped. */
  chooseConsole(id: ConsoleId): void;
  /** Called every animation frame before drawing; dt in seconds. */
  frame(dt: number): void;
  /** The tracking band has started to pass the middle of the frame. */
  trackingPass(): void;
}

/** What goes on a console's shelf: its built-in games and the ghost for the player's own. */
export type Shelves = Record<ConsoleId, { carts: CartSpec[]; ghost: CartSpec }>;

/** A console on the stage: its handheld and the director that moves it and its shelf. */
interface Seat {
  device: Device;
  director: Director;
  /** 0 put away, 1 out; eased towards whether it's the chosen one. */
  out: number;
}

/** Seconds a console takes to sink away, or come out, when another is chosen. */
const SWAP_TIME = 1.1;

const easeInOut = (t: number) => t * t * (3 - 2 * t);

const offscreenTarget = (type?: typeof HalfFloatType) =>
  new WebGLRenderTarget(1, 1, { type, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true });

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly wraith: Wraith;
  /** The console out on the stage; the others are put away. */
  active: ConsoleId = "ds";
  private seats: Record<ConsoleId, Seat>;
  private swapped: (() => void) | null = null;
  readonly selector: Selector;
  /**
   * Objects the pointer can pick out, while something needs them (the broken
   * handheld's pieces); hover is told what's under the pointer.
   */
  picker: { targets: Object3D[]; hover(object: Object3D | null): void; pick(object: Object3D): void } | null = null;
  /** How far the camera has crept in towards the device, 0..1; negative pulls it back. */
  push = 0;
  /** How far the camera has risen, in world units, looking straight ahead still. */
  lift = 0;
  private shakeAmount = 0;
  private baseDistance = 4;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  private post = createPost();
  private frameTexture: DataTexture;
  private layout: ScreenLayout = DS_LAYOUT;
  private low = offscreenTarget(HalfFloatType);
  private tape = offscreenTarget(HalfFloatType);
  private screens = offscreenTarget(HalfFloatType);
  private depthOnly = new MeshBasicMaterial({ colorWrite: false });
  private raycaster = new Raycaster();
  private flashAt = -Infinity;
  private power = 0;
  private gameMix = 0;
  private last = performance.now();
  private touching = false;
  private trackingAt = 0;

  private constructor(
    canvas: HTMLCanvasElement,
    consoles: Record<ConsoleId, { device: Device; carts: Cart[] }>,
    wraith: Wraith,
    frameTexture: DataTexture,
    private events: StageEvents,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x000000, 1);
    this.frameTexture = frameTexture;
    const seat = ({ device, carts }: { device: Device; carts: Cart[] }, out: number): Seat => {
      this.scene.add(device.root);
      for (const cart of carts) this.scene.add(cart.root);
      return { device, director: new Director(device, carts), out };
    };
    this.seats = { ds: seat(consoles.ds, 1), gbasp: seat(consoles.gbasp, 0) };
    this.place(this.seats.gbasp);
    this.wraith = wraith;
    this.scene.add(wraith.root);
    this.selector = new Selector(Object.values(this.seats).map((s) => s.device));
    this.selector.selected = this.active;
    this.scene.add(this.selector.root);

    this.tape.texture.minFilter = NearestFilter;
    this.tape.texture.magFilter = NearestFilter;
    this.tape.depthBuffer = false;
    // the screens are full resolution already; nearest keeps them sharp as they sway
    this.screens.texture.minFilter = NearestFilter;
    this.screens.texture.magFilter = NearestFilter;
    this.post.tape.material.uniforms.uScene.value = this.low.texture;
    this.post.composite.material.uniforms.uTape.value = this.tape.texture;
    this.post.composite.material.uniforms.uScreens.value = this.screens.texture;

    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.bindPointer(canvas);
    this.renderer.setAnimationLoop(() => this.render());
  }

  static async create(canvas: HTMLCanvasElement, events: StageEvents, shelves: Shelves) {
    const frameTexture = createFrameTexture(DS_LAYOUT);
    const idle = createIdleCard();
    const base = import.meta.env.BASE_URL;
    const load = async (id: ConsoleId) => {
      const spec = CONSOLES[id];
      const [device, carts] = await Promise.all([
        Device.load(spec, base, frameTexture, idle),
        Cart.loadAll(spec, base, shelves[id].carts, shelves[id].ghost),
      ]);
      return { device, carts };
    };
    const [ds, gbasp, wraith] = await Promise.all([load("ds"), load("gbasp"), Wraith.load(`${base}models/wraith.glb`)]);
    return new Stage(canvas, { ds, gbasp }, wraith, frameTexture, events);
  }

  /** The handheld out on the stage. */
  get device() {
    return this.seats[this.active].device;
  }

  /** The director of the console out on the stage. */
  get director() {
    return this.seats[this.active].director;
  }

  /** The console a cartridge belongs to. */
  consoleOf(cart: Cart): ConsoleId {
    for (const [id, seat] of Object.entries(this.seats) as [ConsoleId, Seat][]) {
      if (seat.director.carts.includes(cart)) return id;
    }
    throw new Error(`no console has ${cart.spec.id}`);
  }

  /** Every console's director. */
  directors() {
    return Object.values(this.seats).map((seat) => seat.director);
  }

  /** Every console's shelf of cartridges. */
  cartsOf(id: ConsoleId) {
    return this.seats[id].director.carts;
  }

  /**
   * Puts the console that's out away, sinking into the dark as its shelf rises out
   * of view, and brings `id` out the same way. Resolves once it's out.
   */
  setConsole(id: ConsoleId): Promise<void> {
    if (id === this.active) return Promise.resolve();
    this.swapped?.();
    this.active = id;
    this.selector.selected = id;
    this.director.hovered = null;
    const layout = CONSOLES[id].layout;
    this.setLayout(layout);
    return new Promise((resolve) => {
      this.swapped = resolve;
    });
  }

  /** Puts a console where its `out` says: sunk away, out, or between. */
  private place(seat: Seat) {
    const away = 1 - easeInOut(seat.out);
    seat.device.away = away;
    seat.director.away = away;
  }

  setFrame(pixels: Uint8Array) {
    const data = this.frameTexture.image.data as Uint8Array;
    // a frame from before a change of layout doesn't fit; the next one will
    if (pixels.length !== data.length) return;
    data.set(pixels);
    this.frameTexture.needsUpdate = true;
  }

  /** Sizes the screens for the running game. */
  setLayout(layout: ScreenLayout) {
    const size = frameSize(layout);
    const image = this.frameTexture.image as { width: number; height: number };
    if (image.width !== size.width || image.height !== size.height) {
      this.frameTexture.dispose();
      this.frameTexture = createFrameTexture(layout);
    }
    this.layout = layout;
    this.device.setLayout(layout, this.frameTexture);
  }

  set playing(playing: boolean) {
    this.device.playing = playing;
  }

  flash() {
    this.flashAt = performance.now() / 1000;
  }

  /** Shakes the camera, hard, dying away; `amount` in model units. */
  shake(amount: number) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  /** Cuts the screens dead at once, rather than letting them fade. */
  powerOff() {
    this.device.playing = false;
    this.power = 0;
    this.gameMix = 0;
  }

  /** The object the pointer is over, among the picker's targets. */
  private pickAt(event: PointerEvent): Object3D | null {
    if (!this.picker) return null;
    this.aim(event);
    const hit = this.raycaster.intersectObjects(this.picker.targets, true)[0];
    if (!hit) return null;
    // report the target the hit mesh belongs to
    for (let o: Object3D | null = hit.object; o; o = o.parent) if (this.picker.targets.includes(o)) return o;
    return null;
  }

  private resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, MAX_DPR);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);

    const full = this.renderer.getDrawingBufferSize(new Vector2());
    const low = full.clone().multiplyScalar(RENDER_SCALE).round().max(new Vector2(1, 1));
    this.low.setSize(low.x, low.y);
    this.tape.setSize(low.x, low.y);
    this.screens.setSize(full.x, full.y);
    this.post.lowResolution.copy(low);

    // fit the open device whichever way round the window is
    this.camera.aspect = width / height;
    const halfFov = ((FOV / 2) * Math.PI) / 180;
    const distance = Math.max(
      FRAME_HEIGHT / 2 / Math.tan(halfFov),
      FRAME_WIDTH / 2 / (Math.tan(halfFov) * this.camera.aspect),
    );
    this.baseDistance = distance;
    this.camera.position.set(0, 0, distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  private aim(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
  }

  /** The shelf cartridge under the pointer, if the shelf is up. */
  private cartAt(event: PointerEvent): Cart | null {
    const targets = this.director.targets;
    if (targets.length === 0) return null;
    this.aim(event);
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    return hit ? this.director.cartFor(hit.object) : null;
  }

  /** Lower screen position under the pointer in screen pixels, clamped to the screen when `clamp` is set. */
  private screenPoint(event: PointerEvent, clamp: boolean): TouchInput {
    this.aim(event);
    const screen = this.device.screens.bottom;
    // a console with no touch screen
    if (!screen) return null;
    const { width, height } = this.layout.bottom;
    const hit = this.raycaster.intersectObject(screen, false)[0];
    // glTF uvs run top down, matching pixel rows
    if (hit?.uv) return { x: Math.floor(hit.uv.x * width), y: Math.floor(hit.uv.y * height) };
    if (!clamp) return null;

    // dragged off the screen: meet the screen's plane and clamp. glTF is y-up,
    // so the quad lies in its local xz plane with v running towards -z.
    const inverse = screen.matrixWorld.clone().invert();
    const origin = this.raycaster.ray.origin.clone().applyMatrix4(inverse);
    const { ray } = this.raycaster;
    const direction = ray.origin.clone().add(ray.direction).applyMatrix4(inverse).sub(origin);
    if (Math.abs(direction.y) < 1e-6) return null;
    const point = origin.add(direction.multiplyScalar(-origin.y / direction.y));
    if (!screen.geometry.boundingBox) screen.geometry.computeBoundingBox();
    const box = screen.geometry.boundingBox;
    if (!box) return null;
    const u = (point.x - box.min.x) / (box.max.x - box.min.x);
    const v = (box.max.z - point.z) / (box.max.z - box.min.z);
    return {
      x: Math.min(width - 1, Math.max(0, Math.floor(u * width))),
      y: Math.min(height - 1, Math.max(0, Math.floor((1 - v) * height))),
    };
  }

  private bindPointer(canvas: HTMLCanvasElement) {
    canvas.addEventListener("pointerdown", (event) => {
      if (this.picker) {
        const picked = this.pickAt(event);
        if (picked) this.picker.pick(picked);
        return;
      }
      const cart = this.cartAt(event);
      if (cart) {
        this.events.pick(cart);
        return;
      }
      if (this.director.phase === "shelf" && this.selector.hovered) {
        this.events.chooseConsole(this.selector.hovered.id);
        return;
      }
      if (!this.device.playing) return;
      const point = this.screenPoint(event, false);
      if (!point) return;
      this.touching = true;
      canvas.setPointerCapture(event.pointerId);
      this.events.touch(point);
    });
    canvas.addEventListener("pointermove", (event) => {
      this.device.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      this.device.pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
      if (this.touching) {
        this.events.touch(this.screenPoint(event, true));
        return;
      }
      if (this.picker) {
        const over = this.pickAt(event);
        this.picker.hover(over);
        canvas.style.cursor = over ? "pointer" : "";
        return;
      }
      if (this.director.phase === "shelf") {
        const cart = this.cartAt(event);
        this.director.hovered = cart;
        this.aim(event);
        const hit = cart ? undefined : this.raycaster.intersectObjects(this.selector.targets, true)[0];
        this.selector.hovered = hit ? this.selector.entryFor(hit.object) : null;
        canvas.style.cursor = cart || this.selector.hovered ? "pointer" : "";
        return;
      }
      canvas.style.cursor = this.device.playing && this.screenPoint(event, false) ? "crosshair" : "";
    });
    const release = () => {
      if (!this.touching) return;
      this.touching = false;
      this.events.touch(null);
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
  }

  /** Eases each console in or out, and keeps the ones put away moving (the active one is driven by main). */
  private swap(dt: number) {
    let settled = true;
    for (const [id, seat] of Object.entries(this.seats) as [ConsoleId, Seat][]) {
      const target = id === this.active ? 1 : 0;
      // the old one goes first, then the new one comes out
      const ready = target === 0 || Object.values(this.seats).every((s) => s === seat || s.out <= 0);
      if (ready) seat.out = Math.min(1, Math.max(0, seat.out + (target ? 1 : -1) * (dt / SWAP_TIME) * 2));
      if (seat.out !== target) settled = false;
      this.place(seat);
      if (id !== this.active) {
        seat.director.update(dt);
        seat.device.update(dt, 0);
      }
    }
    if (settled && this.swapped) {
      const done = this.swapped;
      this.swapped = null;
      done();
    }
  }

  private render() {
    const now = performance.now();
    const elapsed = (now - this.last) / 1000;
    const dt = Math.min(elapsed, 0.1);
    this.last = now;
    const time = now / 1000;
    sharedUniforms.uTime.value = time;
    sharedUniforms.uFlash.value = FLASH_PEAK * Math.exp(-(time - this.flashAt) / FLASH_DECAY);

    this.events.frame(dt);
    this.swap(dt);
    this.selector.update(dt, this.director.presence, this.camera, this.renderer.domElement);

    // the camera creeps in, and shakes when something hits hard
    this.shakeAmount *= Math.exp(-14 * dt);
    const jolt = this.shakeAmount > 0.0005 ? this.shakeAmount : 0;
    const distance = this.baseDistance * (1 - this.push * 0.25);
    this.camera.position.set((Math.random() * 2 - 1) * jolt, this.lift + (Math.random() * 2 - 1) * jolt, distance);
    // the fog keeps its distance from the camera, so the device stays lit as it moves
    sharedUniforms.uFogNear.value = distance + 0.4;
    sharedUniforms.uFogFar.value = distance + 3;

    // the band climbs from 0 at the bottom; its leading edge reaching the
    // middle starts a pass. a hidden tab skips the cue rather than stacking it.
    const tracking = trackingPosition(time);
    const edge = 0.5 - TRACKING_WIDTH;
    if (this.trackingAt < edge && tracking >= edge && elapsed < 0.1) this.events.trackingPass();
    this.trackingAt = tracking;

    const playing = this.device.playing;
    this.power += ((playing ? 1 : IDLE_POWER) - this.power) * (1 - Math.exp(-POWER_RATE * dt));
    this.gameMix += ((playing ? 1 : 0) - this.gameMix) * (1 - Math.exp(-POWER_RATE * 2 * dt));
    for (const material of this.device.screenMaterials) {
      material.uniforms.uPower.value = this.power;
      material.uniforms.uIdleMix.value = 1 - this.gameMix;
    }

    const { renderer, scene, camera } = this;

    // the scene at low resolution, screens included so their light glows
    screenSharp.value = 0;
    camera.layers.set(0);
    camera.layers.enable(OVERLAY_LAYER);
    renderer.setRenderTarget(this.low);
    renderer.render(scene, camera);
    camera.layers.set(0);

    // the screens alone at full resolution, hidden where the body covers them
    renderer.setRenderTarget(this.screens);
    renderer.setClearColor(0x000000, 0);
    scene.overrideMaterial = this.depthOnly;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    renderer.autoClear = false;
    camera.layers.set(SCREEN_LAYER);
    screenSharp.value = 1;
    renderer.render(scene, camera);
    camera.layers.set(OVERLAY_LAYER);
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.set(0);
    renderer.setClearColor(0x000000, 1);

    renderer.setRenderTarget(this.tape);
    renderer.render(this.post.tape.scene, this.post.camera);

    renderer.setRenderTarget(null);
    renderer.render(this.post.composite.scene, this.post.camera);
  }
}
