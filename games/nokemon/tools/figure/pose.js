// pose helpers for the throw reference: aim bones at world points, twist the torso, turn the head.
import bpy from 'bpy';
import { Vector, Quaternion, Matrix } from 'mathutils';

const C = bpy.context;
const rig = () => bpy.data.objects.get('Rig');

export function reset() {
  for (const pb of rig().pose.bones) {
    pb.rotation_mode = 'QUATERNION';
    pb.rotation_quaternion = [1, 0, 0, 0];
    pb.location = [0, 0, 0];
  }
  C.view_layer.update();
}

// rotate a pose bone in armature space by quaternion q about its head
function rotate(name, q) {
  const pb = rig().pose.bones.get(name);
  const m = Matrix(pb.matrix);
  const head = m.translation.copy();
  const rot = q.to_matrix().to_4x4().matmul(m);
  rot.translation = head;
  pb.matrix = rot;
  C.view_layer.update();
}

// point a bone at a world target (the rig sits at the origin, unscaled)
export function aim(name, target) {
  const pb = rig().pose.bones.get(name);
  const dir = Vector(pb.tail).sub(Vector(pb.head));
  const want = Vector(target).sub(Vector(pb.head));
  rotate(name, dir.rotation_difference(want));
}

// rotate a bone about a world axis by degrees
export function turn(name, axis, deg) {
  rotate(name, Quaternion(axis, (deg * Math.PI) / 180));
}

export function headOf(name) {
  return Vector(rig().pose.bones.get(name).head).toArray();
}
export function tailOf(name) {
  return Vector(rig().pose.bones.get(name).tail).toArray();
}

// gen 3's proportions: thicker, shorter limbs, a broader body and a bigger head. each bone scales on
// its own (a child still sits at its parent's tail)
const PROPORTIONS = {
  hips: [1.2, 1, 1.2], spine: [1.2, 1, 1.2], chest: [1.2, 1, 1.2], neck: [1.25, 0.8, 1.25],
  'shoulder.L': [1, 1.05, 1], 'shoulder.R': [1, 1.05, 1],
  'upper_arm.L': [1.4, 0.95, 1.4], 'upper_arm.R': [1.4, 0.95, 1.4], 'forearm.L': [1.4, 0.95, 1.4], 'forearm.R': [1.4, 0.95, 1.4],
  'hand.L': [1.3, 1, 1.3], 'hand.R': [1.3, 1, 1.3],
  'thigh.L': [1.45, 0.86, 1.45], 'thigh.R': [1.45, 0.86, 1.45], 'shin.L': [1.4, 0.86, 1.4], 'shin.R': [1.4, 0.86, 1.4],
};
export function proportion(changes = {}, head = 1.35) {
  const r = rig();
  for (const b of r.data.bones) b.inherit_scale = 'NONE';
  for (const [name, scale] of Object.entries({ ...PROPORTIONS, ...changes })) r.pose.bones.get(name).scale = scale;
  r.pose.bones.get('head').scale = Array.isArray(head) ? head : [head, head, head];
  C.view_layer.update();
}
