// the battle back sprite: four keyed frames framed like a gen 3 back sprite (head upper middle, cut
// at the chest, room at the top right for the throw), seen from behind and to the right.
import { frameCamera, headCentre, landmarks, rays, shoot } from './capture.js';

const S = C.scene;
S.frame_set(1);
C.view_layer.update();
const view = frameCamera({ w: 64, h: 64, pxSize: 0.9 / 64, dir: params.dir ?? [-0.62, 0.76, 0.18], anchor: headCentre(), ax: 36, ay: 24 });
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
