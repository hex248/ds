// builds a blank game boy advance game pak and exports public/models/gba-cart.glb.
// run with scripts/model/build.sh (baku psychoscript, blender z-up).
//
// same scale and conventions as cart.js: the pak lies flat, x across, +y towards its
// top, -y is the end with the contacts that goes into the slot, +z is the label side,
// origin at its centre. the site styles parts by material name and puts each game's
// art on the "CartLabel" quad (0..1 uvs, v up); left as it is, the label is blank.
//
// a real pak is 57 x 35 x 8 mm; the layout is taken from photos of the real thing.

import { createBuilder, roundedRect } from "./shapes.js";

/** ds.js's scale: 1.4 units = 156 mm */
const MM = 1.4 / 156;
const mm = (v) => v * MM;

const WIDTH = mm(57);
const LENGTH = mm(35);
const THICK = mm(8);
/** the end that goes into the slot is a little narrower than the rest */
const NECK = mm(9.5);
const NECK_INSET = mm(1.5);
const TOP_CHAMFER = mm(1.6);

const LABEL_W = mm(45);
const LABEL_H = mm(20);
const LABEL_TOP = LENGTH / 2 - mm(7.5);
const RECESS = mm(0.5);

await ba.session.reset({});

const materials = {};
function material(name, rgb) {
  const m = D.materials.new(name);
  m.diffuse_color = [...rgb, 1];
  materials[name] = m;
}
// the usual dark grey shell
material("CartShell", [0.2, 0.2, 0.21]);
material("CartLabel", [1, 1, 1]);
material("CartMark", [0.15, 0.15, 0.16]);
material("CartContacts", [0.95, 0.75, 0.4]);
material("CartDark", [0.03, 0.03, 0.03]);

const { prism, quad } = createBuilder({ D, C, bulk, materials });

/** the pak's outline: chamfered top corners, and the neck stepped in at the bottom */
function outline() {
  const x = WIDTH / 2;
  const y = LENGTH / 2;
  const n = x - NECK_INSET;
  const neckTop = -y + NECK;
  const r = mm(0.8);
  return [
    [-n + r, -y],
    [n - r, -y],
    [n, -y + r],
    [n, neckTop - mm(0.6)],
    [x, neckTop + mm(0.6)],
    [x, y - TOP_CHAMFER],
    [x - TOP_CHAMFER, y],
    [-x + TOP_CHAMFER, y],
    [-x, y - TOP_CHAMFER],
    [-x, neckTop + mm(0.6)],
    [-n, neckTop - mm(0.6)],
    [-n, -y + r],
  ];
}

const front = THICK / 2;
const back = -THICK / 2;
const pak = await prism("Card", outline(), back, front, "CartShell", { bevel: mm(0.6) });

// the label window, pressed into the front, and the blank label in it
const labelY = LABEL_TOP - LABEL_H / 2;
const window = await prism("Window", roundedRect(LABEL_W + mm(1.6), LABEL_H + mm(1.6), mm(1.6), 6), front - RECESS, front + mm(1), "CartMark", {
  at: [0, labelY, 0],
});
const cut = pak.modifiers.new("Window", "BOOLEAN");
cut.operation = "DIFFERENCE";
cut.object = window;
cut.solver = "EXACT";
// the back of the neck is stepped down a little, where the board's edge runs out to the contacts
const neckStep = await prism("NeckStep", roundedRect(WIDTH + mm(2), NECK + mm(1), mm(0.1), 1), back - mm(1), back + mm(0.6), "CartMark", {
  at: [0, -LENGTH / 2 + NECK / 2 - mm(0.5), 0],
});
const step = pak.modifiers.new("NeckStep", "BOOLEAN");
step.operation = "DIFFERENCE";
step.object = neckStep;
step.solver = "EXACT";
bpy.ops.object.convert({ target: "MESH" }, { selected_objects: [pak], active_object: pak });
D.objects.remove(window);
D.objects.remove(neckStep);
await quad("CartLabel", LABEL_W, LABEL_H, "CartLabel", { parent: pak, at: [0, labelY, front - RECESS + mm(0.06)] });

