import { Euler, Matrix4, type Object3D, Quaternion, Vector3 } from "three";
import type { DeviceSound } from "../audio/ambience";
import type { Cart } from "./carts";
import type { Device, Pose } from "./device";

/**
 * Moves the device and the cartridges between the shelf (the closed device
 * seen from the back, cartridges floating above it) and play, through the
 * insert and eject sequences.
 *
 * Cartridge model space (see scripts/model/cart.js, as exported to glTF):
 * label facing +y, the contacts' edge towards +z. Device model space (see
 * scripts/model/ds.js): the slot is in the back face at z = 0, running in
 * towards +z.
 */

/** "ending": a game's ending has the device and its cartridge (scare.ts, dawn.ts); the director keeps its hands off. */
export type Phase = "shelf" | "inserting" | "playing" | "ejecting" | "ending";

export interface InsertCues {
  /** The device has started turning round: start the game now. */
  boot(): void;
  /** The lid starts to open: the screens should come on. */
  open(): void;
}

const TURN = Math.PI * 2;

/** The closed device from behind, its slot towards the camera, low in the frame. */
const SHELF: Pose = { tilt: -0.72, spin: Math.PI, lid: Math.PI, y: -0.32 };
/** Closed and facing the camera, between the shelf and play. */
const FRONT: Pose = { tilt: 0.95, spin: TURN, lid: Math.PI, y: 0 };
/** Playing: both screens about 15 degrees off facing the camera. */
export const PLAY: Pose = { tilt: (75 * Math.PI) / 180, spin: TURN, lid: (30 * Math.PI) / 180, y: 0 };

/** Height of the cartridge row, and the scale they float at. */
const SHELF_Y = 0.62;
const SHELF_SCALE = 1.4;
const SHELF_SPACING = 0.7;
/** How far the shelf moves up out of view while a game is in. */
const SHELF_AWAY = 1.7;
const HOVER_LIFT = 0.06;
const HOVER_RATE = 12;

/** Height of the slot's centre in device model space, and how far a seated card stands proud. */
const SLOT_Y = 0.047;
const CARD_HALF_LENGTH = 0.184;
const SEATED_PROUD = 0.012;
const ENTRY_GAP = 0.32;

// insert and eject timings, in seconds
const FLY = 0.9;
const SLIDE = 0.5;
const TURN_START = FLY + SLIDE + 0.1;
const TURN_TIME = 1.1;
const OPEN_TIME = 0.9;
const CLOSE_TIME = 0.8;
/** How long before the lid lands its snap plays: the last of an eased close is too slight to see. */
const SHUT_LEAD = 0.04;
/** Gap between the latch letting go and the cartridge's slide out. */
const POP_LEAD = 0.03;

const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

