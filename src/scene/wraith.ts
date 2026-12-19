import { type Bone, Color, Matrix4, type Mesh, type Object3D, Quaternion, type ShaderMaterial, Vector3 } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createWraithMaterial } from "./materials";

/** Colours of the wraith's parts, by material name in scripts/model/wraith.js. */
const COLOURS: Record<string, { color: Color; emission?: number }> = {
  Robe: { color: new Color("#16141c") },
  Skull: { color: new Color("#d9d2c2") },
  Bone: { color: new Color("#c7bfae") },
  Socket: { color: new Color("#000000") },
  Eye: { color: new Color("#f2eee4"), emission: 0.25 },
};

/**
 * The model is built in metres; the handheld is 1.4 units to 156 mm. At this
 * scale its hand is the size a real hand would be beside the handheld.
 */
export const HUMAN_SCALE = 1.4 / 0.156;

export type Side = "L" | "R";
export type Finger = "thumb" | "index" | "middle" | "ring" | "little";
export const FINGERS: Finger[] = ["thumb", "index", "middle", "ring", "little"];
const SEGMENTS: Record<Finger, string[]> = {
  thumb: ["Metacarpal", "Proximal", "Distal"],
  index: ["Metacarpal", "Proximal", "Middle", "Distal"],
  middle: ["Metacarpal", "Proximal", "Middle", "Distal"],
  ring: ["Metacarpal", "Proximal", "Middle", "Distal"],
  little: ["Metacarpal", "Proximal", "Middle", "Distal"],
};

/** Where a hand should be: its wrist and its turn, in world space. */
export interface HandTarget {
  wrist: Vector3;
  /** The hand bone's world turn: its x the knuckles' hinge, y towards the fingers, z the back of the hand. */
  rotation: Quaternion;
  /** A point the elbow bends towards. */
  pole: Vector3;
}

const X = new Vector3(1, 0, 0);
const scratch = {
  a: new Vector3(),
  b: new Vector3(),
  c: new Vector3(),
  q: new Quaternion(),
  r: new Quaternion(),
  m: new Matrix4(),
};

/**
 * The thing that lives behind the handheld (scripts/model/wraith.js): a
 * skeleton in a hooded cloak, rigged. Its body, face and each arm fade
 * separately, so a lone hand can reach out of the dark before anything else is
 * seen. Poses are set fresh each frame: `relax()`, then reach, curl and look.
 */
export class Wraith {
  readonly root: Object3D;

  private bones = new Map<string, Bone>();
  /** Shared by all its materials: how far its dark has drawn back. */
  private darkness = { value: 0 };
  private rest = new Map<Bone, Quaternion>();
  private eyes: Object3D[] = [];
  private eyeRest = new Map<Object3D, Quaternion>();
  private parts: Record<"body" | "face" | "right" | "left", { materials: ShaderMaterial[]; meshes: Mesh[] }> = {
    body: { materials: [], meshes: [] },
    face: { materials: [], meshes: [] },
    right: { materials: [], meshes: [] },
    left: { materials: [], meshes: [] },
  };

