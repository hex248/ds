// bakes a detail atlas for a set of meshes (baku psychoscript, cycles).
//
// every mesh gets one shared "Atlas" uv layer, and the atlas holds, linear:
//   r: ambient occlusion, darkened along seams
//   g: gloss, 0 matte to 1 glossy
//   b: tone, 0 for the part's own colour, 1 for the second (trim) colour
// the site's surface shader reads it (src/scene/materials.ts).
//
// each mesh is baked with its zone's rules: a function from a small node graph
// helper (world position, normal and math) to { gloss, tone, seam }, each a
// number or a node socket.

export const ATLAS_LAYER = "Atlas";

/** math over shader node sockets and plain numbers */
function graph(tree) {
  const nodes = tree.nodes;
  const plug = (input, v) => {
    if (typeof v === "number") input.default_value = v;
    else tree.links.new(v, input);
  };
  const op = (operation, a, b) => {
    if (typeof a === "number" && (b === undefined || typeof b === "number")) {
      const f = {
        ADD: (p, q) => p + q,
        SUBTRACT: (p, q) => p - q,
        MULTIPLY: (p, q) => p * q,
        GREATER_THAN: (p, q) => (p > q ? 1 : 0),
        LESS_THAN: (p, q) => (p < q ? 1 : 0),
        ABSOLUTE: (p) => Math.abs(p),
      }[operation];
      return f(a, b);
    }
    const n = nodes.new("ShaderNodeMath");
    n.operation = operation;
    plug(n.inputs[0], a);
    if (b !== undefined) plug(n.inputs[1], b);
    return n.outputs[0];
  };
  const geometry = nodes.new("ShaderNodeNewGeometry");
  const split = (socket) => {
    const s = nodes.new("ShaderNodeSeparateXYZ");
    tree.links.new(socket, s.inputs[0]);
    return s.outputs;
  };
  const p = split(geometry.outputs.get("Position"));
  const n = split(geometry.outputs.get("Normal"));
  const add = (a, b) => op("ADD", a, b);
  const sub = (a, b) => op("SUBTRACT", a, b);
  const mul = (a, b) => op("MULTIPLY", a, b);
  const gt = (a, b) => op("GREATER_THAN", a, b);
  const lt = (a, b) => op("LESS_THAN", a, b);
  const abs = (a) => op("ABSOLUTE", a);
  return {
    nodes,
    plug,
    x: p[0],
    y: p[1],
    z: p[2],
    nx: n[0],
    ny: n[1],
    nz: n[2],
    add,
    sub,
    mul,
    gt,
    lt,
    abs,
    /** 1 within `width` / 2 of `centre`, else 0 */
    near: (v, centre, width) => lt(abs(sub(v, centre)), width / 2),
    not: (a) => sub(1, a),
  };
}

function bakeMaterial(D, name, rule, image, aoDistance) {
  const m = D.materials.new(name);
  m.use_nodes = true;
  const tree = m.node_tree;
  for (const node of Array.from(tree.nodes)) tree.nodes.remove(node);
  const g = graph(tree);
  const { gloss, tone, seam } = rule(g);
  const ao = g.nodes.new("ShaderNodeAmbientOcclusion");
  ao.samples = 32;
  ao.inputs.get("Distance").default_value = aoDistance;
  const occlusion = g.mul(ao.outputs.get("AO"), g.sub(1, g.mul(seam, 0.7)));
  const rgb = g.nodes.new("ShaderNodeCombineColor");
  g.plug(rgb.inputs[0], occlusion);
  g.plug(rgb.inputs[1], gloss);
  g.plug(rgb.inputs[2], tone);
  const emission = g.nodes.new("ShaderNodeEmission");
  tree.links.new(rgb.outputs[0], emission.inputs.get("Color"));
  const out = g.nodes.new("ShaderNodeOutputMaterial");
  tree.links.new(emission.outputs[0], out.inputs.get("Surface"));
  const target = g.nodes.new("ShaderNodeTexImage");
  target.image = image;
  tree.nodes.active = target;
  return m;
}

/**
 * unwraps `objects` (meshes with their modifiers applied) into one atlas and
 * bakes it. `zoneOf(ob)` names each object's entry in `zones`. returns the image,
 * packed into the .blend so the exporter embeds it.
 */
export async function bakeDetail({ D, C, bpy, objects, zones, zoneOf, size = 1024, aoDistance = 0.09, samples = 16 }) {
  for (const ob of objects) {
    const layer = ob.data.uv_layers.new({ name: ATLAS_LAYER });
    ob.data.uv_layers.active = layer;
  }

  for (const ob of Array.from(D.objects)) ob.select_set(false);
  for (const ob of objects) ob.select_set(true);
  C.view_layer.objects.active = objects[0];
  bpy.ops.object.mode_set({ mode: "EDIT" }, { selected_objects: objects, active_object: objects[0], object: objects[0] });
  bpy.ops.mesh.select_all({ action: "SELECT" });
  bpy.ops.uv.smart_project({ angle_limit: (50 * Math.PI) / 180, island_margin: 0.006, area_weight: 0 });
  bpy.ops.object.mode_set({ mode: "OBJECT" });

  const image = D.images.new("Detail", size, size, { alpha: false });
  image.colorspace_settings.name = "Non-Color";

  const bakeMaterials = {};
  for (const [name, rule] of Object.entries(zones)) {
    bakeMaterials[name] = bakeMaterial(D, `Bake_${name}`, rule, image, aoDistance);
  }
  const originals = new Map();
  for (const ob of objects) {
    const zone = zoneOf(ob);
    if (!bakeMaterials[zone]) throw new Error(`${ob.name}: no detail zone "${zone}"`);
    const slots = ob.data.materials;
    originals.set(ob.name, Array.from(slots));
    for (let i = 0; i < slots.length; i++) slots[i] = bakeMaterials[zone];
  }

  const scene = C.scene;
  const engine = scene.render.engine;
  scene.render.engine = "CYCLES";
  scene.cycles.samples = samples;
  scene.render.bake.margin = 6;
  bpy.ops.object.bake({ type: "EMIT", margin: 6 }, { selected_objects: objects, active_object: objects[0], object: objects[0] });
  scene.render.engine = engine;

  for (const ob of objects) {
    const slots = ob.data.materials;
    originals.get(ob.name).forEach((m, i) => {
      slots[i] = m;
    });
  }
  for (const m of Object.values(bakeMaterials)) D.materials.remove(m);
  image.pack();
  return image;
}

/** shows `image` in each material, so the gltf exporter writes it as their base colour texture */
export function attachDetail(materials, image) {
  for (const m of materials) {
    m.use_nodes = true;
    const tree = m.node_tree;
    const texture = tree.nodes.new("ShaderNodeTexImage");
    texture.image = image;
    tree.links.new(texture.outputs.get("Color"), tree.nodes.get("Principled BSDF").inputs.get("Base Color"));
  }
}

/** takes the detail texture back off the materials (the pieces reuse the device's copy) */
export function detachDetail(materials) {
  for (const m of materials) {
    const tree = m.node_tree;
    for (const node of Array.from(tree.nodes)) if (node.bl_idname === "ShaderNodeTexImage") tree.nodes.remove(node);
  }
}
