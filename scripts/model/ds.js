// builds the handheld model and exports public/models/ds.glb.
// it's styled after the 3ds xl, the handheld with the biggest screens.
// run with scripts/model/build.sh (baku psychoscript, blender z-up, units arbitrary).
//
// the lid is modelled lying flat open behind the hinge, with its origin on the
// hinge axis: rotating it about x by +a lifts it a degrees, +180 closes it.
// screens are quads with 0..1 uvs, v up towards the top of the picture.
// the site finds parts by object name and styles them by material name. every
// other mesh also has an "Atlas" uv layer into a baked detail texture (see
// detail.js) carrying occlusion, gloss and the two-tone shell.

import { ATLAS_LAYER, attachDetail, bakeDetail, detachDetail } from "./detail.js";
import { renderFavicon } from "./favicon.js";
import { circle, createBuilder, roundedRect } from "./shapes.js";

// proportions follow the 3ds xl (156 x 93 x 22 mm), so 1.4 units = 156 mm.
const MM = 1.4 / 156;
const BODY_WIDTH = 1.4;
const BASE_DEPTH = 93 * MM;
const BASE_HEIGHT = 0.115;
const LID_DEPTH = 0.81;
const LID_HEIGHT = 0.085;
/** the xl is soft all over: big front corners, and edges rounded well into the sides */
const CORNER = 0.13;
/** the corners either side of the hinge are nearly square */
const HINGE_CORNER = 0.04;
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
/**
 * the shell is two-tone, as on the real thing: the lid's outside and the base's
 * bottom cover in the body colour, glossy, wrapping a third of the way up the
 * sides; the band round the middle in the trim colour; the inner faces matte.
 */
const BASE_COVER_HEIGHT = 0.036;
const LID_COVER_DEPTH = 0.055;
/** the trim coloured strip across the underside along the hinge */
const HINGE_STRIP = 0.09;
const SEAM = 0.006;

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

const { link, prism, frame, lathe, quad } = createBuilder({ D, C, bulk, materials });

/** a flat part standing on a side face: `facing` is the outward axis, "x", "-x" or "-y" */
async function onSide(name, outline, mat, facing, at, parent) {
  const ob = await prism(name, outline, -0.002, 0.0015, mat, { parent, at });
  const turn = { x: ["Y", -1], "-x": ["Y", 1], "-y": ["X", -1] }[facing];
  ob.data.transform(Matrix.Rotation((turn[1] * Math.PI) / 2, 4, turn[0]));
  return ob;
}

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

const base = await prism(
  "Base",
  roundedRect(BODY_WIDTH, BASE_DEPTH, [HINGE_CORNER, HINGE_CORNER, CORNER, CORNER]),
  0,
  BASE_HEIGHT,
  "Body",
  { at: [0, baseCentreY, 0], bevel: BASE_BEVEL },
);

// the lid's long barrel turns between two short knuckles on the base's back corners
await cylinderX("Hinge", HINGE_RADIUS, 1.08, "Trim", { parent: base, at: [0, fromBack(0), top] });
for (const [name, side] of [["HingeEarL", -1], ["HingeEarR", 1]]) {
  await cylinderX(name, HINGE_RADIUS + 0.012, 0.14, "Body", { parent: base, at: [side * 0.62, fromBack(0), top] });
}

// the lower screen sits down in a well, behind a raised frame
const bottomGlassW = SCREEN_W + GLASS_MARGIN * 2;
const bottomGlassH = SCREEN_H + GLASS_MARGIN * 2;
const screenBottomY = fromBack(0.075 + bottomGlassH / 2);
await prism("BezelBottom", roundedRect(bottomGlassW, bottomGlassH, GLASS_CORNER), top - 0.002, top + 0.003, "Bezel", {
  parent: base,
  at: [0, screenBottomY, 0],
});
await screen("ScreenBottom", base, [0, screenBottomY, top + 0.0035]);
const FRAME = 0.018;
await frame(
  "ScreenFrame",
  roundedRect(bottomGlassW + FRAME * 2, bottomGlassH + FRAME * 2, GLASS_CORNER + FRAME),
  roundedRect(bottomGlassW + 0.004, bottomGlassH + 0.004, GLASS_CORNER + 0.002),
  top - 0.002,
  top + 0.009,
  "Body",
  { parent: base, at: [0, screenBottomY, 0], bevel: 0.004 },
);

