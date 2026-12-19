// builds the handheld model and exports public/models/ds.glb.
// it's styled after the 3ds xl, the handheld with the biggest screens.
// run with scripts/model/build.sh (baku psychoscript, blender z-up, units arbitrary).
//
// the lid is modelled lying flat open behind the hinge, with its origin on the
// hinge axis: rotating it about x by +a lifts it a degrees, +180 closes it.
// screens are quads with 0..1 uvs, v up towards the top of the picture.
// the site finds parts by object name and styles them by material name.

import { renderFavicon } from "./favicon.js";
import { circle, createBuilder, roundedRect } from "./shapes.js";

// proportions follow the 3ds xl (156 x 93 x 22 mm), so 1.4 units = 156 mm.
const MM = 1.4 / 156;
const BODY_WIDTH = 1.4;
const BASE_DEPTH = 93 * MM;
const BASE_HEIGHT = 0.115;
const LID_DEPTH = 0.81;
const LID_HEIGHT = 0.085;
/** the xl is soft all over: big corners, and edges rounded well into the sides */
const CORNER = 0.13;
const BASE_BEVEL = 0.045;
const LID_BEVEL = 0.034;
const HINGE_RADIUS = 0.045;
/** gap between the hinge axis and the lid's near edge */
const LID_OFFSET = 0.05;
/**
 * a ds picture on either screen is 4:3 at the xl's screen height (85 x 64 mm).
 * the top lcd is wider (5:3); ds games play pillarboxed in its middle.
 */
const SCREEN_W = 85 * MM;
const SCREEN_H = 64 * MM;
const TOP_LCD_W = 106.3 * MM;
/** black glass around each screen, as on the real thing */
const GLASS_MARGIN = 0.022;
/** the top glass is only a hairline bigger than its lcd, which a wide game fills edge to edge */
const TOP_GLASS_RIM = 0.004;
const GLASS_CORNER = 0.018;
/** the game card slot: sized to cart.js's card, with a little play */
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

function screen(name, parent, at) {
  return quad(name, SCREEN_W, SCREEN_H, "Screen", { parent, at });
}

// --- base -------------------------------------------------------------------

const baseCentreY = -BASE_DEPTH / 2;
const top = BASE_HEIGHT;
/** y in the base's space, measured from its back edge (the hinge) towards the front */
const fromBack = (d) => -d - baseCentreY;

const base = await prism("Base", roundedRect(BODY_WIDTH, BASE_DEPTH, CORNER), 0, BASE_HEIGHT, "Body", {
  at: [0, baseCentreY, 0],
  bevel: BASE_BEVEL,
});

// the lid's barrel turns between two raised ears on the base's back corners
await cylinderX("Hinge", HINGE_RADIUS, 0.88, "Trim", { parent: base, at: [0, fromBack(0), top] });
for (const [name, side] of [["HingeEarL", -1], ["HingeEarR", 1]]) {
  await cylinderX(name, HINGE_RADIUS + 0.012, 0.17, "Body", { parent: base, at: [side * 0.545, fromBack(0), top] });
}

const bottomGlassH = SCREEN_H + GLASS_MARGIN * 2;
const screenBottomY = fromBack(0.075 + bottomGlassH / 2);
await prism(
  "BezelBottom",
  roundedRect(SCREEN_W + GLASS_MARGIN * 2, bottomGlassH, GLASS_CORNER),
  top - 0.002,
  top + 0.003,
  "Bezel",
  { parent: base, at: [0, screenBottomY, 0] },
);
await screen("ScreenBottom", base, [0, screenBottomY, top + 0.0035]);

// circle pad above the d-pad on the left, face buttons on the right
const leftX = -0.548;
const padY = fromBack(0.21);
await prism("CirclePadWell", circle(0.088, 40), top - 0.002, top + 0.003, "Trim", { parent: base, at: [leftX, padY, 0] });
await prism("CirclePad", circle(0.066, 40), 0, 0.03, "Button", { parent: base, at: [leftX, padY, top], bevel: 0.012 });

