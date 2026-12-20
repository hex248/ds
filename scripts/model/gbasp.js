// builds the game boy advance sp (ags-001, platinum silver) and exports public/models/gbasp.glb.
// run with scripts/model/build.sh (baku psychoscript, blender z-up).
//
// it follows ds.js's conventions, at the same scale, so the two stand true to size:
// the lid is modelled lying flat open behind the hinge with its origin on the hinge
// axis (rotating it about x by +a lifts it a degrees, +180 closes it), the screen is a
// quad with 0..1 uvs, and the site finds parts by object name and styles them by
// material name. every other mesh has an "Atlas" uv layer into a baked detail texture
// (see detail.js).
//
// measurements are nintendo's (82 x 84.6 x 24.3 mm closed, a 61.2 x 40.8 mm screen)
// and, for the layout, taken from straight-on photos of the real thing.

import { attachDetail, bakeDetail } from "./detail.js";
import { circle, createBuilder, roundedRect } from "./shapes.js";

/** ds.js's scale: 1.4 units = 156 mm */
const MM = 1.4 / 156;
const mm = (v) => v * MM;

const WIDTH = mm(82);
const BASE_HEIGHT = mm(14);
const LID_HEIGHT = mm(10.3);
/** the hinge barrels are as thick as the lid, their axis at its middle when closed */
const HINGE_RADIUS = LID_HEIGHT / 2;
/** from the hinge axis to the base's front edge */
const BASE_DEPTH = mm(79.5);
/** the lid's near edge stands clear of the base's knuckles as it turns */
const LID_OFFSET = mm(6.5);
const LID_DEPTH = BASE_DEPTH - LID_OFFSET;
const CORNER = mm(5);
const HINGE_CORNER = mm(2);
const BEVEL = mm(2.2);

/** the screen (240 x 160, 3:2) under a black glass panel that carries the logo below it */
const SCREEN_W = mm(61.2);
const SCREEN_H = mm(40.8);
const GLASS_W = mm(69);
const GLASS_H = mm(54);
/** from the glass's top edge (towards the lid's far edge) to the screen's */
const SCREEN_INSET_TOP = mm(5);
const GLASS_FAR_MARGIN = mm(8);

/** a gba cartridge is 57.5 x 8 mm end on; the slot gives it a little play */
const SLOT_W = mm(60);
const SLOT_H = mm(9);
const SLOT_Z = mm(5.5);
/** where the base's top and bottom shells meet, around its sides */
const BASE_SEAM_Z = mm(6.5);
const SEAM = mm(0.5);

await ba.session.reset({});

const materials = {};
function material(name, rgb) {
  const m = D.materials.new(name);
  m.diffuse_color = [...rgb, 1];
  materials[name] = m;
  return m;
}
// platinum silver: the shell a pale, cool metallic grey; the shoulders, feet, screw
// caps and the hinge's end caps a flat warm grey; the buttons a mid grey
material("Body", [0.62, 0.64, 0.67]);
material("Trim", [0.36, 0.36, 0.35]);
material("Button", [0.3, 0.31, 0.33]);
material("Bezel", [0.015, 0.015, 0.017]);
material("Screen", [0.05, 0.05, 0.06]);
material("Led", [0.9, 0.15, 0.1]);

const { link, prism, frame, lathe, quad } = createBuilder({ D, C, bulk, materials });

function cross(length, width) {
  const l = length / 2;
  const w = width / 2;
  return [
    [w, -l], [w, -w], [l, -w], [l, w], [w, w], [w, l],
    [-w, l], [-w, w], [-l, w], [-l, -w], [-w, -w], [-w, -l],
  ];
}