// circle pad above the d-pad on the left, face buttons on the right
const leftX = -0.54;
const padY = fromBack(0.21);
await prism("CirclePadWell", circle(0.1, 48), top - 0.002, top + 0.002, "Trim", { parent: base, at: [leftX, padY, 0] });
await frame("CirclePadCollar", circle(0.1, 48), circle(0.083, 48), top - 0.002, top + 0.01, "Body", {
  parent: base,
  at: [leftX, padY, 0],
  bevel: 0.004,
});
// a smooth cap, dished in the middle
await lathe(
  "CirclePad",
  [[0.07, 0], [0.07, 0.019], [0.068, 0.025], [0.063, 0.028], [0.054, 0.0285], [0.03, 0.025], [0, 0.0235]],
  "Button",
  { parent: base, at: [leftX, padY, top], segments: 40 },
);

const dpadY = fromBack(0.45);
await prism("DPadWell", cross(0.2, 0.078), top - 0.002, top + 0.002, "Trim", { parent: base, at: [leftX, dpadY, 0] });
await prism("DPad", cross(0.18, 0.058), 0, 0.026, "Button", { parent: base, at: [leftX, dpadY, top], bevel: 0.008 });

// domed face buttons
const faceY = fromBack(0.3);
const faceButtons = { X: [0, 1], B: [0, -1], Y: [-1, 0], A: [1, 0] };
for (const [name, [dx, dy]] of Object.entries(faceButtons)) {
  await lathe(`Btn_${name}`, [[0.03, 0], [0.03, 0.014], [0.028, 0.02], [0.022, 0.025], [0.012, 0.0275], [0, 0.028]], "Button", {
    parent: base,
    at: [-leftX + dx * 0.068, faceY + dy * 0.068, top],
  });
}

// select, home and start: one bar of three keys right under the screen frame, as wide as it
const barW = bottomGlassW + FRAME * 2;
const keyGap = 0.006;
const keyW = (barW - keyGap * 2) / 3;
const keyH = 0.042;
const stripY = screenBottomY - bottomGlassH / 2 - FRAME - 0.004 - keyH / 2;
for (const [name, i] of [["Btn_Select", -1], ["Btn_Home", 0], ["Btn_Start", 1]]) {
  await prism(name, roundedRect(keyW, keyH, 0.008, 4), 0, 0.01, "Button", {
    parent: base,
    at: [i * (keyW + keyGap), stripY, top],
    bevel: 0.004,
  });
}
await prism("Mic", circle(0.006, 10), top - 0.002, top + 0.001, "Bezel", { parent: base, at: [barW / 2 + 0.02, stripY, 0] });
await prism("Btn_Power", circle(0.026, 24), 0, 0.01, "Button", { parent: base, at: [0.545, fromBack(0.725), top], bevel: 0.004 });
// power and charge lights at the front right, on the lip
await prism("Led", roundedRect(0.022, 0.012, 0.004, 3), 0, 0.004, "Led", { parent: base, at: [0.5, fromBack(0.782), top], bevel: 0.002 });
await prism("LedCharge", roundedRect(0.022, 0.012, 0.004, 3), 0, 0.004, "Trim", { parent: base, at: [0.56, fromBack(0.782), top], bevel: 0.002 });

// shoulder buttons on the back corners, under the hinge knuckles
for (const [name, side] of [["Btn_L", -1], ["Btn_R", 1]]) {
  await prism(name, roundedRect(0.22, 0.07, 0.03), 0.012, 0.062, "Trim", {
    parent: base,
    at: [side * 0.57, fromBack(0.012), 0],
    bevel: 0.012,
  });
}

