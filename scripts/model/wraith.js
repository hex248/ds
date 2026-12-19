// builds the thing behind the handheld and exports public/models/wraith.glb.
// run with scripts/model/build.sh (baku psychoscript, blender z-up).
//
// a tall figure in tattered robes and a deep hood, the hood's void holding a
// pale skull with bulging, staring eyes. its arms are separate objects with
// their origins at the shoulders, reaching forward (-y) at rest, so the site
// can swing them: the long right arm slams the lid, the left one shushes.
// it faces -y, towards the camera; its origin is on the ground between its feet.
// the site finds parts by object name and styles them by material name.

import { createBuilder } from "./shapes.js";

await ba.session.reset({});

const materials = {};
function material(name, rgb) {
  const m = D.materials.new(name);
  m.diffuse_color = [...rgb, 1];
  materials[name] = m;
}
material("Robe", [0.08, 0.08, 0.1]);
material("Skull", [0.78, 0.74, 0.66]);
material("Bone", [0.7, 0.66, 0.58]);
material("Socket", [0.01, 0.01, 0.01]);
material("Eye", [0.9, 0.88, 0.82]);

const { link, mesh } = createBuilder({ D, C, bulk, materials });

// --- generators ----------------------------------------------------------------

/** deterministic noise in 0..1 */
function noise(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/**
 * a surface of revolution about z: `rings` are [radius, z] from bottom to top,
 * `shape(angle, ring)` returns [radius scale, z offset] for folds and tatters
 */
function lathe(rings, segments, shape = () => [1, 0], { xScale = () => 1 } = {}) {
  const positions = [];
  rings.forEach(([r, z], ri) => {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const [scale, dz] = shape(a, ri);
      positions.push(Math.cos(a) * r * scale * xScale(z), Math.sin(a) * r * scale, z + dz);
    }
  });
  const faces = [];
  for (let ri = 0; ri < rings.length - 1; ri++)
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      const a = ri * segments;
      const b = (ri + 1) * segments;
      faces.push([a + i, a + j, b + j, b + i]);
    }
  return { positions, faces };
}

/** an ellipsoid, `deform([x, y, z])` reshaping each vertex; `keep(center)` drops faces to cut openings */
function ellipsoid(rx, ry, rz, { u = 18, v = 12, deform = (p) => p, keep = () => true } = {}) {
  const positions = [];
  for (let j = 0; j <= v; j++) {
    const theta = (j / v) * Math.PI;
    for (let i = 0; i < u; i++) {
      const phi = (i / u) * Math.PI * 2;
      const p = deform([Math.sin(theta) * Math.cos(phi) * rx, Math.sin(theta) * Math.sin(phi) * ry, -Math.cos(theta) * rz]);
      positions.push(...p);
    }
  }
  const faces = [];
  for (let j = 0; j < v; j++)
    for (let i = 0; i < u; i++) {
      const k = (i + 1) % u;
      const face = [j * u + i, j * u + k, (j + 1) * u + k, (j + 1) * u + i];
      const centre = [0, 1, 2].map((axis) => face.reduce((sum, idx) => sum + positions[idx * 3 + axis], 0) / 4);
      if (keep(centre)) faces.push(face);
    }
  return { positions, faces };
}

/** a tapering tube along a path of [x, y, z] points, with a radius per point */
function tube(points, radii, sides = 6) {
  const positions = [];
  const faces = [];
  points.forEach((p, k) => {
    // a frame around the path's direction here
    const next = points[Math.min(k + 1, points.length - 1)];
    const prev = points[Math.max(k - 1, 0)];
    const d = [next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]];
    const len = Math.hypot(...d) || 1;
    const t = d.map((c) => c / len);
    const helper = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    let n = [t[1] * helper[2] - t[2] * helper[1], t[2] * helper[0] - t[0] * helper[2], t[0] * helper[1] - t[1] * helper[0]];
    const nl = Math.hypot(...n);
    n = n.map((c) => c / nl);
    const b = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const r = radii[k];
      positions.push(
        p[0] + (n[0] * Math.cos(a) + b[0] * Math.sin(a)) * r,
        p[1] + (n[1] * Math.cos(a) + b[1] * Math.sin(a)) * r,
        p[2] + (n[2] * Math.cos(a) + b[2] * Math.sin(a)) * r,
      );
    }
  });
  for (let k = 0; k < points.length - 1; k++)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      faces.push([k * sides + i, k * sides + j, (k + 1) * sides + j, (k + 1) * sides + i]);
    }
  // caps
  faces.push([...Array(sides).keys()].reverse());
  faces.push([...Array(sides).keys()].map((i) => (points.length - 1) * sides + i));
  return { positions, faces };
}

/** several meshes' data as one */
function combine(...parts) {
  const positions = [];
  const faces = [];
  for (const part of parts) {
    const offset = positions.length / 3;
    positions.push(...part.positions);
    faces.push(...part.faces.map((f) => f.map((i) => i + offset)));
  }
  return { positions, faces };
}