// the grip across the top: a low raised band whose lower edge bows down in the middle
const grip = [];
const steps = 16;
const gripHalf = WIDTH / 2 - TOP_CHAMFER - mm(0.6);
for (let i = 0; i <= steps; i++) {
  const t = i / steps;
  const gx = -gripHalf + t * gripHalf * 2;
  grip.push([gx, LENGTH / 2 - mm(3.8) - Math.sin(t * Math.PI) * mm(1.8)]);
}
grip.push([gripHalf, LENGTH / 2 - mm(0.7)], [-gripHalf, LENGTH / 2 - mm(0.7)]);
await prism("Grip", grip, front - mm(0.1), front + mm(0.55), "CartShell", { parent: pak, bevel: mm(0.25) });

// the arrow under the label points the way in
await prism(
  "Arrow",
  [
    [mm(-2.4), 0],
    [0, mm(-1.8)],
    [mm(2.4), 0],
  ],
  front - mm(0.05),
  front + mm(0.15),
  "CartMark",
  { parent: pak, at: [0, labelY - LABEL_H / 2 - mm(3.2), 0] },
);

// the back: the screw near the top, the moulded plate under it, a dimple, and a rail
// down either side
await prism("Screw", roundedRect(mm(3.2), mm(3.2), mm(1.6), 6), back - mm(0.25), back + mm(0.05), "CartDark", {
  parent: pak,
  at: [0, LENGTH / 2 - mm(4.2), 0],
});
await prism("Plate", roundedRect(mm(20), mm(9.5), mm(1.2), 4), back - mm(0.2), back + mm(0.05), "CartMark", {
  parent: pak,
  at: [0, LENGTH / 2 - mm(12), 0],
  bevel: mm(0.15),
});
await prism("Dimple", roundedRect(mm(2.2), mm(2.2), mm(1.1), 6), back - mm(0.05), back + mm(0.3), "CartDark", {
  parent: pak,
  at: [0, -mm(2.5), 0],
});
for (const side of [-1, 1]) {
  await prism(`Rail_${side < 0 ? "L" : "R"}`, roundedRect(mm(3), LENGTH - NECK - mm(2.5), mm(0.6), 3), back - mm(0.3), back + mm(0.05), "CartShell", {
    parent: pak,
    at: [side * mm(18), (LENGTH / 2 - mm(1.2) + (-LENGTH / 2 + NECK)) / 2, 0],
    bevel: mm(0.15),
  });
}

// the contacts end: an open mouth with the board's edge set inside it
const mouth = await prism("Mouth", roundedRect(WIDTH - NECK_INSET * 2 - mm(3), THICK - mm(3.4), mm(0.6), 3), -mm(0.05), mm(0.02), "CartDark", {
  parent: pak,
  at: [0, -LENGTH / 2, -mm(0.4)],
});
mouth.data.transform(Matrix.Rotation(Math.PI / 2, 4, "X"));
for (let i = 0; i < 32; i++) {
  const strip = await quad(`Contact_${i}`, mm(0.85), mm(1.6), "CartContacts", {
    parent: pak,
    at: [(i - 15.5) * mm(1.5), -LENGTH / 2 - mm(0.04), -mm(0.4)],
  });
  strip.rotation_euler = [Math.PI / 2, 0, 0];
}

const meshes = Array.from(D.objects).filter((o) => o.type === "MESH");
for (const ob of meshes) ob.data.shade_smooth();
bpy.ops.object.shade_smooth_by_angle({ angle: (35 * Math.PI) / 180, keep_sharp_edges: true }, { selected_objects: meshes, active_object: meshes[0] });

const glb = params.out ? await ba.export.glb({ path: params.out, objects: Array.from(D.objects).map((o) => o.name) }) : null;

let preview = null;
if (params.preview) {
  preview = await ba.render.contact_sheet({
    path: params.preview,
    preset: "workbench",
    tile_width: 480,
    tile_height: 480,
    views: [
      { label: "label", location: [0.12, -0.2, 0.75], target: [0, 0, 0], lens: 50 },
      { label: "back", location: [-0.12, -0.2, -0.75], target: [0, 0, 0], lens: 50 },
      { label: "three-quarter", location: [0.45, -0.35, 0.45], target: [0, 0, 0], lens: 50 },
      { label: "contacts", location: [0.1, -0.7, 0.15], target: [0, 0, 0], lens: 50 },
      { label: "front, as photographed", location: [-0.18, -0.32, 0.62], target: [0, 0, 0], up: [0.35, 1, 0], lens: 50 },
      { label: "back, as photographed", location: [0, 0, -0.8], target: [0, 0, 0], up: [0, 1, 0], lens: 50 },
    ],
  });
}

return { glb: glb ? { bytes: glb.bytes, triangles: glb.triangles, bounds: glb.bounds_yup } : null, preview: preview?.path };
