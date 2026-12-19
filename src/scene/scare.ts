import { type Object3D, Quaternion, Vector3 } from "three";
import type { Ambience } from "../audio/ambience";
import type { Cart } from "./carts";
import type { Pose } from "./device";
import type { Stage } from "./stage";

/**
 * The ending, once the game inside has been beaten: a hand reaches out of the
 * dark behind the handheld and slams it shut, so hard it breaks. Behind it,
 * a face stares out at the player, and shushes them, then sinks back into the
 * dark. The pieces are left floating, for the player to click back together.
 *
 * Beats, in seconds from the start: silence before the slam, the slam (the
 * jump) and the stare (the dread) kept apart, and a long hold on the stare.
 */
const BEAT = {
  silence: 0,
  reach: 0.8,
  slam: 1.9,
  shatter: 2.05,
  rise: 2.9,
  shush: 6.3,
  whisper: 7.1,
  sink: 8.9,
  repair: 11.9,
};

/** How long the lid takes to slam, in seconds. */
const SLAM_TIME = 0.08;
/** Where the handheld settles once broken: tipped back and low, out of the face's way. */
const BROKEN_POSE = { tilt: 0.4, y: -0.75 };
/** Where the pieces come to once it's gone: the middle of the frame, turned to the player, to be mended. */
const REPAIR_POSE = { tilt: 1.0, y: -0.1 };
/** Where it stands to stare, and how big: its face just above the floating pieces. */
const STARE = { x: 0, y: -2.05, z: -1.25, scale: 1.12 };
/** Seconds a piece takes to fly home, and the rising scale its snaps play (semitones). */
const SNAP_TIME = 0.32;
const SNAP_STEPS = [0, 2, 4, 7, 9];
/** Seconds with nothing clicked before the next piece starts to shimmer. */
const HINT_AFTER = 5;

