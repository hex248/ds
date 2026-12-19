import { Color, type Mesh, Object3D, Quaternion, type ShaderMaterial, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createWraithMaterial } from "./materials";

/** Colours of the wraith's parts, by material name in scripts/model/wraith.js. */
const COLOURS: Record<string, { color: Color; emission?: number }> = {
  Robe: { color: new Color("#16141c") },
  Skull: { color: new Color("#d9d2c2") },
  Bone: { color: new Color("#c7bfae") },
  Socket: { color: new Color("#000000") },
  Eye: { color: new Color("#f2eee4"), emission: 0.35 },
};

/** The arms reach along -y in Blender, which glTF turns into +z. */
const ARM_FORWARD = new Vector3(0, 0, 1);

/**
 * The thing that lives behind the handheld (scripts/model/wraith.js). Its body
 * and each arm fade separately, so a lone hand can reach out of the dark
 * before anything else is seen.
 */
export class Wraith {
  readonly root: Object3D;
  readonly armRight: Object3D;
  readonly armLeft: Object3D;
  /** Where each arm hangs at rest, folded down into the robe. */
  readonly restRight: Quaternion;
  readonly restLeft: Quaternion;

  private body: ShaderMaterial[] = [];
  private face: ShaderMaterial[] = [];
  private right: ShaderMaterial[] = [];
  private left: ShaderMaterial[] = [];
  private all: ShaderMaterial[] = [];

  private constructor(model: Object3D) {
    this.root = new Object3D();
    this.root.add(model);
    this.root.visible = false;
    const find = (name: string) => {
      const object = model.getObjectByName(name);
      if (!object) throw new Error(`wraith model is missing ${name}`);
      return object;
    };
    this.armRight = find("ArmR");
    this.armLeft = find("ArmL");
    // at rest the arms hang straight down
    const down = new Quaternion().setFromUnitVectors(ARM_FORWARD, new Vector3(0, -1, 0));
    this.restRight = down.clone();
    this.restLeft = down.clone();
    this.armRight.quaternion.copy(this.restRight);
    this.armLeft.quaternion.copy(this.restLeft);

    const faceParts = /^(Face|Eye|Pupil|Socket|Nose|Mouth|Teeth)/;
    model.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const style = COLOURS[(mesh.material as { name: string }).name] ?? COLOURS.Robe;
      const material = createWraithMaterial(style.color, style.emission ?? 0);
      mesh.material = material;
      this.all.push(material);
      let inArm: Object3D | null = null;
      for (let p: Object3D | null = mesh; p; p = p.parent) if (p === this.armRight || p === this.armLeft) inArm = p;
      if (inArm === this.armRight) this.right.push(material);
      else if (inArm === this.armLeft) this.left.push(material);
      else if (faceParts.test(mesh.name)) this.face.push(material);
      else this.body.push(material);
    });
  }

  static async load(url: string) {
    const gltf = await new GLTFLoader().loadAsync(url);
    return new Wraith(gltf.scene);
  }

  /** How present each part is, 0 (lost in the dark) to 1. */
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
    for (const m of this.body) m.uniforms.uFade.value = body;
    for (const m of this.face) m.uniforms.uFade.value = face;
    for (const m of this.right) m.uniforms.uFade.value = right;
    for (const m of this.left) m.uniforms.uFade.value = left;
  }

  /** Turns an arm (pivoting at its shoulder) to point at a place in world space. */
  aim(arm: Object3D, world: Vector3) {
    arm.updateWorldMatrix(true, false);
    const shoulder = new Vector3().setFromMatrixPosition(arm.matrixWorld);
    const direction = world.clone().sub(shoulder).normalize();
    // the direction in the arm's parent space
    const parent = arm.parent as Object3D;
    const parentRotation = new Quaternion();
    parent.getWorldQuaternion(parentRotation);
    direction.applyQuaternion(parentRotation.invert());
    arm.quaternion.setFromUnitVectors(ARM_FORWARD, direction);
  }

  /** An arm's shoulder in world space. */
  shoulder(arm: Object3D) {
    arm.updateWorldMatrix(true, false);
    return new Vector3().setFromMatrixPosition(arm.matrixWorld);
  }
}
