import { CanvasTexture, NearestFilter, Sprite, SpriteMaterial, SRGBColorSpace, type Texture, Vector3 } from "three";
import type { Ambience } from "../audio/ambience";
import { OVERLAY_LAYER, type Stage } from "./stage";

/**
 * Lamplighter's ending, once dawn has broken in the game: the wisps it put to
 * rest pour out of the top screen, a crowd of them, each flying straight at
 * the player and swerving round them at the last moment with a whoosh. Then
 * the lid closes, slowly, on the morning. The cartridge comes out after.
 *
 * Beats, in seconds from the start.
 */
const BEAT = {
  wisps: 0,
  /** the last wisp leaves the screen */
  lastWisp: 3.2,
  close: 3.6,
  closed: 7.4,
  done: 8.6,
};

const WISP_COUNT = 90;
/** Seconds a wisp takes from the screen to past the camera, at the least and at the most. */
const WISP_LIFE = { min: 2.0, max: 3.0 };
/** A wisp's height in world units: pixel art, so near the camera it fills a good part of the view. */
const WISP_SIZE = 0.06;
/** How far beside the camera a wisp passes, in world units, at the least and at the most. */
const PASS_WIDTH = { min: 0.35, max: 0.75 };
/** Share of the wisps that whoosh as they pass, and the shortest gap between whooshes, in seconds. */
const WHOOSH_SHARE = 0.4;
const WHOOSH_GAP = 0.07;
/** Seconds between a wisp's flickers (its sprite flips), give or take. */
const FLICKER = 0.16;