const dpadY = fromBack(0.45);
await prism("DPadWell", circle(0.1, 32), top - 0.002, top + 0.002, "Trim", { parent: base, at: [leftX, dpadY, 0] });
await prism("DPad", cross(0.17, 0.055), 0, 0.026, "Button", { parent: base, at: [leftX, dpadY, top], bevel: 0.008 });

const faceY = fromBack(0.3);
const faceButtons = { X: [0, 1], B: [0, -1], Y: [-1, 0], A: [1, 0] };
for (const [name, [dx, dy]] of Object.entries(faceButtons)) {
  await prism(`Btn_${name}`, circle(0.029), 0, 0.024, "Button", {
    parent: base,
    at: [-leftX + dx * 0.066, faceY + dy * 0.066, top],
    bevel: 0.009,
  });
}

// select, home and start: a strip of flat buttons under the lower screen
const stripY = fromBack(0.745);
for (const [name, x] of [["Btn_Select", -0.2], ["Btn_Home", 0], ["Btn_Start", 0.2]]) {
  await prism(name, roundedRect(0.15, 0.036, 0.018, 6), 0, 0.012, "Button", { parent: base, at: [x, stripY, top], bevel: 0.005 });
}
await prism("Btn_Power", circle(0.02), 0, 0.01, "Button", { parent: base, at: [0.56, stripY, top], bevel: 0.004 });
await prism("Led", circle(0.012), 0, 0.006, "Led", { parent: base, at: [-0.56, stripY, top], bevel: 0.003 });

// shoulder buttons on the back corners, under the hinge ears
for (const [name, side] of [["Btn_L", -1], ["Btn_R", 1]]) {
  await prism(name, roundedRect(0.24, 0.07, 0.03), 0.012, 0.062, "Trim", {
    parent: base,
    at: [side * 0.55, fromBack(0.012), 0],
    bevel: 0.012,
  });
}

// game card slot in the back edge, under the hinge. it's a dark recess painted
// just proud of the back face: a card sliding in disappears into the base.
const slot = await prism("Slot", roundedRect(SLOT_WIDTH, SLOT_HEIGHT, 0.006, 3), -0.002, 0.0015, "Bezel", {
  parent: base,
  at: [0, fromBack(0), SLOT_CENTRE_Z],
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
  bevel: LID_BEVEL,
});

// the wide top lcd under one sheet of glass, the ds picture in its middle
const topGlassH = SCREEN_H + TOP_GLASS_RIM * 2;
const screenTopY = LID_OFFSET + 0.08 + topGlassH / 2;
await prism("BezelTop", roundedRect(TOP_LCD_W + TOP_GLASS_RIM * 2, topGlassH, TOP_GLASS_RIM), -0.002, 0.003, "Bezel", {
  parent: lid,
  at: [0, screenTopY, 0],
});
await screen("ScreenTop", lid, [0, screenTopY, 0.0035]);

await prism("Camera", circle(0.012, 16), -0.002, 0.0015, "Bezel", { parent: lid, at: [0, screenTopY + topGlassH / 2 + 0.045, 0] });

// dotted speaker grilles either side of the top screen
for (const side of [-1, 1]) {
  for (let col = 0; col < 2; col++) {
    for (let row = 0; row < 6; row++) {
      await prism(`Speaker_${side < 0 ? "L" : "R"}${col}${row}`, circle(0.0075, 10), -0.002, 0.001, "Bezel", {
        parent: lid,
        at: [side * (0.6 + col * 0.026), screenTopY + 0.065 - row * 0.026, 0],
      });
    }
  }
}

// the depth slider beside the top screen
const sliderX = TOP_LCD_W / 2 + 0.06;
await prism("SliderTrack", roundedRect(0.018, 0.17, 0.009, 4), -0.002, 0.001, "Bezel", { parent: lid, at: [sliderX, screenTopY + 0.08, 0] });
await prism("Slider", roundedRect(0.02, 0.034, 0.008, 4), 0, 0.008, "Trim", { parent: lid, at: [sliderX, screenTopY + 0.03, 0], bevel: 0.003 });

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

