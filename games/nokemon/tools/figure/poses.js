// the four throw poses, keyed on frames 1-4. the throwing arm is his left (+x). he faces -y; the
// opponent is ahead and to his right, so the face ends up turned about 60 degrees to his right.
import bpy from 'bpy';
import { Vector } from 'mathutils';
import { reset, aim, turn, headOf, tailOf } from './pose.js';

const Z = [0, 0, 1];
const FACE = -60;

const along = (from, dir, len) => {
  const d = Vector(dir).normalized();
  return Vector(from).add(d.mul(len)).toArray();
};

const POSES = {
  idle() {
    turn('chest', Z, -8);
    aim('upper_arm.L', [0.24, -0.07, 1.12]);
    aim('forearm.L', [0.2, -0.27, 1.02]);
    aim('upper_arm.R', [-0.25, 0.02, 1.1]);
    aim('forearm.R', [-0.28, -0.04, 0.86]);
    turn('head', Z, FACE + 8);
  },
  windup() {
    turn('spine', Z, 12);
    turn('chest', Z, 16);
    aim('upper_arm.L', [0.31, 0.22, 1.25]);
    aim('forearm.L', [0.22, 0.3, 1.5]);
    aim('upper_arm.R', [-0.3, -0.14, 1.2]);
    aim('forearm.R', [-0.38, -0.32, 1.02]);
    turn('head', Z, FACE - 28);
  },
  release() {
    turn('spine', Z, -14);
    turn('chest', Z, -18);
    const d = [-0.45, -0.8, 0.38];
    const elbow = along(headOf('upper_arm.L'), d, 0.36);
    aim('upper_arm.L', elbow);
    aim('forearm.L', along(elbow, d, 0.28));
    aim('hand.L', along(tailOf('forearm.L'), d, 0.2));
    aim('upper_arm.R', [-0.2, 0.14, 1.1]);
    aim('forearm.R', [-0.18, 0.22, 0.9]);
    turn('head', Z, FACE + 32);
  },
  follow() {
    turn('spine', Z, -20);
    turn('chest', Z, -24);
    aim('upper_arm.L', [-0.02, -0.3, 1.2]);
    aim('forearm.L', [-0.26, -0.4, 1.08]);
    aim('upper_arm.R', [-0.18, 0.16, 1.12]);
    aim('forearm.R', [-0.16, 0.24, 0.92]);
    turn('head', Z, FACE + 44);
  },
};

export const FRAMES = ['idle', 'windup', 'release', 'follow'];

export function keyAll() {
  const rig = bpy.data.objects.get('Rig');
  const jar = bpy.data.objects.get('Jar');
  rig.animation_data_clear();
  jar.animation_data_clear();
  // solve every pose first: keying while posing lets the earlier keys evaluate over the new pose
  const solved = FRAMES.map((name) => {
    reset();
    POSES[name]();
    return Object.fromEntries([...rig.pose.bones].map((pb) => [pb.name, Array.from(pb.rotation_quaternion)]));
  });
  solved.forEach((quats, i) => {
    for (const pb of rig.pose.bones) {
      pb.rotation_quaternion = quats[pb.name];
      pb.keyframe_insert('rotation_quaternion', { frame: i + 1 });
    }
    jar.hide_render = FRAMES[i] === 'release' || FRAMES[i] === 'follow';
    jar.keyframe_insert('hide_render', { frame: i + 1 });
  });
}
