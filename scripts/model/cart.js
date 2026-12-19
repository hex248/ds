// builds the game card model and exports public/models/cart.glb.
// run with scripts/model/build.sh (baku psychoscript, blender z-up).
//
// same scale as ds.js (1.4 units = 133 mm), so a 33 x 35 x 3.8 mm card.
// the card lies flat: x across, +y towards its top, -y is the edge with the
// contacts that goes into the slot, +z is the label side. origin at its centre.
// the site styles parts by material name and puts each game's art on the
// "CartLabel" quad (0..1 uvs, v up).

import { createBuilder, roundedRect } from "./shapes.js";

const WIDTH = 0.347;
const LENGTH = 0.368;
const THICK = 0.04;
/** the label sits in a shallow window, framed by a raised rim */
const RIM = 0.004;
const LABEL_W = 0.29;
const LABEL_H = (LABEL_W * 112) / 128;
const LABEL_TOP_MARGIN = 0.026;

await ba.session.reset({});

const materials = {};
function material(name, rgb) {
  const m = D.materials.new(name);
  m.diffuse_color = [...rgb, 1];
  materials[name] = m;
}
material("CartShell", [0.55, 0.45, 0.5]);
material("CartLabel", [1, 1, 1]);
material("CartMark", [0.45, 0.36, 0.4]);
material("CartContacts", [0.95, 0.8, 0.5]);
material("CartDark", [0.05, 0.03, 0.04]);

const { prism, quad } = createBuilder({ D, C, bulk, materials });

/** the card's outline: rounded corners, with the bottom left cut on the diagonal as on the real card */
function outline() {
  const points = roundedRect(WIDTH, LENGTH, 0.012, 4);
  const cut = 0.03;
  const x0 = -WIDTH / 2;
  const y0 = -LENGTH / 2;
  // drop the rounded bottom-left corner (the third of four) and replace it with a chamfer
  const perCorner = points.length / 4;
  const kept = points.filter((_, i) => Math.floor(i / perCorner) !== 2);
  kept.splice(2 * perCorner, 0, [x0, y0 + cut], [x0 + cut, y0]);
  return kept;
}

const card = await prism("Card", outline(), -THICK / 2, THICK / 2 - RIM, "CartShell", { bevel: 0.004 });

// the rim around the label window, as four bars
const labelY = LENGTH / 2 - LABEL_TOP_MARGIN - LABEL_H / 2;
const frameTop = LENGTH / 2 - 0.006;
const frameBottom = -LENGTH / 2 + 0.034;
const frameSide = WIDTH / 2 - 0.006;
const bar = (name, x0, x1, y0, y1) =>
  prism(name, roundedRect(x1 - x0, y1 - y0, 0.003, 2), THICK / 2 - RIM - 0.001, THICK / 2, "CartShell", {
    parent: card,
    at: [(x0 + x1) / 2, (y0 + y1) / 2, 0],
  });
const lx0 = -LABEL_W / 2 - 0.004;
const lx1 = LABEL_W / 2 + 0.004;
const ly0 = labelY - LABEL_H / 2 - 0.004;
const ly1 = labelY + LABEL_H / 2 + 0.004;
await bar("RimTop", -frameSide, frameSide, ly1, frameTop);
await bar("RimBottom", -frameSide, frameSide, frameBottom, ly0);
await bar("RimLeft", -frameSide, lx0, ly0, ly1);
await bar("RimRight", lx1, frameSide, ly0, ly1);

await quad("CartLabel", LABEL_W, LABEL_H, "CartLabel", { parent: card, at: [0, labelY, THICK / 2 - RIM + 0.0002] });

// the arrow under the label points the way in
await prism(
  "Arrow",
  [
    [-0.016, 0],
    [0.016, 0],
    [0, -0.014],
  ],
  0,
  0.0015,
  "CartMark",
  { parent: card, at: [0, frameBottom + (ly0 - frameBottom) / 2 + 0.004, THICK / 2] },
);

// contacts on the back, along the edge that goes in first
const contactsY = -LENGTH / 2 + 0.018;
const window = await quad("Contacts", WIDTH - 0.06, 0.026, "CartDark", { parent: card, at: [0, contactsY, -THICK / 2 - 0.0003] });
window.rotation_euler = [Math.PI, 0, 0];
for (let i = 0; i < 17; i++) {
  const strip = await quad(`Contact_${i}`, 0.009, 0.018, "CartContacts", {
    parent: card,
    at: [(i - 8) * 0.0165, contactsY - 0.002, -THICK / 2 - 0.0006],
  });
  strip.rotation_euler = [Math.PI, 0, 0];
}

// the wordmark moulded into the back
const text = D.curves.new("Wordmark", "FONT");
text.body = "ds";
text.align_x = "CENTER";
text.align_y = "CENTER";
text.size = 0.07;
text.extrude = 0.0008;
const wordmark = D.objects.new("Wordmark", text);
C.scene.collection.objects.link(wordmark);
wordmark.parent = card;
wordmark.location = [0, 0.04, -THICK / 2 - 0.0008];
wordmark.rotation_euler = [0, Math.PI, 0];
const wordmarkMaterial = materials.CartMark;
text.materials.append(wordmarkMaterial);
bpy.ops.object.convert({ target: "MESH" }, { selected_objects: [wordmark], active_object: wordmark });

const meshes = Array.from(D.objects).filter((o) => o.type === "MESH");
for (const ob of meshes) ob.data.shade_smooth();
bpy.ops.object.shade_smooth_by_angle({ angle: (35 * Math.PI) / 180, keep_sharp_edges: true }, { selected_objects: meshes, active_object: meshes[0] });

const glb = await ba.export.glb({ path: params.out, objects: Array.from(D.objects).map((o) => o.name) });

let preview = null;
if (params.preview) {
  preview = await ba.render.contact_sheet({
    path: params.preview,
    preset: "workbench",
    tile_width: 480,
    tile_height: 480,
    views: [
      { label: "label", location: [0.15, -0.25, 0.9], target: [0, 0, 0], lens: 50 },
      { label: "back", location: [-0.15, -0.25, -0.9], target: [0, 0, 0], lens: 50 },
      { label: "edge", location: [0.6, -0.6, 0.25], target: [0, 0, 0], lens: 50 },
    ],
  });
}

return { glb: { bytes: glb.bytes, triangles: glb.triangles, bounds: glb.bounds_yup }, preview: preview?.path };