  private constructor(model: Object3D) {
    this.root = model;
    this.root.visible = false;
    model.traverse((object) => {
      if ((object as Bone).isBone) {
        const bone = object as Bone;
        this.bones.set(bone.name, bone);
        this.rest.set(bone, bone.quaternion.clone());
      }
      if (/^Eye_[LR]$/.test(object.name)) {
        this.eyes.push(object);
        this.eyeRest.set(object, object.quaternion.clone());
      }
    });

    model.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const style = COLOURS[(mesh.material as { name: string }).name] ?? COLOURS.Robe;
      const material = createWraithMaterial(style.color, style.emission ?? 0, this.darkness);
      mesh.material = material;
      // the cloth is thin and seen from inside; nothing here casts or culls by bounds
      mesh.frustumCulled = false;
      const part = this.partOf(mesh);
      this.parts[part].materials.push(material);
      this.parts[part].meshes.push(mesh);
    });
  }

  static async load(url: string) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    return new Wraith(gltf.scene);
  }

  /** Which part fades with a mesh: an arm's sleeve and bones go with that arm. */
  private partOf(mesh: Mesh): keyof Wraith["parts"] {
    if (/^(Skull|Eye_|Pupil_)/.test(mesh.name)) return "face";
    const side = /^Sleeve_([LR])$/.exec(mesh.name)?.[1];
    if (side) return side === "R" ? "right" : "left";
    for (let p: Object3D | null = mesh; p; p = p.parent) {
      const arm = /^(UpperArm|Forearm|Hand)_([LR])$/.exec(p.name);
      if (arm) return arm[2] === "R" ? "right" : "left";
    }
    return "body";
  }

  private bone(name: string) {
    const bone = this.bones.get(name);
    if (!bone) throw new Error(`wraith model is missing ${name}`);
    return bone;
  }

  /** How present each part is, 0 (lost in the dark) to 1. Parts at 0 aren't drawn. */
  setFade({
    body = 0,
    face = body,
    right = 0,
    left = body,
  }: {
    body?: number;
    face?: number;
    right?: number;
    left?: number;
  }) {
    const fades = { body, face, right, left };
    for (const [part, { materials, meshes }] of Object.entries(this.parts)) {
      const fade = fades[part as keyof typeof fades];
      for (const m of materials) m.uniforms.uFade.value = fade;
      for (const mesh of meshes) mesh.visible = fade > 0.001;
    }
  }

  /**
   * How far the dark around it has drawn back, in world units: at 0 it fades
   * into the fog a little behind the handheld; more shows more of it.
   */
  setDarkness(distance: number) {
    this.darkness.value = distance;
  }

  /** Back to standing, arms hanging and hands loose. */
  relax() {
    for (const [bone, rest] of this.rest) bone.quaternion.copy(rest);
    for (const [eye, rest] of this.eyeRest) eye.quaternion.copy(rest);
  }

  /** One arm back to hanging, its hand loose. */
  relaxArm(side: Side) {
    for (const [bone, rest] of this.rest) if (bone.name.endsWith(`_${side}`)) bone.quaternion.copy(rest);
  }

  /** A bone's world position, such as a shoulder ("UpperArm_R") or a fingertip's last joint. */
  jointPosition(name: string, target = new Vector3()) {
    const bone = this.bone(name);
    bone.updateWorldMatrix(true, false);
    return target.setFromMatrixPosition(bone.matrixWorld);
  }

  /** The tip of a finger, in world space: its last bone's far end. */
  fingertip(side: Side, finger: Finger, target = new Vector3()) {
    const last = this.bone(`Distal_${finger}_${side}`);
    last.updateWorldMatrix(true, false);
    // the last bone is as long as its parent's last segment, near enough
    const length = last.position.length() * 0.8;
    return target.set(0, length, 0).applyMatrix4(last.matrixWorld);
  }

  /** Turns a bone (in world space) by `turn`, keeping its parent where it is. */
  private turnWorld(bone: Bone, turn: Quaternion) {
    const parent = bone.parent as Object3D;
    parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(true, false);
    const world = bone.getWorldQuaternion(scratch.q);
    const parentWorld = parent.getWorldQuaternion(scratch.r);
    bone.quaternion.copy(parentWorld.invert().multiply(turn.clone().multiply(world)));
    bone.updateWorldMatrix(false, true);
  }

  /** Points a bone (whose child joint is `child`) at a place in world space. */
  private aimBone(bone: Bone, child: Bone, world: Vector3) {
    bone.updateWorldMatrix(true, true);
    const from = scratch.a.setFromMatrixPosition(bone.matrixWorld);
    const now = scratch.b.setFromMatrixPosition(child.matrixWorld).sub(from).normalize();
    const want = scratch.c.copy(world).sub(from).normalize();
    this.turnWorld(bone, new Quaternion().setFromUnitVectors(now, want));
  }

  /**
   * Reaches a hand to a wrist position and turn: the shoulder stays put, the
   * elbow bends towards the pole (a two-bone solve), and the hand is turned.
   */
  reach(side: Side, target: HandTarget) {
    const upper = this.bone(`UpperArm_${side}`);
    const fore = this.bone(`Forearm_${side}`);
    const hand = this.bone(`Hand_${side}`);
    this.root.updateWorldMatrix(true, true);
    const shoulder = new Vector3().setFromMatrixPosition(upper.matrixWorld);
    const elbowNow = new Vector3().setFromMatrixPosition(fore.matrixWorld);
    const wristNow = new Vector3().setFromMatrixPosition(hand.matrixWorld);
    const a = elbowNow.distanceTo(shoulder);
    const b = wristNow.distanceTo(elbowNow);
    const toWrist = target.wrist.clone().sub(shoulder);
    const d = Math.min(Math.max(toWrist.length(), Math.abs(a - b) + 1e-4), a + b - 1e-4);
    const along = toWrist.normalize();
    // the elbow sits on the circle where the two bones meet, on the pole's side
    const x = (a * a - b * b + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const bend = target.pole.clone().sub(shoulder);
    bend.sub(along.clone().multiplyScalar(bend.dot(along))).normalize();
    const elbow = shoulder.clone().addScaledVector(along, x).addScaledVector(bend, h);
    this.aimBone(upper, fore, elbow);
    this.aimBone(fore, hand, shoulder.clone().addScaledVector(along, d));
    // the hand's own turn, whatever its arm's
    hand.updateWorldMatrix(true, false);
    const parentWorld = (hand.parent as Object3D).getWorldQuaternion(new Quaternion());
    hand.quaternion.copy(parentWorld.invert().multiply(target.rotation));
    hand.updateWorldMatrix(false, true);
  }

  /**
   * Curls a finger's joints towards the palm, from the knuckle out, in radians
   * on top of how it hangs at rest; a negative amount bends it back. The
   * thumb's first joint is at its root, in the wrist; a finger's metacarpal
   * stays in the palm.
   */
  curl(side: Side, finger: Finger, amounts: number[]) {
    const joints = finger === "thumb" ? SEGMENTS.thumb : SEGMENTS[finger].slice(1);
    joints.forEach((segment, i) => {
      const bone = this.bone(`${segment}_${finger}_${side}`);
      const rest = this.rest.get(bone) as Quaternion;
      bone.quaternion.copy(rest).multiply(scratch.q.setFromAxisAngle(X, -(amounts[i] ?? amounts[amounts.length - 1])));
    });
  }

  /** Tilts the head, in radians: `roll` towards a shoulder, `nod` down. */
  tiltHead(roll: number, nod = 0) {
    const head = this.bone("Head");
    const rest = this.rest.get(head) as Quaternion;
    // the head bone points up its neck: its y is up the face, x across, z behind
    head.quaternion.copy(rest).multiply(scratch.q.setFromAxisAngle(new Vector3(0, 1, 0), roll * 0.3));
    head.quaternion.multiply(scratch.r.setFromAxisAngle(new Vector3(0, 0, 1), roll));
    head.quaternion.multiply(scratch.r.setFromAxisAngle(X, nod));
  }

  /** Turns both eyes to stare at a place in world space. */
  lookAt(world: Vector3) {
    for (const eye of this.eyes) {
      eye.parent?.updateWorldMatrix(true, false);
      eye.lookAt(world);
    }
  }

  /** The middle of the face, between the eyes, in world space. */
  face(target = new Vector3()) {
    target.set(0, 0, 0);
    for (const eye of this.eyes) {
      eye.updateWorldMatrix(true, false);
      target.add(scratch.a.setFromMatrixPosition(eye.matrixWorld));
    }
    return target.multiplyScalar(1 / Math.max(1, this.eyes.length));
  }

  /** A turn from three world directions for a bone's x, y and z (which must be square). */
  static basis(x: Vector3, y: Vector3, z: Vector3) {
    return new Quaternion().setFromRotationMatrix(scratch.m.makeBasis(x, y, z));
  }
}
