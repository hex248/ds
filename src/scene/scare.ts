import { type Object3D, Quaternion, Vector3 } from "three";
import type { Ambience } from "../audio/ambience";
import type { Cart } from "./carts";
import type { Pose } from "./device";
import type { Stage } from "./stage";
import { type Finger, HUMAN_SCALE, Wraith } from "./wraith";

/**
 * The ending, once the game inside has been beaten: bony fingers creep over
 * the top of the handheld's lid from behind, hook over it, and yank it shut so
 * hard it breaks. Behind it, a face stares out at the player, and shushes
 * them, then sinks back into the dark. The pieces are left floating, for the
 * player to click back together.
 *
 * Beats, in seconds from the start: a silence, the slow creep and the grip,
 * the slam (the jump) and the stare (the dread) kept apart, and a long hold on
 * the stare.
 */
const BEAT = {
  silence: 0,
  reach: 0.6,
  curl: 2.0,
  grip: 3.3,
  slam: 4.1,
  shatter: 4.25,
  rise: 5.1,
  shush: 8.5,
  whisper: 9.3,
  sink: 11.1,
  repair: 14.1,
};

/** How long the lid takes to slam, in seconds. */
const SLAM_TIME = 0.08;
/** Where the handheld settles once broken: tipped back and low, out of the face's way. */
const BROKEN_POSE = { tilt: 0.4, y: -0.75 };
/** Where the pieces come to once it's gone: the middle of the frame, turned to the player, to be mended. */
const REPAIR_POSE = { tilt: 1.0, y: -0.1 };
/** Where its face hangs to stare, in world space, and how big it is there (a real head would fill the frame). */
const STARE = { face: new Vector3(0, 0.55, -1.25), scale: 3.6 };
/** Seconds a piece takes to fly home, and the rising scale its snaps play (semitones). */
const SNAP_TIME = 0.32;
const SNAP_STEPS = [0, 2, 4, 7, 9];
/** Seconds with nothing clicked before the next piece starts to shimmer. */
const HINT_AFTER = 5;

/**
 * The grip, in the lid's own space (scripts/model/ds.js, y-up): x across it,
 * y out of its screen, z from the hinge (0) to the far edge (-0.86); its back
 * is at y = -0.085. The knuckles start low behind the lid, rise until the
 * fingertips show over its edge, then the fingers hook over onto the screen.
 */
