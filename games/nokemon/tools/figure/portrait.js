// the name-screen portrait, 64x80: head and shoulders, front 3/4 from his left, his head turned a
// little towards the viewer. the throw's keys are muted while this pose is held.
import { frameCamera, headCentre, landmarks, rays, shoot } from './capture.js';
import { aim, proportion, reset, turn } from './pose.js';

const S = C.scene, rig = D.objects.get('Rig'), jar = D.objects.get('Jar');
const action = rig.animation_data?.action ?? null, jarAction = jar.animation_data?.action ?? null;
if (rig.animation_data) rig.animation_data.action = null;
if (jar.animation_data) jar.animation_data.action = null;
const sun = D.objects.get('Sun');
const sunQ = sun.rotation_quaternion.copy();
try {
  reset();
  proportion({ neck: [1.15, 0.75, 1.15] }, [1.0, 1.12, 1.08]);
  turn('chest', [0, 0, 1], params.chest ?? 6);
  aim('upper_arm.L', [0.24, 0.02, 1.1]);
  aim('forearm.L', [0.26, -0.04, 0.86]);
  aim('upper_arm.R', [-0.24, 0.02, 1.1]);
  aim('forearm.R', [-0.26, -0.04, 0.86]);
  turn('head', [0, 0, 1], params.head ?? 12);
  turn('head', [1, 0, 0], params.nod ?? -4);
  jar.hide_render = true;
  const view = frameCamera({ w: 64, h: 80, pxSize: params.px ?? 0.0088, dir: params.dir ?? [0.42, -0.9, 0.08], anchor: headCentre(), ax: 32, ay: 27 });
  // key light from the viewer's upper left, in front
  const t = view.right.mul(0.55).sub(view.up.mul(0.6)).sub(view.dir.mul(0.6)).normalized();
  sun.rotation_mode = 'QUATERNION';
  sun.rotation_quaternion = t.to_track_quat('-Z', 'Y');
  fs.write('portrait.marks.json', JSON.stringify(landmarks(view), null, 1));
  fs.write('portrait.rays.json', JSON.stringify(rays(view)));
  await shoot(`${params.out}/portrait`);
} finally {
  if (rig.animation_data) rig.animation_data.action = action;
  if (jar.animation_data) jar.animation_data.action = jarAction;
  sun.rotation_quaternion = sunQ;
}
return 'ok';
