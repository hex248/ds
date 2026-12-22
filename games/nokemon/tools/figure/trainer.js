// a trainer's battle portrait, 64x96: the whole figure, front 3/4 from its left, as gen 3 shows a
// trainer. the figure is dressed first (dress.js) and posed by the character's own pose; its head is
// scaled up a little, as gen 3's trainers' are, so the face reads at this size.
import { frameCamera, landmarks, rays, shoot } from './capture.js';
import { reset, turn } from './pose.js';
import { dress } from './dress.js';
import { DANCE } from './dance.js';

const S = C.scene, rig = D.objects.get('Rig'), jar = D.objects.get('Jar');
if (rig.animation_data) rig.animation_data.action = null;
if (jar.animation_data) jar.animation_data.action = null;
jar.hide_render = true;
reset();
const look = dress(params.name);
const pose = params.pose ? DANCE[params.pose] : look.pose;
const file = `trainer_${params.name}${params.pose ? `_${params.pose}` : ''}`;
pose?.();
// gen 3's proportions: thicker, shorter limbs, a broader body and a bigger head. each bone scales on
// its own (a child still sits at its parent's tail)
const PROPORTIONS = {
  hips: [1.2, 1, 1.2], spine: [1.2, 1, 1.2], chest: [1.2, 1, 1.2], neck: [1.25, 0.8, 1.25],
  'shoulder.L': [1, 1.05, 1], 'shoulder.R': [1, 1.05, 1],
  'upper_arm.L': [1.4, 0.95, 1.4], 'upper_arm.R': [1.4, 0.95, 1.4], 'forearm.L': [1.4, 0.95, 1.4], 'forearm.R': [1.4, 0.95, 1.4],
  'hand.L': [1.3, 1, 1.3], 'hand.R': [1.3, 1, 1.3],
  'thigh.L': [1.45, 0.86, 1.45], 'thigh.R': [1.45, 0.86, 1.45], 'shin.L': [1.4, 0.86, 1.4], 'shin.R': [1.4, 0.86, 1.4],
};
for (const b of rig.data.bones) b.inherit_scale = 'NONE';
for (const [name, scale] of Object.entries({ ...PROPORTIONS, ...look.proportions })) rig.pose.bones.get(name).scale = scale;
const big = look.head ?? 1.35;
rig.pose.bones.get('head').scale = [big, big, big];
C.view_layer.update();
look.held?.();
C.view_layer.update();
// everyone stands with their feet on the same row, so a child stands lower in the frame
const feet = Math.min(...['shin.L', 'shin.R'].map((b) => rig.pose.bones.get(b).tail[2])) - 0.07;
const view = frameCamera({ w: 64, h: 96, pxSize: params.px ?? 0.0196, dir: params.dir ?? [0.42, -0.9, 0.06], anchor: [0, 0, feet], ax: look.ax ?? 32, ay: 93 });
const sun = D.objects.get('Sun');
sun.rotation_mode = 'QUATERNION';
const t = view.right.mul(0.55).sub(view.up.mul(0.6)).sub(view.dir.mul(0.6)).normalized();
sun.rotation_quaternion = t.to_track_quat('-Z', 'Y');
fs.write(`${file}.marks.json`, JSON.stringify(landmarks(view), null, 1));
fs.write(`${file}.rays.json`, JSON.stringify(rays(view)));
await shoot(`${params.out}/${file}`);
return 'ok';
