// builds the handheld model and exports public/models/ds.glb.
// run with scripts/model/build.sh (baku psychoscript, blender z-up, units arbitrary).
//
// the lid is modelled lying flat open behind the hinge, with its origin on the
// hinge axis: rotating it about x by +a lifts it a degrees, +180 closes it.
// screens are quads with 0..1 uvs, v up towards the top of the picture.
// the site finds parts by object name and styles them by material name.

import { renderFavicon } from "./favicon.js";

const BODY_WIDTH = 1.4;
const BASE_DEPTH = 0.76;
const BASE_HEIGHT = 0.115;
const LID_DEPTH = 0.74;
const LID_HEIGHT = 0.075;
const CORNER = 0.1;
const HINGE_RADIUS = 0.042;
/** gap between the hinge axis and the lid's near edge */
const LID_OFFSET = 0.045;
const SCREEN_W = 0.6;
const SCREEN_H = 0.45;
/** black glass around each screen, as on the real thing: a thin margin, not a frame */
const GLASS_MARGIN = 0.022;
const GLASS_CORNER = 0.018;

await ba.session.reset({});

const materials = {};
function material(name, rgb) {
  const m = D.materials.new(name);
  m.diffuse_color = [...rgb, 1];
  materials[name] = m;
  return m;
}
material("Body", [0.95, 0.45, 0.6]);
material("Trim", [0.6, 0.22, 0.34]);
material("Bezel", [0.02, 0.015, 0.02]);
material("Button", [1.0, 0.75, 0.82]);
material("Screen", [0.05, 0.05, 0.06]);
material("Led", [1.0, 0.85, 0.9]);

// rounded rectangle outline, counter-clockwise
function roundedRect(w, h, r, segments = 8) {
  const points = [];
  const corners = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, (3 * Math.PI) / 2],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= segments; i++) {
      const a = start + (i / segments) * (Math.PI / 2);
      points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return points;
}