const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
/** Overshoots a little, then settles: for pieces snapping home. */
const easeBack = (t: number) => {
  const x = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.4 * x * x * x + 1.4 * x * x;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Piece {
  object: Object3D;
  home: Vector3;
  homeRotation: Quaternion;
  /** Where it floats while broken, and how it's turned there. */
  away: Vector3;
  awayRotation: Quaternion;
  /** 0 home, 1 away; and once clicked, the time it started back. */
  spread: number;
  returning: number | null;
  done: boolean;
  glow: number;
}

export interface ScareEvents {
  /** Shown to the player, such as how to put things right. */
  message(text: string): void;
  /** Stops (or starts) everything else that makes a sound or moves: the game, the hum. */
  hush(silent: boolean): void;
}

export class Scare {
  private time = 0;
  private fired = new Set<string>();
  private pieces: Piece[] = [];
  private startPose: Pose;
  private hovered: Object3D | null = null;
  private placed = 0;
  private lastClick = 0;
  private finished: (() => void) | null = null;
  private lid: Object3D;
  private shakeScale: number;

  constructor(
    private stage: Stage,
    private ambience: Ambience,
    private cart: Cart | null,
    private events: ScareEvents,
  ) {
    const device = stage.device;
    this.startPose = { ...device.pose };
    this.lid = device.model.getObjectByName("Lid") as Object3D;
    this.shakeScale = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.3 : 1;
  }

  /** Plays the whole ending; resolves once the handheld is whole again. */
  run(): Promise<void> {
    this.stage.director.phase = "scare";
    return new Promise((resolve) => {
      this.finished = resolve;
    });
  }

  private once(name: string, at: number, action: () => void) {
    if (this.time >= at && !this.fired.has(name)) {
      this.fired.add(name);
      action();
    }
  }

  /** A point behind the lid, near its top edge, where the hand pushes, in world space. */
  private lidPush() {
    // the lid's far edge is 0.86 along it (scripts/model/ds.js); its back is below its face
    return this.lid.localToWorld(new Vector3(0, -0.14, -0.78));
  }

  update(dt: number) {
    if (!this.finished) return;
    this.time += dt;
    const t = this.time;
    const { stage, ambience } = this;
    const device = stage.device;
    const wraith = stage.wraith;

    // the cut to silence, and the camera starting to creep in
    this.once("silence", BEAT.silence, () => this.events.hush(true));
    stage.push = ease(t / 6) * 0.08;

    // the hand: everything else is still lost in the dark
    this.once("reach", BEAT.reach, () => {
      const push = this.lidPush();
      // stand it behind the device, so its long right arm just reaches the lid
      wraith.root.scale.setScalar(1);
      const offset = new Vector3(0.3, 0.55, -1.05).normalize().multiplyScalar(1.22);
      const shoulder = new Vector3(0.5, 1.5, 0.05);
      wraith.root.position.copy(push).add(offset).sub(shoulder);
      wraith.root.visible = true;
      wraith.setFade({ body: 0, right: 0 });
      ambience.effect("creak", { volume: 0.9 });
    });
    if (t >= BEAT.reach && t < BEAT.shatter + 0.8) {
      const push = this.lidPush();
      // from out of sight below the lid's top, up and over onto its back
      const rise = ease((t - BEAT.reach) / (BEAT.slam - BEAT.reach));
      const target = push.clone().add(new Vector3(0, lerp(-0.45, 0, rise), lerp(-0.4, 0, rise)));
      wraith.aim(wraith.armRight, target);
      const withdraw = ease((t - BEAT.shatter) / 0.8);
      wraith.setFade({ body: 0, right: Math.min(1, (t - BEAT.reach) / 0.4) * (1 - withdraw) });
    }

    // the slam
    if (t >= BEAT.slam && t < BEAT.shatter) {
      const shut = ease((t - BEAT.slam) / SLAM_TIME);
      device.pose = { ...device.pose, lid: lerp(this.startPose.lid, Math.PI, shut) };
    }
    this.once("slam", BEAT.slam + SLAM_TIME, () => {
      device.pose = { ...device.pose, lid: Math.PI };
      stage.powerOff();
      stage.shake(0.06 * this.shakeScale);
      stage.flash();
      ambience.effect("slam");
    });

    // it breaks, drops back and the pieces drift apart
    this.once("shatter", BEAT.shatter, () => this.shatter());
    if (t >= BEAT.shatter) {
      const fall = ease((t - BEAT.shatter) / 1.2);
      const lift = ease((t - BEAT.repair) / 1.5);
      device.pose = {
        ...device.pose,
        tilt: lerp(lerp(this.startPose.tilt, BROKEN_POSE.tilt, fall), REPAIR_POSE.tilt, lift),
        y: lerp(lerp(this.startPose.y, BROKEN_POSE.y, fall), REPAIR_POSE.y, lift),
      };
      this.updatePieces(dt);
    }

    // it rises out of the dark behind, its face lit from below, and stares
    this.once("rise", BEAT.rise, () => {
      wraith.root.position.set(STARE.x, STARE.y, STARE.z);
      wraith.root.scale.setScalar(STARE.scale);
      wraith.armRight.quaternion.copy(wraith.restRight);
      wraith.armLeft.quaternion.copy(wraith.restLeft);
      ambience.effect("drone", { volume: 0.9 });
    });
    if (t >= BEAT.rise && t < BEAT.sink) {
      const up = ease((t - BEAT.rise) / 1.0);
      wraith.setFade({ body: up * 0.9, face: up });
    }

    // a finger to its lips
    if (t >= BEAT.shush && t < BEAT.sink + 3) {
      const raise = ease((t - BEAT.shush) / (BEAT.whisper - BEAT.shush));
      const mouth = wraith.root.localToWorld(new Vector3(0, 1.83, 0.42));
      const down = wraith.shoulder(wraith.armLeft).add(new Vector3(-0.1, -1, 0.2));
      wraith.aim(wraith.armLeft, down.lerp(mouth, raise));
    }
    this.once("whisper", BEAT.whisper, () => ambience.effect("shh", { volume: 1 }));

    // then it sinks back into the dark, the face last
    if (t >= BEAT.sink && t < BEAT.repair) {
      const away = ease((t - BEAT.sink) / (BEAT.repair - BEAT.sink));
      wraith.root.position.z = lerp(STARE.z, -4.5, away);
      wraith.setFade({ body: 0.9 * (1 - Math.min(1, away * 1.6)), face: 1 - away });
    }
    this.once("gone", BEAT.repair, () => {
      wraith.root.visible = false;
      this.events.hush(false);
      this.startRepair();
    });

    if (t >= BEAT.repair) this.updateRepair(dt);
  }

  // --- the pieces -------------------------------------------------------------------

  private shatter() {
    const device = this.stage.device;
    device.setBroken(true);
    this.ambience.effect("shards");
    // the card stays in the piece with the slot
    const slotted = device.pieces.find((p) => p.name === "PieceBaseL");
    if (this.cart && slotted) slotted.attach(this.cart.root);
    this.pieces = device.pieces.map((object, i) => {
      const home = object.position.clone();
      const homeRotation = object.quaternion.clone();
      // out from the middle, a little up, each turned its own way
      const out = home.clone().setY(0);
      if (out.lengthSq() < 0.001) out.set(0, 0, -1);
      out.normalize();
      const away = home
        .clone()
        .add(out.multiplyScalar(0.45 + (i % 2) * 0.15))
        .add(new Vector3(0, 0.15 + i * 0.07, 0));
      const axis = new Vector3(Math.sin(i * 2.1), Math.cos(i * 1.3), Math.sin(i * 0.7)).normalize();
      const awayRotation = homeRotation.clone().multiply(new Quaternion().setFromAxisAngle(axis, 0.5 + i * 0.12));
      return { object, home, homeRotation, away, awayRotation, spread: 0, returning: null, done: false, glow: 0 };
    });
  }

  private updatePieces(dt: number) {
    const now = this.time;
    for (const [i, p] of this.pieces.entries()) {
      if (p.returning === null) p.spread = Math.min(1, p.spread + dt / 1.6);
      let amount = ease(p.spread);
      if (p.returning !== null) amount = 1 - easeBack((now - p.returning) / SNAP_TIME);
      if (p.done) amount = 0;
      // a slow float while they're out
      const bob = p.returning === null && !p.done ? Math.sin(now * 1.3 + i * 1.7) * 0.012 * amount : 0;
      p.object.position.lerpVectors(p.home, p.away, amount);
      p.object.position.y += bob;
      p.object.quaternion.slerpQuaternions(p.homeRotation, p.awayRotation, Math.max(0, amount));
    }
  }

  private startRepair() {
    this.events.message("put it back together");
    this.lastClick = this.time;
    this.stage.picker = {
      targets: this.pieces.filter((p) => !p.done && p.returning === null).map((p) => p.object),
      hover: (object) => {
        this.hovered = object;
      },
      pick: (object) => this.place(object),
    };
  }

  private place(object: Object3D) {
    const piece = this.pieces.find((p) => p.object === object);
    if (!piece || piece.done || piece.returning !== null) return;
    piece.returning = this.time;
    this.lastClick = this.time;
    const step = SNAP_STEPS[Math.min(this.placed, SNAP_STEPS.length - 1)];
    this.placed++;
    if (this.stage.picker) this.stage.picker.targets = this.stage.picker.targets.filter((o) => o !== object);
    setTimeout(() => this.ambience.effect("snap", { rate: 2 ** (step / 12) }), SNAP_TIME * 600);
  }

  private updateRepair(dt: number) {
    const device = this.stage.device;
    for (const p of this.pieces) {
      if (p.returning !== null && !p.done && this.time - p.returning >= SNAP_TIME) {
        p.done = true;
        this.stage.shake(0.008 * this.shakeScale);
      }
      // a soft glow under the pointer, and a shimmer on a piece if nothing's happened for a while
      const hint =
        !p.done && p.returning === null && this.time - this.lastClick > HINT_AFTER && p === this.nextUnplaced();
      const target = p.object === this.hovered && !p.done ? 0.9 : hint ? 0.35 + 0.35 * Math.sin(this.time * 6) : 0;
      p.glow += (target - p.glow) * (1 - Math.exp(-12 * dt));
      device.glowPiece(p.object, p.glow);
    }
    if (this.pieces.length && this.pieces.every((p) => p.done)) this.mended();
  }

  private nextUnplaced() {
    return this.pieces.find((p) => !p.done && p.returning === null);
  }

  /** Whole again: the pieces go, the handheld's back, closed and dark. */
  private mended() {
    const device = this.stage.device;
    this.stage.picker = null;
    for (const p of this.pieces) {
      device.glowPiece(p.object, 0);
      p.object.position.copy(p.home);
      p.object.quaternion.copy(p.homeRotation);
    }
    if (this.cart) this.stage.scene.attach(this.cart.root);
    device.setBroken(false);
    this.stage.push = 0;
    this.stage.wraith.setFade({ body: 0, right: 0, left: 0 });
    this.ambience.effect("mend", { volume: 0.9 });
    this.stage.flash();
    const done = this.finished;
    this.finished = null;
    this.pieces = [];
    // a breath before the card comes out
    setTimeout(() => done?.(), 900);
  }
}