// the edges: headphone jack at the front left, the volume slider on the left,
// stylus and wireless switch on the right, the charge port on the back
const sideZ = 0.057;
const halfW = BODY_WIDTH / 2;
await onSide("Jack", circle(0.011, 16), "Bezel", "-y", [-0.5, fromBack(BASE_DEPTH), sideZ], base);
await onSide("VolumeTrack", roundedRect(0.012, 0.11, 0.006, 4), "Bezel", "-x", [-halfW, fromBack(0.3), sideZ], base);
await onSide("Volume", roundedRect(0.014, 0.03, 0.006, 4), "Trim", "-x", [-halfW - 0.002, fromBack(0.27), sideZ], base);
await onSide("Stylus", circle(0.0115, 16), "Bezel", "x", [halfW, fromBack(0.5), sideZ], base);
await onSide("WirelessSwitch", roundedRect(0.012, 0.05, 0.006, 4), "Trim", "x", [halfW + 0.001, fromBack(0.2), sideZ], base);
const port = await prism("Port", roundedRect(0.055, 0.02, 0.006, 3), -0.002, 0.0015, "Bezel", {
  parent: base,
  at: [0.28, fromBack(0), SLOT_CENTRE_Z],
});
port.data.transform(Matrix.Rotation(Math.PI / 2, 4, "X"));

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
await prism("LidShell", roundedRect(BODY_WIDTH, LID_DEPTH, [CORNER, CORNER, HINGE_CORNER, HINGE_CORNER]), -LID_HEIGHT, 0, "Body", {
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

// the inner camera above the screen, between two little bumpers, and a bumper in each corner
const cameraY = screenTopY + topGlassH / 2 + 0.045;
await prism("CameraRing", circle(0.02, 20), -0.002, 0.002, "Trim", { parent: lid, at: [0, cameraY, 0], bevel: 0.0015 });
await prism("Camera", circle(0.012, 16), -0.002, 0.0028, "Bezel", { parent: lid, at: [0, cameraY, 0] });
const bumpers = [[-0.17, cameraY], [0.17, cameraY], [-0.62, 0.12], [0.62, 0.12], [-0.6, 0.79], [0.6, 0.79]];
for (const [i, [x, y]] of bumpers.entries()) {
  await prism(`Bumper_${i}`, roundedRect(0.016, 0.016, 0.004, 3), -0.002, 0.003, "Trim", { parent: lid, at: [x, y, 0], bevel: 0.0015 });
}

// a speaker either side of the top screen: a ring of eight holes round one
const speakerX = (TOP_LCD_W / 2 + BODY_WIDTH / 2 - LID_BEVEL) / 2;
const speakerY = screenTopY + 0.05;
for (const side of [-1, 1]) {
  const holes = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * 0.027, Math.sin((i * Math.PI) / 4) * 0.027])];
  for (const [i, [dx, dy]] of holes.entries()) {
    await prism(`Speaker_${side < 0 ? "L" : "R"}${i}`, circle(0.0065, 10), -0.002, 0.001, "Bezel", {
      parent: lid,
      at: [side * speakerX + dx, speakerY + dy, 0],
    });
  }
}

// the depth slider at the right edge, under the speaker
const sliderX = BODY_WIDTH / 2 - LID_BEVEL - 0.022;
await prism("SliderTrack", roundedRect(0.018, 0.17, 0.009, 4), -0.002, 0.001, "Bezel", { parent: lid, at: [sliderX, screenTopY - 0.1, 0] });
await prism("Slider", roundedRect(0.022, 0.036, 0.008, 4), 0, 0.009, "Button", { parent: lid, at: [sliderX, screenTopY - 0.15, 0], bevel: 0.003 });

// the two outer cameras near the outside's front edge, left of centre, and their light
const outer = -LID_HEIGHT;
const outerY = LID_OFFSET + LID_DEPTH - 0.13;
for (const [name, x] of [["CameraOuterL", -0.272], ["CameraOuterR", 0.042]]) {
  await prism(name, circle(0.03, 24), outer - 0.003, outer + 0.002, "Bezel", { parent: lid, at: [x, outerY, 0], bevel: 0.002 });
}
await prism("CameraLight", circle(0.006, 10), outer - 0.0015, outer + 0.001, "Bezel", { parent: lid, at: [0.15, outerY - 0.02, 0] });

