// builds the handheld model and exports public/models/ds.glb.
// run with scripts/model/build.sh (baku psychoscript, blender z-up, units arbitrary).
//
// the lid is modelled lying flat open behind the hinge, with its origin on the
// hinge axis: rotating it about x by +a lifts it a degrees, +180 closes it.
// screens are quads with 0..1 uvs, v up towards the top of the picture.
// the site finds parts by object name and styles them by material name.

import { renderFavicon } from "./favicon.js";
import { circle, createBuilder, roundedRect } from "./shapes.js";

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
/** the game card slot: a 33 x 3.8 mm card at this model's scale (1.4 units = 133 mm), with a little play */
const SLOT_WIDTH = 0.37;
const SLOT_HEIGHT = 0.046;
/** height of the slot's centre above the base's underside, clear of the hinge above it */
const SLOT_CENTRE_Z = 0.047;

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

// plus-shaped outline for the d-pad
function cross(length, width) {
  const l = length / 2;
  const w = width / 2;
  return [
    [w, -l], [w, -w], [l, -w], [l, w], [w, w], [w, l],
    [-w, l], [-w, w], [-l, w], [-l, -w], [-w, -w], [-w, -l],
  ];
}

const { link, prism, quad } = createBuilder({ D, C, bulk, materials });

async function cylinderX(name, radius, length, mat, { parent = null, at = [0, 0, 0] } = {}) {
  const ob = await prism(name, circle(radius, 24), -length / 2, length / 2, mat, { parent, at, bevel: 0.008 });
  // the prism runs along z; lay it along x
  ob.data.transform(Matrix.Rotation(Math.PI / 2, 4, "Y"));
  return ob;
}

function glass() {
  return roundedRect(SCREEN_W + GLASS_MARGIN * 2, SCREEN_H + GLASS_MARGIN * 2, GLASS_CORNER);
}

function screen(name, parent, at) {
  return quad(name, SCREEN_W, SCREEN_H, "Screen", { parent, at });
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

// game card slot in the back edge, under the hinge. it's a dark recess painted
// just proud of the back face: a card sliding in disappears into the base.
const slot = await prism("Slot", roundedRect(SLOT_WIDTH, SLOT_HEIGHT, 0.006, 3), -0.002, 0.0015, "Bezel", {
  parent: base,
  at: [0, -baseCentreY, SLOT_CENTRE_Z],
});
// the outline is drawn flat; stand it up against the back face
slot.data.transform(Matrix.Rotation(Math.PI / 2, 4, "X"));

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