const GRIP = {
  /**
   * The middle knuckle's path: from hidden low behind the lid, up clear of its
   * back until the fingers are over the edge, then in against it to hook over.
   */
  from: new Vector3(-0.12, -0.45, 0.32),
  crest: new Vector3(-0.12, -0.38, -0.96),
  hold: new Vector3(-0.12, -0.2, -0.96),
  /** Bent back a little while they rise, so they clear the lid. */
  rising: -0.22,
  /** Each finger's curl once hooked (knuckle, middle joint, last joint), and when it starts. */
  hooked: [1.3, 1.45, 0.45],
  order: ["index", "middle", "ring", "little"] as Finger[],
  stagger: 0.24,
  /** The thumb stays behind, pressed to the lid's back. */
  thumb: [-0.7, -0.4, -0.2],
  /** Extra curl while it strains, before the yank. */
  strain: 0.14,
  /** The right shoulder, from the lid's top edge, in world space: up, back and to the player's left. */
  shoulder: new Vector3(-1.3, 2.3, -2.6),
  /** Where the elbow bends towards, from the shoulder. */
  elbow: new Vector3(-2.5, -0.6, -1.2),
};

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
  /** The hand's last place on the lid, to let go from. */
  private letGo: { wrist: Vector3; rotation: Quaternion; pole: Vector3 } | null = null;
  /** Where the arm hangs before the shush, to raise it from. */
  private hanging: { wrist: Vector3; rotation: Quaternion } | null = null;
  /** Where it stands to stare, before it sinks away. */
  private stareAt = new Vector3();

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

  /** The hand's wrist and turn for its middle knuckle at a place on the lid. */
  private handOnLid(knuckle: Vector3) {
    const wraith = this.stage.wraith;
    this.lid.updateWorldMatrix(true, false);
    const lidTurn = this.lid.getWorldQuaternion(new Quaternion());
    // fingers towards the far edge, the back of the hand away from the lid, the knuckles' hinge across it
    const rotation = lidTurn.multiply(
      Wraith.basis(new Vector3(-1, 0, 0), new Vector3(0, 0, -1), new Vector3(0, -1, 0)),
    );
    const palm = wraith.jointPosition("Proximal_middle_R").distanceTo(wraith.jointPosition("Hand_R"));
    const knuckleWorld = this.lid.localToWorld(knuckle.clone());
    const wrist = knuckleWorld.addScaledVector(new Vector3(0, 1, 0).applyQuaternion(rotation), -palm);
    return { wrist, rotation };
  }

  /** The lid's far edge, in the middle, in world space. */
  private lidEdge() {
    return this.lid.localToWorld(new Vector3(GRIP.hold.x, -0.04, -0.86));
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
    stage.push = ease(t / 7) * 0.08;

    // the hand, alone: everything else is still lost in the dark
    this.once("reach", BEAT.reach, () => {
      wraith.root.scale.setScalar(HUMAN_SCALE);
      wraith.root.position.set(0, 0, 0);
      wraith.relax();
      wraith.root.updateWorldMatrix(true, true);
      // stand it so its right shoulder is up and behind the lid
      const shoulder = this.lidEdge().add(GRIP.shoulder);
      wraith.root.position.copy(shoulder.sub(wraith.jointPosition("UpperArm_R")));
      wraith.root.visible = true;
      wraith.setFade({ body: 0, right: 0 });
    });
    if (t >= BEAT.reach && t < BEAT.shatter) {
      // the strain: the fingers dig in, the lid trembles and is pulled back a little before the yank
      const strain = t >= BEAT.grip ? ease((t - BEAT.grip) / (BEAT.slam - BEAT.grip)) : 0;
      if (t < BEAT.slam) {
        const shudder = Math.sin(t * 57) * 0.006 + Math.sin(t * 31) * 0.004;
        device.pose = { ...device.pose, lid: this.startPose.lid - (0.07 * strain + shudder * strain) };
      }
      const rise = ease((t - BEAT.reach) / (BEAT.curl - BEAT.reach));
      const closeIn = ease((t - BEAT.curl) / 0.9);
      const knuckle = GRIP.from.clone().lerp(GRIP.crest, rise).lerp(GRIP.hold, closeIn);
      const hand = this.handOnLid(knuckle);
      wraith.relax();
      const shoulder = wraith.jointPosition("UpperArm_R");
      wraith.reach("R", { ...hand, pole: shoulder.add(GRIP.elbow) });
      // the fingers hook over one by one, each with a little life of its own
      GRIP.order.forEach((finger, i) => {
        const hook = ease((t - BEAT.curl - i * GRIP.stagger) / 0.55);
        const twitch = Math.sin(t * 9 + i * 2.1) * 0.05 * (1 - strain);
        const extra = strain * GRIP.strain + strain * Math.sin(t * 43 + i) * 0.02;
        wraith.curl(
          "R",
          finger,
          GRIP.hooked.map((c) => lerp(GRIP.rising, c, hook) + twitch + extra),
        );
      });
      wraith.curl("R", "thumb", GRIP.thumb);
      this.letGo = { ...hand, pole: shoulder.clone().add(GRIP.elbow) };
      wraith.setFade({ body: 0, right: ease((t - BEAT.reach) / 0.8) });
    }
    this.once("creak", BEAT.grip, () => ambience.effect("creak", { volume: 0.9 }));

    // the yank
    if (t >= BEAT.slam && t < BEAT.shatter) {
      const shut = ease((t - BEAT.slam) / SLAM_TIME);
      device.pose = { ...device.pose, lid: lerp(this.startPose.lid - 0.07, Math.PI, shut) };
    }
    this.once("slam", BEAT.slam + SLAM_TIME, () => {
      device.pose = { ...device.pose, lid: Math.PI };
      stage.powerOff();
      stage.shake(0.06 * this.shakeScale);
      stage.flash();
      ambience.effect("slam");
    });

    // it lets go and draws back into the dark
    if (t >= BEAT.shatter && t < BEAT.rise && this.letGo) {
      const away = ease((t - BEAT.shatter - 0.25) / 0.8);
      wraith.relax();
      const wrist = this.letGo.wrist.clone().add(new Vector3(-0.4, 1.2, -1.6).multiplyScalar(away));
      wraith.reach("R", { ...this.letGo, wrist });
      const open = 1 - ease((t - BEAT.shatter) / 0.5);
      for (const finger of GRIP.order)
        wraith.curl(
          "R",
          finger,
          GRIP.hooked.map((c) => c * (0.25 + 0.75 * open)),
        );
      wraith.setFade({ body: 0, right: 1 - away });
    }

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
      wraith.relax();
      wraith.root.scale.setScalar(STARE.scale);
      wraith.root.position.set(0, 0, 0);
      wraith.root.updateWorldMatrix(true, true);
      wraith.root.position.copy(STARE.face.clone().sub(wraith.face()));
      this.stareAt.copy(wraith.root.position);
      wraith.root.updateWorldMatrix(true, true);
      const hand = wraith.jointPosition("Hand_L");
      const bone = wraith.root.getObjectByName("Hand_L") as Object3D;
      this.hanging = { wrist: hand, rotation: bone.getWorldQuaternion(new Quaternion()) };
      ambience.effect("drone", { volume: 0.9 });
    });
    if (t >= BEAT.rise && t < BEAT.repair) {
      const up = ease((t - BEAT.rise) / 1.0);
      const away = ease((t - BEAT.sink) / (BEAT.repair - BEAT.sink));
      wraith.root.position.copy(this.stareAt).add(new Vector3(0, 0, -2.8 * away));
      wraith.relax();
      // the head tips, slowly, as if to see the player better; the eyes never leave them
      wraith.tiltHead(0.2 * ease((t - BEAT.rise - 0.6) / 5), 0.06);
      wraith.lookAt(stage.camera.position);
      // a finger to its lips
      if (this.hanging) {
        const raise = ease((t - BEAT.shush) / (BEAT.whisper - BEAT.shush)) * (1 - away);
        if (raise > 0) this.shush(raise);
      }
      wraith.setFade({
        body: 0.9 * up * (1 - Math.min(1, away * 1.6)),
        face: up * (1 - away),
        right: 0,
        left: 0.9 * up * (1 - Math.min(1, away * 1.6)),
      });
    }
    this.once("whisper", BEAT.whisper, () => ambience.effect("shh", { volume: 1 }));

    this.once("gone", BEAT.repair, () => {
      wraith.root.visible = false;
      this.events.hush(false);
      this.startRepair();
    });

    if (t >= BEAT.repair) this.updateRepair(dt);
  }

  /** The left hand raised, its index finger upright against its teeth; `raise` 0 hanging to 1 there. */
  private shush(raise: number) {
    const wraith = this.stage.wraith;
    const hanging = this.hanging as NonNullable<Scare["hanging"]>;
    const scale = wraith.root.scale.x;
    // as people shush: fingers up, the hand side-on with its thumb to the player, the palm
    // across the face, so the curled fingers' knuckles point across it (to the player's left)
    const rotation = Wraith.basis(new Vector3(0, 0, -1), new Vector3(0, 1, 0), new Vector3(1, 0, 0));
    // against the philtrum, above the upper teeth
    const lips = wraith.face().add(new Vector3(0, -0.05, 0.058).multiplyScalar(scale));
    const pole = wraith.jointPosition("UpperArm_L").add(new Vector3(0.5, -0.8, 0.2).multiplyScalar(scale));
    let turn = rotation;
    const pose = (wrist: Vector3, amount: number) => {
      wraith.relaxArm("L");
      wraith.reach("L", {
        wrist: hanging.wrist.clone().lerp(wrist, amount),
        rotation: hanging.rotation.clone().slerp(turn, amount),
        pole,
      });
      wraith.curl("L", "index", [-0.1 * amount, 0, 0]);
      for (const finger of ["middle", "ring", "little"] as Finger[])
        wraith.curl("L", finger, [1.4 * amount, 1.5 * amount, 0.9 * amount]);
      wraith.curl("L", "thumb", [0.3 * amount, 0.6 * amount, 0.7 * amount]);
    };
    // where the wrist must be, and how the hand is turned, for the index finger to stand
    // upright against the lips: a guess, corrected by how far the finger missed
    const wrist = lips.clone().add(new Vector3(0, -0.17, -0.01).multiplyScalar(scale));
    const up = new Vector3(0, 1, 0);
    for (let i = 0; i < 3; i++) {
      pose(wrist, 1);
      const tip = wraith.fingertip("L", "index");
      const finger = tip.clone().sub(wraith.jointPosition("Proximal_index_L")).normalize();
      turn = new Quaternion().setFromUnitVectors(finger, up).multiply(turn);
      pose(wrist, 1);
      wrist.add(lips.clone().sub(wraith.fingertip("L", "index")));
    }
    pose(wrist, raise);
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
