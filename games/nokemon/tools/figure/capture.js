// shared capture helpers for tracing the figure into pixel art: an orthographic camera framed in
// sprite pixels, face landmarks projected from the posed head, and one ray per sprite pixel for depth
// and part.
import bpy from 'bpy';
import { Vector, Matrix } from 'mathutils';
import { world_to_camera_view } from 'bpy_extras.object_utils';

const C = bpy.context, D = bpy.data;

// landmarks on the rest head
export const FACE = {
  eyeR: [-0.045, -0.125, 1.648], eyeL: [0.045, -0.125, 1.648],
  browR: [-0.045, -0.13, 1.672], browL: [0.045, -0.13, 1.672],
  nose: [0, -0.172, 1.6], mouth: [0, -0.148, 1.545], earR: [-0.135, -0.01, 1.61], earL: [0.135, -0.01, 1.61], chin: [0, -0.13, 1.5],
};

// point an orthographic camera along -dir so that `anchor` lands on sprite pixel (ax, ay)
export function frameCamera({ w, h, pxSize, dir, anchor, ax, ay, k = 8 }) {
  const S = C.scene, cam = D.objects.get('Cam');
  cam.data.type = 'ORTHO';
  cam.data.ortho_scale = Math.max(w, h) * pxSize;
  cam.data.sensor_fit = 'AUTO';
  const d = Vector(dir).normalized();
  const q = d.mul(-1).to_track_quat('-Z', 'Y');
  const right = q.matmul(Vector([1, 0, 0])), up = q.matmul(Vector([0, 1, 0]));
  const centre = Vector(anchor).sub(right.mul((ax - w / 2) * pxSize)).add(up.mul((ay - h / 2) * pxSize));
  cam.location = centre.add(d.mul(8)).toArray();
  cam.rotation_mode = 'QUATERNION';
  cam.rotation_quaternion = q;
  S.camera = cam;
  S.render.resolution_x = w * k;
  S.render.resolution_y = h * k;
  S.render.resolution_percentage = 100;
  C.view_layer.update();
  return { cam, dir: d, right, up, w, h, pxSize };
}

export function headCentre() {
  const hb = D.objects.get('Rig').pose.bones.get('head');
  return Vector(hb.head).add(Vector(hb.tail)).div(2);
}

export function landmarks(view) {
  const S = C.scene, pb = D.objects.get('Rig').pose.bones.get('head');
  const toPose = Matrix(pb.matrix).matmul(Matrix(pb.bone.matrix_local).inverted());
  const out = {};
  for (const [k, p] of Object.entries(FACE)) {
    const v = world_to_camera_view(S, view.cam, toPose.matmul(Vector(p)));
    out[k] = { x: +(v[0] * view.w).toFixed(2), y: +((1 - v[1]) * view.h).toFixed(2) };
  }
  return out;
}

// parts: 1 arm.L, 2 arm.R, 3 body (torso, neck, head), 4 hair, 5 jar, and a costume's own meshes
// whatever their "part" property says (dress.js)
export function rays(view) {
  const S = C.scene, body = D.objects.get('GEO-body_male_stylized');
  const polys = body.data.polygons, faceArm = new Int8Array(polys.length);
  for (let i = 0; i < polys.length; i++) {
    const [x, , z] = polys[i].center;
    faceArm[i] = Math.abs(x) > 0.215 && z < 1.38 ? (x > 0 ? 1 : 2) : 0;
  }
  const { cam, dir, right, up, w, h, pxSize } = view;
  const dg = C.evaluated_depsgraph_get();
  const depth = [], part = [];
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const origin = Vector(cam.location).add(right.mul((px + 0.5 - w / 2) * pxSize)).add(up.mul((h / 2 - py - 0.5) * pxSize));
    const [hit, loc, , face, ob] = S.ray_cast(dg, origin, dir.mul(-1));
    if (!hit) { depth.push(-1); part.push(0); continue; }
    depth.push(+Vector(loc).sub(origin).length.toFixed(4));
    part.push(ob.name === 'Hair' ? 4 : ob.name === 'Jar' ? 5 : ob.name === body.name ? faceArm[face] || 3 : (ob['part'] ?? 3));
  }
  return { depth, part };
}

// the lit render and the flat id pass
export async function shoot(base) {
  const S = C.scene;
  S.render.engine = 'BLENDER_EEVEE';
  await ba.render.frame({ path: `${base}.png`, attach: 'none' });
  S.render.engine = 'BLENDER_WORKBENCH';
  S.display.shading.light = 'FLAT';
  S.display.shading.color_type = 'MATERIAL';
  S.display.render_aa = 'OFF';
  await ba.render.frame({ path: `${base}.id.png`, attach: 'none' });
  S.render.engine = 'BLENDER_EEVEE';
}