function moved({ positions, faces }, [dx, dy, dz]) {
  return { positions: positions.map((v, i) => v + [dx, dy, dz][i % 3]), faces };
}

async function part(name, data, mat, options) {
  return mesh(name, data.positions, data.faces, mat, options);
}

// --- the body ---------------------------------------------------------------------

const root = link(D.objects.new("Wraith", null), null, [0, 0, 0]);
root.empty_display_size = 0.2;

// the robe: wide at the tattered hem, folds running down it, broad at the shoulders
const robeRings = [
  [0.82, 0],
  [0.78, 0.22],
  [0.64, 0.7],
  [0.52, 1.15],
  [0.48, 1.42],
  [0.4, 1.6],
  [0.24, 1.74],
];
const robe = lathe(
  robeRings,
  28,
  (a, ri) => {
    const fold = 1 + 0.06 * Math.sin(a * 9 + ri * 0.7) + 0.03 * Math.sin(a * 23);
    // the hem hangs in ragged tatters
    const tatter = ri === 0 ? -0.32 * noise(Math.round(a * 10), 1) ** 2 : 0;
    return [fold, tatter];
  },
  { xScale: (z) => 1 + Math.min(z / 1.4, 1) * 0.18 },
);
await part("Robe", robe, "Robe", { parent: root });

// the hood: deep, peaked at the back, its front open on a void
const hoodCentre = [0, 0.02, 2.0];
const hood = ellipsoid(0.38, 0.4, 0.46, {
  u: 22,
  v: 14,
  deform: ([x, y, z]) => {
    // a peak drooping back from the crown, and a lip hanging over the face
    const peak = Math.max(0, z / 0.46) ** 3;
    const lip = y < -0.25 && z > 0.1 ? 0.06 : 0;
    return [x * (1 - peak * 0.4) + hoodCentre[0], y + peak * 0.18 + hoodCentre[1], z + peak * 0.14 - lip + hoodCentre[2]];
  },
  keep: ([x, y, z]) => !(y < hoodCentre[1] - 0.18 && Math.abs(x) < 0.27 && z > 1.66 && z < 2.26),
});
await part("Hood", hood, "Robe", { parent: root });

// the face, pale in the hood's dark: a skull, narrow at the jaw
const faceCentre = [0, -0.14, 1.97];
const skull = ellipsoid(0.19, 0.16, 0.24, {
  u: 18,
  v: 12,
  deform: ([x, y, z]) => {
    // gaunt: a narrow jaw, hollow cheeks under jutting cheekbones
    const jaw = z < -0.04 ? 0.72 + (z + 0.26) * 0.9 : 1;
    const cheek = Math.abs(z + 0.01) < 0.04 ? 1.08 : z < -0.03 && z > -0.12 ? 0.9 : 1;
    return [x * jaw * cheek + faceCentre[0], y + faceCentre[1], z * 1.08 + faceCentre[2]];
  },
});
await part("Face", skull, "Skull", { parent: root });

// deep sockets, and the eyes bulging in them, staring
const front = faceCentre[1] - 0.16;
for (const side of [-1, 1]) {
  const ex = side * 0.082;
  // deep, dark sockets with a small staring eye in each, too wide open
  await part("Socket" + (side < 0 ? "L" : "R"), moved(ellipsoid(0.07, 0.03, 0.062, { u: 12, v: 8 }), [ex, front + 0.02, 2.04]), "Socket", { parent: root });
  await part("Eye" + (side < 0 ? "L" : "R"), moved(ellipsoid(0.026, 0.022, 0.026, { u: 12, v: 8 }), [ex, front - 0.004, 2.04]), "Eye", { parent: root });
  await part("Pupil" + (side < 0 ? "L" : "R"), moved(ellipsoid(0.008, 0.006, 0.008, { u: 8, v: 6 }), [ex, front - 0.026, 2.04]), "Socket", { parent: root });
}
// the nose: a dark hollow
await part("Nose", moved(ellipsoid(0.02, 0.02, 0.035, { u: 8, v: 6 }), [0, front + 0.01, 1.94]), "Socket", { parent: root });
// the mouth: a dark slit between two rows of long teeth
// the mouth hangs open, a dark gap between two rows of long teeth
await part("Mouth", moved(ellipsoid(0.08, 0.02, 0.045, { u: 12, v: 6 }), [0, front + 0.035, 1.82]), "Socket", { parent: root });
const teeth = [];
for (let i = 0; i < 8; i++) {
  const x = (i - 3.5) * 0.018;
  const curve = Math.abs(x) * 0.3;
  teeth.push(moved(ellipsoid(0.0075, 0.008, 0.026, { u: 6, v: 4 }), [x, front + 0.028 + curve, 1.858]));
  teeth.push(moved(ellipsoid(0.0075, 0.008, 0.024, { u: 6, v: 4 }), [x, front + 0.028 + curve, 1.782]));
}
await part("Teeth", combine(...teeth), "Skull", { parent: root });

