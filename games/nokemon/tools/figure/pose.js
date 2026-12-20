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