/** a pill (stadium) `length` long and `height` tall, turned `angle` radians */
function pill(length, height, angle = 0, segments = 12) {
  const r = height / 2;
  const half = length / 2 - r;
  const points = [];
  for (const [cx, start] of [[half, -Math.PI / 2], [-half, Math.PI / 2]]) {
    for (let i = 0; i <= segments; i++) {
      const a = start + (i / segments) * Math.PI;
      points.push([cx + Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return points.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}

/** a cylinder along x, from x0 to x1 */
async function barrel(name, radius, x0, x1, mat, { parent = null, at = [0, 0, 0], bevel = mm(0.6) } = {}) {
  const ob = await prism(name, circle(radius, 32), x0, x1, mat, { parent, at, bevel });
  // turning about y takes the extrusion (z) onto x
  ob.data.transform(Matrix.Rotation(Math.PI / 2, 4, "Y"));
  return ob;
}

/**
 * a flat part on a side face: `facing` is the outward axis, "x", "-x", "y" or "-y". on the
 * front and back the outline is [across, up]; on the left and right sides it's [up, along].
 */
async function onSide(name, outline, mat, facing, at, parent, depth = [-mm(0.3), mm(0.25)]) {
  const ob = await prism(name, outline, depth[0], depth[1], mat, { parent, at });
  const turn = { x: ["Y", 1], "-x": ["Y", -1], y: ["X", -1], "-y": ["X", 1] }[facing];
  ob.data.transform(Matrix.Rotation((turn[1] * Math.PI) / 2, 4, turn[0]));
  return ob;
}

// --- base -------------------------------------------------------------------

const top = BASE_HEIGHT;
const axisZ = top + HINGE_RADIUS;
const halfW = WIDTH / 2;
/** y on the base, measured from the hinge axis towards the front edge */
const fromHinge = (d) => -d;

const base = await prism(
  "Base",
  roundedRect(WIDTH, BASE_DEPTH, [HINGE_CORNER, HINGE_CORNER, CORNER, CORNER]),
  0,
  BASE_HEIGHT,
  "Body",
  { at: [0, -BASE_DEPTH / 2, 0], bevel: BEVEL },
);
// children are placed in the base's own space, whose origin is its middle
const baseY = (d) => fromHinge(d) + BASE_DEPTH / 2;

// the hinge: a long knuckle on the base at the left, the lid's barrel in the middle,
// a short knuckle on the base at the right, and grey caps on the ends
const KNUCKLE_L = [-halfW + mm(1.6), mm(-3)];
const LID_BARREL = [mm(-2.6), mm(26.6)];
const KNUCKLE_R = [mm(27), halfW - mm(1.6)];
await barrel("HingeEarL", HINGE_RADIUS, KNUCKLE_L[0], KNUCKLE_L[1], "Body", { parent: base, at: [0, baseY(0), axisZ] });
await barrel("HingeEarR", HINGE_RADIUS, KNUCKLE_R[0], KNUCKLE_R[1], "Body", { parent: base, at: [0, baseY(0), axisZ] });
for (const [name, x0, x1] of [["HingeCapL", -halfW, KNUCKLE_L[0]], ["HingeCapR", KNUCKLE_R[1], halfW]]) {
  await barrel(name, HINGE_RADIUS * 0.93, x0, x1, "Trim", { parent: base, at: [0, baseY(0), axisZ], bevel: mm(0.4) });
}
// the knuckles stand on the base's back edge
for (const [name, [x0, x1]] of [["HingeFootL", KNUCKLE_L], ["HingeFootR", KNUCKLE_R]]) {
  await prism(name, roundedRect(x1 - x0 - mm(1), HINGE_RADIUS * 1.6, mm(0.8), 4), top - mm(1), axisZ, "Body", {
    parent: base,
    at: [(x0 + x1) / 2, baseY(HINGE_RADIUS * 0.2), 0],
  });
}

// the light button, just under the hinge in the middle
await frame("LightRing", circle(mm(3.6), 32), circle(mm(2.7), 32), top - mm(0.2), top + mm(0.5), "Body", {
  parent: base,
  at: [0, baseY(mm(11.6)), 0],
  bevel: mm(0.2),
});
await lathe("Btn_Light", [[mm(2.4), 0], [mm(2.4), mm(0.6)], [mm(2.1), mm(0.9)], [0, mm(1)]], "Button", {
  parent: base,
  at: [0, baseY(mm(11.6)), top],
});

// the d-pad, in a round dish with a raised lip
const dpad = [mm(-21.3), baseY(mm(30.5))];
await prism("DPadWell", circle(mm(13.2), 48), top - mm(0.6), top + mm(0.05), "Body", { parent: base, at: [...dpad, 0] });
await frame("DPadLip", circle(mm(14.4), 48), circle(mm(13.2), 48), top - mm(0.2), top + mm(0.7), "Body", {
  parent: base,
  at: [...dpad, 0],
  bevel: mm(0.3),
});
// its origin is on the face at its middle: the site rocks it about there as it's pressed
await prism("DPad", cross(mm(19.4), mm(6.2)), -mm(0.6), mm(1.6), "Button", {
  parent: base,
  at: [...dpad, top],
  bevel: mm(0.6),
});

// b and a in a pill-shaped dish, tilted up towards a
const ABTILT = (22 * Math.PI) / 180;
const faceCentre = [mm(19.8), baseY(mm(29.4))];
await prism("FaceWell", pill(mm(26.5), mm(13.6), ABTILT), top - mm(0.6), top + mm(0.05), "Body", {
  parent: base,
  at: [...faceCentre, 0],
});
await frame("FaceLip", pill(mm(28.9), mm(16), ABTILT), pill(mm(26.5), mm(13.6), ABTILT), top - mm(0.2), top + mm(0.7), "Body", {
  parent: base,
  at: [...faceCentre, 0],
  bevel: mm(0.3),
});
const abSpacing = mm(13.4) / 2;
for (const [name, side] of [["Btn_B", -1], ["Btn_A", 1]]) {
  await lathe(
    name,
    [[mm(4.15), 0], [mm(4.15), mm(1.2)], [mm(3.9), mm(1.7)], [mm(3), mm(2.05)], [mm(1.6), mm(2.2)], [0, mm(2.25)]],
    "Button",
    {
      parent: base,
      at: [faceCentre[0] + side * abSpacing * Math.cos(ABTILT), faceCentre[1] + side * abSpacing * Math.sin(ABTILT), top - mm(0.6)],
      segments: 40,
    },
  );
}

// the speaker: a diamond of holes in the middle
const speaker = [0, baseY(mm(47))];
const rows = [2, 3, 4, 3, 2];
for (const [r, count] of rows.entries()) {
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * mm(2.6);
    const y = (r - (rows.length - 1) / 2) * mm(2.3);
    await prism(`Speaker_${r}${i}`, circle(mm(0.55), 10), top - mm(0.3), top + mm(0.03), "Bezel", {
      parent: base,
      at: [speaker[0] + x, speaker[1] - y, 0],
    });
  }
}

// select and start: small round buttons, each in a raised ring
for (const [name, x] of [["Btn_Select", mm(-6.9)], ["Btn_Start", mm(6.9)]]) {
  const at = [x, baseY(mm(67)), 0];
  await frame(`${name}Ring`, circle(mm(4.7), 32), circle(mm(3.5), 32), top - mm(0.2), top + mm(0.6), "Body", {
    parent: base,
    at,
    bevel: mm(0.25),
  });
  await lathe(name, [[mm(3.1), 0], [mm(3.1), mm(0.9)], [mm(2.7), mm(1.3)], [mm(1.4), mm(1.45)], [0, mm(1.5)]], "Button", {
    parent: base,
    at: [x, at[1], top - mm(0.3)],
  });
}

// power and charge lights at the right edge, under the hinge
await prism("Led", roundedRect(mm(1.6), mm(2.2), mm(0.3), 3), top - mm(0.2), top + mm(0.1), "Led", {
  parent: base,
  at: [halfW - mm(1.6), baseY(mm(9.7)), 0],
});
await prism("LedCharge", roundedRect(mm(1.6), mm(2.2), mm(0.3), 3), top - mm(0.2), top + mm(0.1), "Bezel", {
  parent: base,
  at: [halfW - mm(1.6), baseY(mm(14.2)), 0],
});

// the back edge, under the hinge: l and r in grey round the corners, and the link
// and charge ports between them
for (const [name, side] of [["Btn_L", -1], ["Btn_R", 1]]) {
  await prism(name, roundedRect(mm(10.5), mm(7), [mm(1), mm(1), mm(1), mm(1)]), mm(0.8), mm(9.5), "Trim", {
    parent: base,
    at: [side * (halfW - mm(5)), baseY(mm(3.1)), 0],
    bevel: mm(1.2),
  });
}
await onSide("PortLink", roundedRect(mm(9.5), mm(4.8), mm(0.8), 3), "Bezel", "y", [mm(-9), baseY(0), mm(6)], base);
await onSide("PortCharge", roundedRect(mm(7.5), mm(4.4), mm(1), 3), "Bezel", "y", [mm(7.5), baseY(0), mm(6)], base);

// the cartridge slot across the front edge, low down
await onSide("Slot", roundedRect(SLOT_W, SLOT_H, mm(1), 3), "Bezel", "-y", [0, baseY(BASE_DEPTH), SLOT_Z], base);

// the volume slider on the left, near the hinge, and the power switch on the right
await onSide("VolumeTrack", roundedRect(mm(5), mm(13), mm(1), 3), "Bezel", "-x", [-halfW, baseY(mm(18)), mm(8)], base);
await onSide("Volume", roundedRect(mm(4), mm(4.5), mm(0.8), 3), "Button", "-x", [-halfW - mm(0.2), baseY(mm(15)), mm(8)], base, [0, mm(0.6)]);
await onSide("PowerTrack", roundedRect(mm(4.6), mm(9), mm(1), 3), "Bezel", "x", [halfW, baseY(mm(62)), mm(8)], base);
await onSide("Btn_Power", roundedRect(mm(3.6), mm(4), mm(0.8), 3), "Button", "x", [halfW + mm(0.2), baseY(mm(60)), mm(8)], base, [0, mm(0.6)]);

// underneath: the battery cover and its screw, and a grey foot in each front corner
await prism("BatteryCover", roundedRect(mm(50), mm(36), mm(1.5), 4), -mm(0.25), mm(0.05), "Body", {
  parent: base,
  at: [0, baseY(mm(46)), 0],
});
await prism("BatteryScrew", circle(mm(1.6), 16), -mm(0.3), mm(0.08), "Bezel", { parent: base, at: [0, baseY(mm(25)), 0] });
await prism("Label", roundedRect(mm(58), mm(20), mm(1), 4), -mm(0.12), mm(0.06), "Bezel", {
  parent: base,
  at: [0, baseY(mm(16)), 0],
});
for (const side of [-1, 1]) {
  await prism(`Foot_${side < 0 ? "L" : "R"}`, roundedRect(mm(6), mm(4), mm(1.5), 4), -mm(0.6), mm(0.2), "Trim", {
    parent: base,
    at: [side * (halfW - mm(6)), baseY(BASE_DEPTH - mm(4.5)), 0],
    bevel: mm(0.4),
  });
}

// --- lid --------------------------------------------------------------------

const lid = link(D.objects.new("Lid", null), null, [0, 0, axisZ]);
lid.empty_display_size = 0.05;
const face = HINGE_RADIUS;
const lidCentreY = LID_OFFSET + LID_DEPTH / 2;

await prism("LidShell", roundedRect(WIDTH, LID_DEPTH, [CORNER, CORNER, HINGE_CORNER, HINGE_CORNER]), -HINGE_RADIUS, HINGE_RADIUS, "Body", {
  parent: lid,
  at: [0, lidCentreY, 0],
  bevel: BEVEL,
});
// the lid's barrel, joined to the lid by a web
await barrel("Hinge", HINGE_RADIUS, LID_BARREL[0], LID_BARREL[1], "Body", { parent: lid });
await prism("HingeWeb", roundedRect(LID_BARREL[1] - LID_BARREL[0], LID_OFFSET + mm(1), mm(0.5), 2), -HINGE_RADIUS * 0.75, HINGE_RADIUS * 0.75, "Body", {
  parent: lid,
  at: [(LID_BARREL[0] + LID_BARREL[1]) / 2, (LID_OFFSET + mm(1)) / 2, 0],
});

// the black glass, the screen near its top and the logo's room below it
const glassFarY = LID_OFFSET + LID_DEPTH - GLASS_FAR_MARGIN;
const glassY = glassFarY - GLASS_H / 2;
await prism("BezelTop", roundedRect(GLASS_W, GLASS_H, mm(1.2), 4), face - mm(0.4), face + mm(0.15), "Bezel", {
  parent: lid,
  at: [0, glassY, 0],
});
await quad("ScreenTop", SCREEN_W, SCREEN_H, "Screen", {
  parent: lid,
  at: [0, glassFarY - SCREEN_INSET_TOP - SCREEN_H / 2, face + mm(0.2)],
});

// grey caps over the screws: three along the far edge, one in each near corner
const caps = [
  [mm(-34.3), LID_OFFSET + LID_DEPTH - mm(3.2)],
  [0, LID_OFFSET + LID_DEPTH - mm(3.6)],
  [mm(34.3), LID_OFFSET + LID_DEPTH - mm(3.2)],
  [mm(-34.6), LID_OFFSET + mm(4.6)],
  [mm(34.6), LID_OFFSET + mm(4.6)],
];
for (const [i, [x, y]] of caps.entries()) {
  await prism(`Cap_${i}`, circle(mm(2.25), 24), face - mm(0.3), face + mm(0.25), "Trim", {
    parent: lid,
    at: [x, y, 0],
    bevel: mm(0.2),
  });
}

// the nintendo plate on the outside, near the far edge
await prism("Plate", pill(mm(22), mm(7)), -face - mm(0.25), -face + mm(0.3), "Bezel", {
  parent: lid,
  at: [0, LID_OFFSET + LID_DEPTH - mm(12), 0],
  bevel: mm(0.2),
});

// --- shading and export -----------------------------------------------------

const meshes = Array.from(D.objects).filter((o) => o.type === "MESH");
for (const ob of meshes) ob.data.shade_smooth();
bpy.ops.object.shade_smooth_by_angle({ angle: (35 * Math.PI) / 180, keep_sharp_edges: true }, { selected_objects: meshes, active_object: meshes[0] });
bpy.ops.object.convert({ target: "MESH" }, { selected_objects: meshes, active_object: meshes[0] });
const baked = Array.from(D.objects).filter((o) => o.type === "MESH");

// detail rules, in world space with the lid lying flat open: z up, the base's underside
// at z = 0, the hinge along y = 0, the base at -y and the lid at +y. the shell is one
// satin silver all over; the seam round the base's sides is pressed in.
const zones = {
  baseShell: (g) => {
    const side = g.lt(g.abs(g.nz), 0.75);
    return { tone: 0, gloss: 0.55, seam: g.mul(side, g.near(g.z, BASE_SEAM_Z, SEAM)) };
  },
  shell: () => ({ tone: 0, gloss: 0.55, seam: 0 }),
  trim: () => ({ tone: 0, gloss: 0.25, seam: 0 }),
  button: () => ({ tone: 0, gloss: 0.35, seam: 0 }),
  dark: () => ({ tone: 0, gloss: 0.85, seam: 0 }),
};
const zoneByName = { Base: "baseShell" };
const zoneByMaterial = { Body: "shell", Trim: "trim", Button: "button", Led: "button", Bezel: "dark", Screen: "dark" };
const detail = await bakeDetail({
  D,
  C,
  bpy,
  objects: baked,
  zones,
  zoneOf: (ob) => zoneByName[ob.name] ?? zoneByMaterial[ob.data.materials[0].name],
  size: params.detailSize ?? 1024,
  aoDistance: mm(6),
});
const shaded = ["Body", "Trim", "Button", "Led", "Bezel"].map((name) => materials[name]);
attachDetail(shaded, detail);

const glb = params.out ? await ba.export.glb({ path: params.out, objects: Array.from(D.objects).map((o) => o.name) }) : null;

let preview = null;
if (params.preview) {
  // open as it rests, about 155 degrees from shut
  lid.rotation_euler = [(25 * Math.PI) / 180, 0, 0];
  C.view_layer.update();
  const target = [0, 0, mm(20)];
  const views = [
    ["three-quarter", [0.75, -1.25, 0.95]],
    ["player", [0, -0.75, 1.55]],
    ["front", [0, -1.7, 0.35]],
    ["left side", [-1.7, -0.1, 0.25]],
    ["back", [0.45, 1.5, 0.5]],
    ["right three-quarter", [-0.9, -1.2, 0.6]],
  ];
  preview = await ba.render.contact_sheet({
    path: params.preview,
    preset: "workbench",
    tile_width: 640,
    tile_height: 480,
    views: views.map(([label, location]) => ({ label, location, target, lens: 50 })),
  });
}

// a lit look at the finish, to set beside photos of the real thing: satin metallic
// silver, flat grey rubber and plastics, black glass. only for the check, after export.
let look = null;
if (params.look) {
  const finish = {
    Body: { color: [0.63, 0.65, 0.68], metallic: 0.75, roughness: 0.32 },
    Trim: { color: [0.36, 0.36, 0.35], metallic: 0, roughness: 0.65 },
    Button: { color: [0.3, 0.31, 0.33], metallic: 0.15, roughness: 0.5 },
    Bezel: { color: [0.01, 0.01, 0.012], metallic: 0, roughness: 0.12 },
    Screen: { color: [0.11, 0.12, 0.11], metallic: 0, roughness: 0.25 },
    Led: { color: [0.9, 0.12, 0.08], metallic: 0, roughness: 0.3 },
  };
  for (const [name, f] of Object.entries(finish)) {
    const bsdf = materials[name].node_tree?.nodes.get("Principled BSDF");
    if (!bsdf) continue;
    for (const link of Array.from(materials[name].node_tree.links)) {
      if (link.to_node.name === bsdf.name && link.to_socket.name === "Base Color") materials[name].node_tree.links.remove(link);
    }
    bsdf.inputs.get("Base Color").default_value = [...f.color, 1];
    bsdf.inputs.get("Metallic").default_value = f.metallic;
    bsdf.inputs.get("Roughness").default_value = f.roughness;
  }
  const scene = C.scene;
  scene.render.engine = "CYCLES";
  scene.cycles.samples = 64;
  scene.render.resolution_x = 900;
  scene.render.resolution_y = 700;
  const world = D.worlds.new("Studio");
  world.use_nodes = true;
  world.node_tree.nodes.get("Background").inputs.get("Color").default_value = [0.8, 0.81, 0.83, 1];
  world.node_tree.nodes.get("Background").inputs.get("Strength").default_value = 0.35;
  scene.world = world;
  for (const [name, location, power] of [["Key", [0.6, -0.8, 1.4], 60], ["Fill", [-1.2, -0.4, 0.6], 25], ["Rim", [0.2, 1.2, 0.9], 30]]) {
    const light = D.lights.new(name, "AREA");
    light.energy = power;
    light.size = 0.8;
    const ob = link(D.objects.new(name, light), null, location);
    ob.rotation_euler = Vector([0, 0, mm(20)]).sub(Vector(location)).to_track_quat("-Z", "Y").to_euler();
  }
  lid.rotation_euler = [(48 * Math.PI) / 180, 0, 0];
  C.view_layer.update();
  const shots = [];
  for (const [label, location, target, up] of [
    ["three-quarter", [1.05, -1.6, 1.25], [0, -mm(5), mm(30)], [0, 0, 1]],
    ["closed top", [0, -mm(40), 1.7], [0, -mm(40), 0], [0, 1, 0]],
    ["closed left side", [-1.7, -mm(40), mm(12)], [0, -mm(40), mm(12)], [0, 0, 1]],
    ["closed back", [0.5, 1.6, 0.35], [0, -mm(40), mm(12)], [0, 0, 1]],
  ]) {
    if (label.startsWith("closed")) {
      lid.rotation_euler = [Math.PI, 0, 0];
      C.view_layer.update();
    }
    const path = params.look.replace(".png", `-${label.replaceAll(" ", "-")}.png`);
    await ba.render.frame({ path, view: { location, target, up, lens: 50 } });
    shots.push(path);
  }
  look = shots;
}

return {
  look,
  glb: glb ? { bytes: glb.bytes, triangles: glb.triangles, bounds: glb.bounds_yup } : null,
  preview: preview?.path,
};