// --- shading and export -----------------------------------------------------

const meshes = Array.from(D.objects).filter((o) => o.type === "MESH");
for (const ob of meshes) ob.data.shade_smooth();
bpy.ops.object.shade_smooth_by_angle({ angle: (35 * Math.PI) / 180, keep_sharp_edges: true }, { selected_objects: meshes, active_object: meshes[0] });
// bake the bevels in, so the atlas covers the faces that are exported
bpy.ops.object.convert({ target: "MESH" }, { selected_objects: meshes, active_object: meshes[0] });
const baked = Array.from(D.objects).filter((o) => o.type === "MESH");

// detail rules, in world space with the lid lying flat open: z up, the base's
// underside at z = 0, the hinge along y = 0, the base at -y and the lid at +y
const zones = {
  baseShell: (g) => {
    const side = g.lt(g.abs(g.nz), 0.75);
    const up = g.gt(g.nz, 0.75);
    const down = g.lt(g.nz, -0.75);
    const band = g.mul(side, g.gt(g.z, BASE_COVER_HEIGHT));
    const cover = g.mul(side, g.not(band));
    const strip = g.mul(down, g.gt(g.y, -HINGE_STRIP));
    const bottom = g.mul(down, g.not(strip));
    return {
      tone: g.add(band, strip),
      gloss: g.add(g.add(g.mul(up, 0.2), g.mul(band, 0.12)), g.add(g.mul(g.add(cover, bottom), 0.85), g.mul(strip, 0.3))),
      seam: g.add(g.mul(side, g.near(g.z, BASE_COVER_HEIGHT, SEAM)), g.mul(down, g.near(g.y, -HINGE_STRIP, SEAM))),
    };
  },
  lidShell: (g) => {
    const seamZ = top - LID_HEIGHT + LID_COVER_DEPTH;
    const side = g.lt(g.abs(g.nz), 0.75);
    const up = g.gt(g.nz, 0.75);
    const band = g.mul(side, g.gt(g.z, seamZ));
    return {
      tone: band,
      gloss: g.add(g.add(g.mul(up, 0.2), g.mul(band, 0.12)), g.mul(g.not(g.add(up, band)), 0.85)),
      seam: g.mul(side, g.near(g.z, seamZ, SEAM)),
    };
  },
  // the hinge knuckles belong to the band
  knuckle: () => ({ tone: 1, gloss: 0.3, seam: 0 }),
  hinge: () => ({ tone: 0, gloss: 0.5, seam: 0 }),
  inner: () => ({ tone: 0, gloss: 0.2, seam: 0 }),
  trim: () => ({ tone: 0, gloss: 0.35, seam: 0 }),
  button: () => ({ tone: 0, gloss: 0.6, seam: 0 }),
  dark: () => ({ tone: 0, gloss: 0.8, seam: 0 }),
};
const zoneByName = { Base: "baseShell", LidShell: "lidShell", HingeEarL: "knuckle", HingeEarR: "knuckle", Hinge: "hinge" };
const zoneByMaterial = { Body: "inner", Trim: "trim", Button: "button", Led: "button", Bezel: "dark", Screen: "dark" };
const detail = await bakeDetail({
  D,
  C,
  bpy,
  objects: baked,
  zones,
  zoneOf: (ob) => zoneByName[ob.name] ?? zoneByMaterial[ob.data.materials[0].name],
  size: params.detailSize ?? 1024,
});
const shaded = ["Body", "Trim", "Button", "Led", "Bezel"].map((name) => materials[name]);
attachDetail(shaded, detail);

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

  // the pieces keep only the atlas uvs, and share the device's copy of the
  // detail texture, then they're gathered into lid, base and hinge
  for (const ob of Array.from(D.objects).filter((o) => o.type === "MESH")) {
    for (const layer of Array.from(ob.data.uv_layers)) if (layer.name !== ATLAS_LAYER) ob.data.uv_layers.remove(layer);
  }
  detachDetail(shaded);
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