const ease = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Seeded random numbers in 0..1, so the ending plays the same each time. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** A hitodama, drawn small and blown up with nearest filtering so it stays pixel art, as on the screen. */
function wispTexture(): Texture {
  const rows = [
    "....tt....",
    "...tpt....",
    "...tppt...",
    "..tpppt...",
    "..tppppt..",
    ".tppppppt.",
    ".tpkppkpt.",
    "tppppppppt",
    "tpppsspppt",
    ".tpppppppt",
    ".ttpppptt.",
    "...tttt...",
  ];
  const colours: Record<string, string> = { t: "#5c8b93", p: "#e3cfb4", k: "#2b2821", s: "#d9ac8b" };
  const canvas = document.createElement("canvas");
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const colour = colours[row[x]];
      if (!colour) continue;
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

interface Wisp {
  sprite: Sprite;
  /** Its path, a quadratic curve: out of the screen, aimed at the camera, and round past it. */
  from: Vector3;
  aim: Vector3;
  past: Vector3;
  /** Which side of the camera it passes, -1 left to 1 right, for its whoosh. */
  side: number;
  start: number;
  life: number;
  phase: number;
  whooshes: boolean;
  whooshed: boolean;
}

export interface DawnEvents {
  /** Stops (or starts) the game behind the ending, once the lid has shut on it. */
  hush(silent: boolean): void;
}

export class Dawn {
  private time = 0;
  private fired = new Set<string>();
  private wisps: Wisp[] = [];
  private startLid: number;
  private finished: (() => void) | null = null;
  private texture = wispTexture();
  private lastWhoosh = -Infinity;

  constructor(
    private stage: Stage,
    private ambience: Ambience,
    private events: DawnEvents,
  ) {
    this.startLid = stage.device.pose.lid;
  }

  /** Plays the whole ending; resolves once the lid has closed and settled. */
  run(): Promise<void> {
    this.stage.director.phase = "ending";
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

  update(dt: number) {
    if (!this.finished) return;
    this.time += dt;
    const t = this.time;
    const device = this.stage.device;

    this.once("wisps", BEAT.wisps, () => this.release());
    for (const wisp of this.wisps) this.updateWisp(wisp, t);

    // the lid comes down slowly, as if someone were closing it gently on a sleeper
    if (t >= BEAT.close) {
      const shut = ease((t - BEAT.close) / (BEAT.closed - BEAT.close));
      device.pose = { ...device.pose, lid: lerp(this.startLid, Math.PI, shut) };
      device.applyPose();
    }
    this.once("creak", BEAT.close + 0.2, () => this.ambience.effect("creak", { volume: 0.35, rate: 0.8 }));
    this.once("closed", BEAT.closed, () => {
      this.stage.powerOff();
      this.events.hush(true);
      this.ambience.effect("snap", { volume: 0.5, rate: 0.6 });
    });
    this.once("done", BEAT.done, () => {
      for (const wisp of this.wisps) {
        this.stage.scene.remove(wisp.sprite);
        wisp.sprite.material.dispose();
      }
      this.wisps = [];
      this.texture.dispose();
      this.events.hush(false);
      const done = this.finished;
      this.finished = null;
      done?.();
    });
  }

  /** The wisps, each with its own place on the top screen, its own moment and its own way round the camera. */
  private release() {
    const screen = this.stage.device.screens.top;
    screen.updateWorldMatrix(true, false);
    if (!screen.geometry.boundingBox) screen.geometry.computeBoundingBox();
    const box = screen.geometry.boundingBox;
    if (!box) return;
    // the screen quad lies in its local xz plane, facing +y (see stage.ts screenPoint)
    const normal = new Vector3(0, 1, 0).transformDirection(screen.matrixWorld);
    const camera = this.stage.camera.position.clone();
    const random = seeded(20261220);
    for (let i = 0; i < WISP_COUNT; i++) {
      const local = new Vector3(lerp(box.min.x, box.max.x, random()), 0.01, lerp(box.min.z, box.max.z, random()));
      const from = screen.localToWorld(local).addScaledVector(normal, 0.01);
      // round the camera on a side of its own: anywhere about the view, a little more often to the sides
      const angle = random() * Math.PI * 2;
      const across = new Vector3(Math.cos(angle) * 1.3, Math.sin(angle), 0).normalize();
      const width = lerp(PASS_WIDTH.min, PASS_WIDTH.max, random());
      // it heads at a point just in front of the camera, and only at the end swings out past it
      const aim = camera
        .clone()
        .add(new Vector3(0, 0, -0.9))
        .addScaledVector(across, width * 0.15);
      const past = camera
        .clone()
        .add(new Vector3(0, 0, 0.6))
        .addScaledVector(across, width * 1.6);
      const material = new SpriteMaterial({
        map: this.texture,
        transparent: true,
        alphaTest: 0.5,
        depthWrite: false,
        opacity: 0,
      });
      const sprite = new Sprite(material);
      sprite.layers.set(OVERLAY_LAYER);
      sprite.position.copy(from);
      sprite.scale.set(0, 0, 1);
      this.stage.scene.add(sprite);
      // more of them as it goes on, like a crowd finding the way out
      const start = BEAT.wisps + Math.sqrt((i + random()) / WISP_COUNT) * (BEAT.lastWisp - BEAT.wisps);
      this.wisps.push({
        sprite,
        from,
        aim,
        past,
        side: across.x,
        start,
        life: lerp(WISP_LIFE.min, WISP_LIFE.max, random()),
        phase: random() * 10,
        whooshes: random() < WHOOSH_SHARE,
        whooshed: false,
      });
    }
  }

  private updateWisp(wisp: Wisp, t: number) {
    const age = (t - wisp.start) / wisp.life;
    const { sprite } = wisp;
    const material = sprite.material;
    if (age <= 0 || age >= 1) {
      material.opacity = 0;
      sprite.visible = false;
      return;
    }
    sprite.visible = true;
    // it drifts out of the screen, then gathers speed towards the camera
    const s = age * age * (1.6 - 0.6 * age);
    const a = (1 - s) * (1 - s);
    const b = 2 * (1 - s) * s;
    const c = s * s;
    sprite.position
      .set(0, 0, 0)
      .addScaledVector(wisp.from, a)
      .addScaledVector(wisp.aim, b)
      .addScaledVector(wisp.past, c)
      .add(new Vector3(Math.sin(t * 3.1 + wisp.phase) * 0.01, Math.sin(t * 2.3 + wisp.phase) * 0.008, 0));
    // it flickers like a flame, flipping now and then
    const flip = Math.floor((t + wisp.phase) / FLICKER) % 2 === 0 ? 1 : -1;
    const size = WISP_SIZE * lerp(0.4, 1, ease(age * 6));
    sprite.scale.set(size * 0.83 * flip, size, 1);
    material.opacity = Math.min(1, age * 12) * (1 - ease((age - 0.9) / 0.1));
    // the whoosh as it comes close and goes past
    if (wisp.whooshes && !wisp.whooshed && s > 0.55) {
      wisp.whooshed = true;
      if (t - this.lastWhoosh >= WHOOSH_GAP) {
        this.lastWhoosh = t;
        const pitch = 0.8 + ((wisp.phase * 7.3) % 1) * 0.45;
        this.ambience.effect("whoosh", { volume: 0.35, rate: pitch, pan: wisp.side * 0.9 });
      }
    }
  }
}