function circle(r, segments = 24) {
  return Array.from({ length: segments }, (_, i) => {
    const a = (i / segments) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

// plus-shaped outline for the d-pad
function cross(length, width) {
  const l = length / 2;
  const w = width / 2;
  return [
    [w, -l], [w, -w], [l, -w], [l, w], [w, w], [w, l],
    [-w, l], [-w, w], [-l, w], [-l, -w], [-w, -w], [-w, -l],
  ];
}

function link(ob, parent, location) {
  C.scene.collection.objects.link(ob);
  if (parent) ob.parent = parent;
  ob.location = location;
  return ob;
}

// extrudes an outline between z0 and z1, with rounded top and bottom edges
async function prism(name, outline, z0, z1, mat, { parent = null, at = [0, 0, 0], bevel = 0 } = {}) {
  const n = outline.length;
  const positions = new Float32Array(n * 2 * 3);
  outline.forEach(([x, y], i) => {
    positions.set([x, y, z0], i * 3);
    positions.set([x, y, z1], (n + i) * 3);
  });
  const faces = [];
  const sizes = [];
  // bottom (reversed so it faces down), top, then sides
  faces.push(...outline.map((_, i) => n - 1 - i));
  sizes.push(n);
  faces.push(...outline.map((_, i) => n + i));
  sizes.push(n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push(i, j, n + j, n + i);
    sizes.push(4);
  }
  const ob = link(D.objects.new(name, D.meshes.new(name)), parent, at);
  await bulk.mesh_upload({
    object: ob.name,
    positions,
    face_vertices: new Int32Array(faces),
    face_sizes: new Int32Array(sizes),
  });
  ob.data.materials.append(materials[mat]);
  if (bevel > 0) {
    const mod = ob.modifiers.new("Bevel", "BEVEL");
    mod.width = bevel;
    mod.segments = 3;
    mod.limit_method = "ANGLE";
    mod.angle_limit = (40 * Math.PI) / 180;
  }
  return ob;
}

async function cylinderX(name, radius, length, mat, { parent = null, at = [0, 0, 0] } = {}) {
  const ob = await prism(name, circle(radius, 24), -length / 2, length / 2, mat, { parent, at, bevel: 0.008 });
  // the prism runs along z; lay it along x
  ob.data.transform(Matrix.Rotation(Math.PI / 2, 4, "Y"));
  return ob;
}

function glass() {
  return roundedRect(SCREEN_W + GLASS_MARGIN * 2, SCREEN_H + GLASS_MARGIN * 2, GLASS_CORNER);
}

async function screen(name, parent, at) {
  const ob = link(D.objects.new(name, D.meshes.new(name)), parent, at);
  const w = SCREEN_W / 2;
  const h = SCREEN_H / 2;
  await bulk.mesh_upload({
    object: ob.name,
    positions: new Float32Array([-w, -h, 0, w, -h, 0, w, h, 0, -w, h, 0]),
    face_vertices: new Int32Array([0, 1, 2, 3]),
    face_sizes: new Int32Array([4]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
  });
  ob.data.materials.append(materials.Screen);
  return ob;
}

// --- base -------------------------------------------------------------------

const baseCentreY = -BASE_DEPTH / 2;
const top = BASE_HEIGHT;

const base = await prism("Base", roundedRect(BODY_WIDTH, BASE_DEPTH, CORNER), 0, BASE_HEIGHT, "Body", {
  at: [0, baseCentreY, 0],
  bevel: 0.03,
});

await cylinderX("Hinge", HINGE_RADIUS, 0.8, "Trim", { parent: base, at: [0, -baseCentreY, top] });

const screenBottomY = -0.39 - baseCentreY;
await prism("BezelBottom", glass(), top - 0.002, top + 0.003, "Bezel", {
  parent: base,
  at: [0, screenBottomY, 0],
});
await screen("ScreenBottom", base, [0, screenBottomY, top + 0.0035]);

const padY = -0.33 - baseCentreY;
await prism("DPadWell", circle(0.115, 32), top - 0.002, top + 0.002, "Trim", { parent: base, at: [-0.52, padY, 0] });
await prism("DPad", cross(0.18, 0.06), 0, 0.026, "Button", { parent: base, at: [-0.52, padY, top], bevel: 0.008 });

const faceButtons = { X: [0, 1], B: [0, -1], Y: [-1, 0], A: [1, 0] };
for (const [name, [dx, dy]] of Object.entries(faceButtons)) {
  await prism(`Btn_${name}`, circle(0.031), 0, 0.024, "Button", {
    parent: base,
    at: [0.52 + dx * 0.068, padY + dy * 0.068, top],
    bevel: 0.009,
  });
}

await prism("Btn_Select", circle(0.019), 0, 0.014, "Button", { parent: base, at: [0.46, -0.57 - baseCentreY, top], bevel: 0.006 });
await prism("Btn_Start", circle(0.019), 0, 0.014, "Button", { parent: base, at: [0.58, -0.57 - baseCentreY, top], bevel: 0.006 });
await prism("Led", circle(0.013), 0, 0.006, "Led", { parent: base, at: [-0.52, -0.6 - baseCentreY, top], bevel: 0.003 });

// shoulder buttons wrap the back corners, either side of the hinge
for (const [name, side] of [["Btn_L", -1], ["Btn_R", 1]]) {
  await prism(name, roundedRect(0.24, 0.07, 0.03), 0.025, 0.1, "Trim", {
    parent: base,
    at: [side * 0.56, -baseCentreY - 0.012, 0],
    bevel: 0.015,
  });
}

// --- lid --------------------------------------------------------------------

const lid = link(D.objects.new("Lid", null), null, [0, 0, top]);
lid.empty_display_size = 0.1;

const lidCentreY = LID_OFFSET + LID_DEPTH / 2;
await prism("LidShell", roundedRect(BODY_WIDTH, LID_DEPTH, CORNER), -LID_HEIGHT, 0, "Body", {
  parent: lid,
  at: [0, lidCentreY, 0],
  bevel: 0.025,
});
await prism("BezelTop", glass(), -0.002, 0.003, "Bezel", { parent: lid, at: [0, lidCentreY, 0] });
await screen("ScreenTop", lid, [0, lidCentreY, 0.0035]);

// speaker slots either side of the top screen
for (const side of [-1, 1]) {
  for (let i = 0; i < 4; i++) {
    await prism(`Speaker_${side < 0 ? "L" : "R"}${i}`, roundedRect(0.11, 0.022, 0.011, 4), -0.002, 0.001, "Bezel", {
      parent: lid,
      at: [side * 0.52, lidCentreY + 0.075 - i * 0.05, 0],
    });
  }
}

// --- shading and export -----------------------------------------------------

const meshes = Array.from(D.objects).filter((o) => o.type === "MESH");
for (const ob of meshes) ob.data.shade_smooth();
bpy.ops.object.shade_smooth_by_angle({ angle: (35 * Math.PI) / 180, keep_sharp_edges: true }, { selected_objects: meshes, active_object: meshes[0] });

// exported flat open (rotation 0); the site poses the lid itself
const glb = await ba.export.glb({ path: params.out, objects: Array.from(D.objects).map((o) => o.name) });

const favicon = params.favicon ? await renderFavicon({ ba, D, C, lid, path: params.favicon }) : null;

let preview = null;
if (params.preview) {
  lid.rotation_euler = [(30 * Math.PI) / 180, 0, 0];
  C.view_layer.update();
  const target = [0, 0, 0.3];
  preview = await ba.render.contact_sheet({
    path: params.preview,
    preset: "workbench",
    tile_width: 640,
    tile_height: 480,
    views: [
      { label: "front", location: [0, -3.2, 1.6], target, lens: 50 },
      { label: "player", location: [0, -1.6, 2.6], target, lens: 40 },
      { label: "side", location: [3.2, 0, 0.6], target, lens: 50 },
      { label: "back", location: [1.6, 2.6, 1.2], target, lens: 50 },
    ],
  });
}

return { glb: { bytes: glb.bytes, triangles: glb.triangles, bounds: glb.bounds_yup }, favicon: favicon?.path, preview: preview?.path };
