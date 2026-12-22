// the battle back sprite: four keyed frames framed like a gen 3 back sprite (head upper middle, cut
// at the chest, room at the top right for the throw), seen from behind and to the right.
import { frameCamera, headCentre, landmarks, rays, shoot } from './capture.js';
import { proportion } from './pose.js';

const S = C.scene;
S.frame_set(1);
// the trainers' proportions, with less of a neck still, as it's seen side on, and a throwing arm that
// stays in the frame
proportion({ neck: [1.35, 0.55, 1.35], 'upper_arm.L': [1.4, 0.84, 1.4], 'forearm.L': [1.4, 0.84, 1.4] }, 1.2);
const view = frameCamera({ w: 64, h: 64, pxSize: 0.96 / 64, dir: params.dir ?? [-0.62, 0.76, 0.18], anchor: headCentre(), ax: 33, ay: 25 });
const sun = D.objects.get('Sun');
sun.rotation_mode = 'QUATERNION';
sun.rotation_quaternion = Vector([0.6, 0.7, -0.75]).normalized().to_track_quat('-Z', 'Y');
const marks = {}, cast = {};
for (const f of [1, 2, 3, 4]) {
  S.frame_set(f);
  C.view_layer.update();
  marks[f] = landmarks(view);
  cast[f] = rays(view);
  await shoot(`${params.out}/f${f}`);
}
fs.write('marks.json', JSON.stringify(marks, null, 1));
fs.write('rays.json', JSON.stringify({ frames: cast }));
return 'ok';