// --- the broken handheld ------------------------------------------------------
//
// the same model with its lid closed, cracked into five pieces: the lid and
// the base each in two along jagged lines, and the hinge. the base's crack
// keeps clear of the card slot, so a seated card rides with one piece. each
// piece's origin is its middle; at their exported places they fit together.

let pieces = null;
if (params.pieces) {
  lid.rotation_euler = [Math.PI, 0, 0];
  C.view_layer.update();

  // bake the bevels in, then gather the parts into lid, base and hinge
  const all = Array.from(D.objects).filter((o) => o.type === "MESH");
  bpy.ops.object.convert({ target: "MESH" }, { selected_objects: all, active_object: all[0] });
  const under = (ob, ancestor) => {
    for (let p = ob.parent; p; p = p.parent) if (p.name === ancestor.name) return true;
    return false;
  };
  const meshesNow = Array.from(D.objects).filter((o) => o.type === "MESH");
  const lidParts = meshesNow.filter((o) => under(o, lid));
  const hinge = D.objects.Hinge;
  const baseParts = meshesNow.filter((o) => !under(o, lid) && o.name !== "Hinge");
  const join = (parts, name) => {
    const active = parts[0];
    bpy.ops.object.join({}, { selected_objects: parts, active_object: active });
    bpy.ops.object.parent_clear({ type: "CLEAR_KEEP_TRANSFORM" }, { selected_objects: [active] });
    active.name = name;
    return active;
  };
  const lidWhole = join(lidParts, "LidWhole");
  const baseWhole = join(baseParts, "BaseWhole");
  bpy.ops.object.parent_clear({ type: "CLEAR_KEEP_TRANSFORM" }, { selected_objects: [hinge] });

  /** a tall jagged wall at x ≈ `at`: everything at lower x is inside it */
  const cutter = async (name, at, seed) => {
    const points = [[-2, -2]];
    for (let i = 0; i <= 10; i++) {
      const y = -1.2 + (i / 10) * 1.5;
      const jag = Math.sin(i * 2.3 + seed) * 0.035 + (i % 2 ? 0.02 : -0.02);
      points.push([at + jag, y]);
    }
    points.push([-2, 2]);
    // counter-clockwise: out along the bottom, up the crack, back along the top
    return prism(name, points, -1, 1, "Bezel");
  };

  const split = async (whole, at, seed, names) => {
    const wall = await cutter(`Cut${names[0]}`, at, seed);
    const other = whole.copy();
    other.data = whole.data.copy();
    C.scene.collection.objects.link(other);
    for (const [ob, operation] of [
      [whole, "INTERSECT"],
      [other, "DIFFERENCE"],
    ]) {
      const cut = ob.modifiers.new("Crack", "BOOLEAN");
      cut.operation = operation;
      cut.object = wall;
      cut.solver = "EXACT";
      cut.use_hole_tolerant = true;
    }
    bpy.ops.object.convert({ target: "MESH" }, { selected_objects: [whole, other], active_object: whole });
    D.objects.remove(wall);
    whole.name = names[0];
    other.name = names[1];
    return [whole, other];
  };

  const [lidL, lidR] = await split(lidWhole, -0.08, 1, ["PieceLidL", "PieceLidR"]);
  const [baseL, baseR] = await split(baseWhole, 0.25, 4, ["PieceBaseL", "PieceBaseR"]);
  hinge.name = "PieceHinge";
  const broken = [lidL, lidR, baseL, baseR, hinge];
  bpy.ops.object.origin_set({ type: "ORIGIN_GEOMETRY", center: "BOUNDS" }, { selected_objects: broken });
  const out = await ba.export.glb({ path: params.pieces, objects: broken.map((o) => o.name) });
  pieces = { bytes: out.bytes, triangles: out.triangles };
}

return {
  glb: { bytes: glb.bytes, triangles: glb.triangles, bounds: glb.bounds_yup },
  favicon: favicon?.path,
  preview: preview?.path,
  pieces,
};