const mixPose = (a: Pose, b: Pose, t: number): Pose => ({
  tilt: a.tilt + (b.tilt - a.tilt) * t,
  spin: a.spin + (b.spin - a.spin) * t,
  lid: a.lid + (b.lid - a.lid) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Seated in the slot, label down, as on a real DS Lite. */
const seatedLocal = new Matrix4().compose(
  new Vector3(0, SLOT_Y, CARD_HALF_LENGTH - SEATED_PROUD),
  new Quaternion().setFromEuler(new Euler(0, 0, Math.PI)),
  new Vector3(1, 1, 1),
);
/** Lined up behind the slot, ready to slide in. */
const entryLocal = seatedLocal.clone().setPosition(0, SLOT_Y, -ENTRY_GAP);

interface Transform {
  position: Vector3;
  quaternion: Quaternion;
  scale: Vector3;
}

const decompose = (matrix: Matrix4): Transform => {
  const t = { position: new Vector3(), quaternion: new Quaternion(), scale: new Vector3() };
  matrix.decompose(t.position, t.quaternion, t.scale);
  return t;
};

function apply(object: Object3D, a: Transform, b: Transform, t: number) {
  object.position.lerpVectors(a.position, b.position, t);
  object.quaternion.slerpQuaternions(a.quaternion, b.quaternion, t);
  object.scale.lerpVectors(a.scale, b.scale, t);
}

export class Director {
  phase: Phase = "shelf";
  /** The cartridge under the pointer or picked with the d-pad, or null. */
  hovered: Cart | null = null;
  /** The cartridge in the slot, if any. */
  inserted: Cart | null = null;

  private time = 0;
  private clock = 0;
  private from: Pose = { ...SHELF };
  /** 1 with the shelf in view, 0 moved away. */
  private shelfPresence = 1;

  /** 1 with the shelf in view, 0 moved away; things shown with the shelf follow it. */
  get presence() {
    return this.shelfPresence;
  }
  private done: (() => void) | null = null;
  private cues: InsertCues | null = null;
  private cued = new Set<string>();
  /** The cartridge hovered last frame, so a new one ticks. */
  private lastHovered: Cart | null = null;
  /** Plays the handheld's sounds as it moves. */
  sound: ((name: DeviceSound) => void) | null = null;

  constructor(
    private device: Device,
    readonly carts: Cart[],
  ) {
    device.pose = { ...SHELF };
  }

  /** Every mesh a pointer can pick a cartridge by, while the shelf is up. */
  get targets(): Object3D[] {
    return this.phase === "shelf" ? this.carts.flatMap((cart) => cart.targets) : [];
  }

  cartFor(object: Object3D): Cart | null {
    return this.carts.find((cart) => cart.targets.includes(object)) ?? null;
  }

  insert(cart: Cart, cues: InsertCues): Promise<void> {
    this.phase = "inserting";
    this.inserted = cart;
    this.hovered = null;
    return this.start(cues);
  }

  eject(): Promise<void> {
    this.phase = "ejecting";
    return this.start(null);
  }

  private start(cues: InsertCues | null) {
    this.clock = 0;
    this.from = { ...this.device.pose };
    this.cues = cues;
    this.cued.clear();
    return new Promise<void>((resolve) => {
      this.done = resolve;
    });
  }

  private cue(name: keyof InsertCues, at: number) {
    if (this.clock < at || this.cued.has(name)) return;
    this.cued.add(name);
    this.cues?.[name]();
  }

  /** Plays a sound once, `at` seconds into the current move. */
  private cueSound(name: DeviceSound, at: number) {
    const key = `sound:${name}`;
    if (this.clock < at || this.cued.has(key)) return;
    this.cued.add(key);
    this.sound?.(name);
  }

  private finish(phase: Phase) {
    this.phase = phase;
    if (phase === "shelf") {
      this.inserted = null;
      // the spin went once round the long way; keep it small
      this.device.pose.spin = SHELF.spin;
    }
    const done = this.done;
    this.done = null;
    done?.();
  }

  /** Where a cartridge floats on the shelf, in world space. */
  private shelfTransform(cart: Cart, index: number): Transform {
    const count = this.carts.length;
    const x = (index - (count - 1) / 2) * SHELF_SPACING;
    const bob = Math.sin(this.time * 0.9 + index * 1.7) * 0.02;
    const y = SHELF_Y + bob + cart.hover * HOVER_LIFT + (1 - this.shelfPresence) * SHELF_AWAY;
    const sway = Math.sin(this.time * 0.5 + index) * 0.08;
    const quaternion = new Quaternion().setFromEuler(new Euler(Math.PI / 2 - 0.12 + cart.hover * 0.1, sway, 0, "XYZ"));
    const scale = SHELF_SCALE * (1 + cart.hover * 0.06);
    return { position: new Vector3(x, y, 0), quaternion, scale: new Vector3(scale, scale, scale) };
  }

  /** A transform in the device's model space, carried to world space. */
  private onDevice(local: Matrix4): Transform {
    this.device.model.updateWorldMatrix(true, false);
    return decompose(this.device.model.matrixWorld.clone().multiply(local));
  }

  /** Places the cartridge being inserted or ejected, `t` seconds into its move in (or out). */
  private placeMoving(cart: Cart, t: number) {
    const index = this.carts.indexOf(cart);
    if (t < FLY) {
      apply(cart.root, this.shelfTransform(cart, index), this.onDevice(entryLocal), ease(t / FLY));
    } else {
      const entry = this.onDevice(entryLocal);
      const seated = this.onDevice(seatedLocal);
      apply(cart.root, entry, seated, ease((t - FLY) / SLIDE));
    }
  }

  update(dt: number) {
    this.time += dt;
    this.clock += dt;
    const device = this.device;

    for (const cart of this.carts) {
      const target = this.phase === "shelf" && cart === this.hovered ? 1 : 0;
      cart.hover += (target - cart.hover) * (1 - Math.exp(-HOVER_RATE * dt));
      cart.setGlow(cart.hover);
    }
    if (this.phase === "shelf" && this.hovered && this.hovered !== this.lastHovered) this.sound?.("tick");
    this.lastHovered = this.hovered;

    switch (this.phase) {
      case "shelf": {
        const sway = {
          ...SHELF,
          spin: SHELF.spin + Math.sin(this.time * 0.3) * 0.12,
          y: SHELF.y + Math.sin(this.time * 0.7) * 0.015,
        };
        // settle into the sway rather than jumping to it
        device.pose = mixPose(device.pose, sway, 1 - Math.exp(-3 * dt));
        this.shelfPresence = Math.min(1, this.shelfPresence + dt * 1.5);
        break;
      }
      case "inserting": {
        const t = this.clock;
        if (t < TURN_START) device.pose = mixPose(this.from, SHELF, ease(t / FLY));
        else if (t < TURN_START + TURN_TIME) device.pose = mixPose(SHELF, FRONT, ease((t - TURN_START) / TURN_TIME));
        else device.pose = mixPose(FRONT, PLAY, ease((t - TURN_START - TURN_TIME) / OPEN_TIME));
        this.shelfPresence = 1 - ease((t - FLY) / 1.2);
        this.cueSound("swish", 0);
        this.cueSound("slide", FLY);
        this.cueSound("click", FLY + SLIDE);
        this.cueSound("spin", TURN_START);
        this.cueSound("hinge", TURN_START + TURN_TIME);
        this.cue("boot", TURN_START);
        this.cue("open", TURN_START + TURN_TIME);
        if (t >= TURN_START + TURN_TIME + OPEN_TIME) {
          device.pose = { ...PLAY };
          this.finish("playing");
        }
        break;
      }
      case "playing":
        device.pose = { ...PLAY };
        this.shelfPresence = 0;
        break;
      case "ending":
        this.shelfPresence = 0;
        break;
      case "ejecting": {
        const t = this.clock;
        const back = { ...SHELF, spin: SHELF.spin + TURN };
        if (t < CLOSE_TIME) device.pose = mixPose(this.from, FRONT, ease(t / CLOSE_TIME));
        else device.pose = mixPose(FRONT, back, ease((t - CLOSE_TIME) / TURN_TIME));
        const out = CLOSE_TIME + TURN_TIME;
        // a lid that's already shut (after an ending) has nothing to snap
        if (Math.abs(this.from.lid - FRONT.lid) > 0.1) this.cueSound("shut", CLOSE_TIME - SHUT_LEAD);
        this.cueSound("spin", CLOSE_TIME);
        this.cueSound("pop", out);
        this.cueSound("slide", out + POP_LEAD);
        this.cueSound("swish", out + SLIDE);
        this.shelfPresence = ease((t - out) / 1.2);
        if (t >= out + SLIDE + FLY) {
          device.pose = { ...back };
          this.finish("shelf");
        }
        break;
      }
    }

    // place the device now, so a seated cartridge moves with it this frame
    device.applyPose();
    for (const [index, cart] of this.carts.entries()) {
      if (cart !== this.inserted) {
        const shelf = this.shelfTransform(cart, index);
        apply(cart.root, shelf, shelf, 0);
        continue;
      }
      if (this.phase === "ending") continue;
      if (this.phase === "inserting") this.placeMoving(cart, this.clock);
      else if (this.phase === "ejecting") {
        // the insert move, run backwards once the device has turned round
        const out = CLOSE_TIME + TURN_TIME;
        this.placeMoving(cart, Math.max(0, FLY + SLIDE - (this.clock - out)));
      } else {
        const seated = this.onDevice(seatedLocal);
        apply(cart.root, seated, seated, 0);
      }
    }
  }
}