// --- the arms ---------------------------------------------------------------------

/**
 * a bony hand at the end of an arm reaching along -y: a palm and long jointed
 * fingers. `bend(i)` is how far finger i curls; `up` raises one finger straight
 */
function hand(at, { bend = () => 0.15, up = -1 } = {}) {
  const [hx, hy, hz] = at;
  const parts = [moved(ellipsoid(0.06, 0.07, 0.022, { u: 10, v: 6 }), [hx, hy - 0.03, hz])];
  for (let i = 0; i < 4; i++) {
    const fx = hx + (i - 1.5) * 0.032;
    const start = [fx, hy - 0.09, hz];
    let points;
    if (i === up) {
      // the shushing finger: straight up
      points = [start, [fx, hy - 0.11, hz + 0.09], [fx, hy - 0.115, hz + 0.18], [fx, hy - 0.115, hz + 0.25]];
    } else {
      const c = bend(i);
      const length = i === 1 || i === 2 ? 0.27 : 0.22;
      points = [start];
      let angle = 0;
      let p = start;
      for (let k = 0; k < 3; k++) {
        angle += c;
        const seg = length / 3;
        p = [p[0], p[1] - Math.cos(angle) * seg, p[2] - Math.sin(angle) * seg];
        points.push(p);
      }
    }
    parts.push(tube(points, [0.012, 0.011, 0.009, 0.006], 5));
  }
  // the thumb, from the inner side
  parts.push(tube([[hx - 0.06, hy - 0.02, hz], [hx - 0.1, hy - 0.08, hz - 0.01], [hx - 0.11, hy - 0.14, hz - 0.03]], [0.013, 0.01, 0.007], 5));
  return combine(...parts);
}

/** an arm with its origin at the shoulder: a ragged sleeve, a bare forearm bone and a hand */
async function arm(name, shoulder, { sleeve, forearm, handOptions }) {
  const pivot = link(D.objects.new(name, null), root, shoulder);
  pivot.empty_display_size = 0.1;
  const cuff = (i) => 1 + 0.25 * noise(i, 7);
  const sleevePath = [
    [0, 0, 0],
    [0, -sleeve * 0.5, -0.03],
    [0, -sleeve, -0.05],
  ];
  const sleeveMesh = tube(sleevePath, [0.15, 0.13, 0.12 * cuff(1)], 9);
  await part(name + "Sleeve", sleeveMesh, "Robe", { parent: pivot });
  const bone = tube(
    [
      [0, -sleeve + 0.05, -0.05],
      [0, -sleeve - forearm * 0.5, -0.05],
      [0, -sleeve - forearm, -0.05],
    ],
    [0.028, 0.022, 0.026],
    6,
  );
  await part(name + "Bone", bone, "Bone", { parent: pivot });
  await part(name + "Hand", hand([0, -sleeve - forearm - 0.03, -0.05], handOptions), "Bone", { parent: pivot });
  return pivot;
}

// the right arm is long, too long, its fingers splayed flat for the slam
await arm("ArmR", [0.5, -0.05, 1.5], { sleeve: 0.62, forearm: 0.6, handOptions: { bend: () => 0.08 } });
// the left is shorter, the hand curled but for one finger raised for silence
await arm("ArmL", [-0.5, -0.05, 1.5], { sleeve: 0.4, forearm: 0.28, handOptions: { bend: (i) => (i === 0 ? 0 : 1.1), up: 0 } });

// --- shading and export ---------------------------------------------------------------

const meshes = Array.from(D.objects).filter((o) => o.type === "MESH");
for (const ob of meshes) ob.data.shade_smooth();
bpy.ops.object.shade_smooth_by_angle({ angle: (40 * Math.PI) / 180, keep_sharp_edges: true }, { selected_objects: meshes, active_object: meshes[0] });

const glb = await ba.export.glb({ path: params.out, objects: Array.from(D.objects).map((o) => o.name) });

let preview = null;
if (params.preview) {
  // pose the arms as the site will: one reaching, one shushing
  D.objects.ArmL.rotation_euler = [-0.9, 0, -0.55];
  C.view_layer.update();
  preview = await ba.render.contact_sheet({
    path: params.preview,
    preset: "workbench",
    tile_width: 480,
    tile_height: 640,
    views: [
      { label: "front", location: [0, -5, 1.6], target: [0, 0, 1.3], lens: 45 },
      { label: "face", location: [0, -1.6, 1.95], target: [0, 0, 1.92], lens: 50 },
      { label: "side", location: [4.5, -1.2, 1.6], target: [0, 0, 1.3], lens: 45 },
    ],
  });
}

return { glb: { bytes: glb.bytes, triangles: glb.triangles, bounds: glb.bounds_yup }, preview: preview?.path };
