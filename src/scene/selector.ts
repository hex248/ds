import { type Mesh, Object3D, type PerspectiveCamera, type ShaderMaterial, Vector3 } from "three";
import type { ConsoleId } from "./consoles";
import type { Device } from "./device";
import { createSurfaceMaterial } from "./materials";

/**
 * The console picker, under the handheld on the shelf: a small list of the consoles the
 * site plays, each a miniature of its model standing open with its screens off and slowly
 * turning to and fro, seen from three-quarters. Picking one brings that console out.
 */

interface Entry {
  id: ConsoleId;
  /** Its size against the others, as on the stage (see ConsoleSpec.scale). */
  scale: number;
  root: Object3D;
  lid: Object3D;
  glow: ShaderMaterial[];
  hover: number;
}

/**
 * How far the labels' tops sit above the top of the bar, in pixels: so the row stands just
 * over it, whatever the window's shape and however many lines the bar wraps onto. And how
 * far the row drops to go out of view.
 */
const LABEL_ABOVE_BAR = 28;
const ROW_AWAY = 0.9;
/** Size of a miniature against the full handheld. */
const MINI_SCALE = 0.2;
const SPACING = 0.5;
/** Lid lifted from lying flat open, in radians: open, a little past upright. */
const MINI_LID = 0.75;
const HOVER_RATE = 12;
/** Rate it comes out or goes away at, per second. */
const SHOW_RATE = 6;
/** Its lean back towards the camera, and its turn: three-quarters on, swinging slowly either way. */
const TILT = 1.15;
const TURN = 0.55;
const TURN_SWING = 0.35;
const TURN_RATE = 0.45;
/** How far under a miniature's middle its label sits, in world units. */
const LABEL_DROP = 0.175;

const ease = (t: number) => t * t * (3 - 2 * t);

export class Selector {
  readonly root = new Object3D();
  readonly entries: Entry[] = [];
  /** The console's mesh the pointer is over, or null. */
  hovered: Entry | null = null;
  /** Whether it's been asked for (the bar's "consoles"); it stays out of the way until it is. */
  open = false;
  /** The console out on the stage. */
  selected: ConsoleId = "ds";
  private time = 0;
  /** 0 put away, 1 out, easing between. */
  private shown = 0;
  private labels: HTMLElement;
  private bar = document.querySelector(".bar") as HTMLElement;

  constructor(devices: Device[]) {
    this.labels = document.createElement("div");
    this.labels.className = "selector";
    document.body.append(this.labels);
    for (const device of devices) this.add(device);
  }

  /** Every mesh the pointer can pick a console by, while it's out. */
  get targets(): Object3D[] {
    return this.open ? this.entries.map((entry) => entry.root) : [];
  }

  entryFor(object: Object3D): Entry | null {
    for (let o: Object3D | null = object; o; o = o.parent) {
      const entry = this.entries.find((e) => e.root === o);
      if (entry) return entry;
    }
    return null;
  }

  private add(device: Device) {
    const { id, name, scale, palette } = device.spec;
    const model = device.model.clone(true);
    // the screens are off: dark glass, in the low resolution scene only
    const dark = createSurfaceMaterial(palette.bezel, 0.1);
    const glow: ShaderMaterial[] = [];
    model.traverse((object) => {
      object.layers.set(0);
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      if (/^(Screen|Bezel)(Top|Bottom)$/.test(mesh.name)) mesh.material = dark;
      else {
        // its own copies of the shell's materials, to light up under the pointer on its own
        const source = mesh.material as ShaderMaterial;
        const own = source.clone();
        for (const key of Object.keys(source.uniforms)) {
          const uniform = source.uniforms[key];
          // the shared ones (time, fog, flash) stay shared
          if (key === "uTime" || key === "uFlash" || key.startsWith("uFog")) own.uniforms[key] = uniform;
        }
        own.uniforms.uDetail = source.uniforms.uDetail;
        mesh.material = own;
        if (own.uniforms.uGlow) glow.push(own);
      }
    });
    const lid = model.getObjectByName("Lid") as Object3D;
    const root = new Object3D();
    root.add(model);
    root.scale.setScalar(MINI_SCALE * scale);
    this.root.add(root);

    const element = document.createElement("span");
    element.className = "selector-label";
    element.textContent = name;
    this.labels.append(element);

    this.entries.push({ id, scale, root, lid, glow, hover: 0 });
  }

  update(dt: number, presence: number, camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
    this.time += dt;
    this.shown += ((this.open ? 1 : 0) - this.shown) * (1 - Math.exp(-SHOW_RATE * dt));
    if (!this.open) this.hovered = null;
    const count = this.entries.length;
    // the bottom of the view where the row stands (z = 0), and a page pixel there in world units
    const rect = canvas.getBoundingClientRect();
    const halfHeight = (camera.position.z * Math.tan(((camera.fov / 2) * Math.PI) / 180)) / camera.zoom;
    const pixel = (2 * halfHeight) / rect.height;
    const labelTop = this.bar.getBoundingClientRect().top - LABEL_ABOVE_BAR;
    const rowY = camera.position.y + halfHeight - (labelTop - rect.top) * pixel + LABEL_DROP;
    const out = presence * ease(this.shown);
    const away = 1 - out;
    this.root.visible = out > 0.001;
    this.labels.style.opacity = String(out * out);
    this.labels.style.visibility = this.root.visible ? "" : "hidden";

    this.entries.forEach((entry, index) => {
      const target = entry === this.hovered ? 1 : 0;
      entry.hover += (target - entry.hover) * (1 - Math.exp(-HOVER_RATE * dt));
      for (const material of entry.glow) material.uniforms.uGlow.value = entry.hover * 0.12;

      const x = (index - (count - 1) / 2) * SPACING;
      const y = rowY - away * ROW_AWAY + Math.sin(this.time * 0.8 + index) * 0.006 + entry.hover * 0.02;
      entry.root.position.set(x, y, 0);
      entry.lid.rotation.x = MINI_LID;
      const scale = MINI_SCALE * entry.scale * (1 + entry.hover * 0.06);
      entry.root.scale.setScalar(scale);
      entry.root.rotation.set(TILT, TURN + Math.sin(this.time * TURN_RATE + index) * TURN_SWING, 0, "YXZ");

      // the label sits under the miniature, in page pixels
      const below = new Vector3(x, y - LABEL_DROP, 0).project(camera);
      const element = this.labels.children[index] as HTMLElement;
      element.style.left = `${rect.left + ((below.x + 1) / 2) * rect.width}px`;
      element.style.top = `${rect.top + ((1 - below.y) / 2) * rect.height}px`;
      if (entry.id === this.selected) element.dataset.selected = "";
      else delete element.dataset.selected;
      if (entry === this.hovered) element.dataset.hover = "";
      else delete element.dataset.hover;
    });
  }
}
