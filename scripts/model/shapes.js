// shape helpers shared by the model scripts (ds.js, cart.js).
// outlines are lists of [x, y] points, counter-clockwise.

export function roundedRect(w, h, r, segments = 8) {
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

export function circle(r, segments = 24) {
  return Array.from({ length: segments }, (_, i) => {
    const a = (i / segments) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
}

/**
 * mesh builders bound to a scene. `materials` maps names to blender materials;
 * the site styles parts by material name.
 */
export function createBuilder({ D, C, bulk, materials }) {
  function link(ob, parent, location) {
    C.scene.collection.objects.link(ob);
    if (parent) ob.parent = parent;
    ob.location = location;
    return ob;
  }

  // extrudes an outline between z0 and z1, with optionally rounded top and bottom edges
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

  /** a flat w x h quad facing +z, with 0..1 uvs and v up */
  async function quad(name, w, h, mat, { parent = null, at = [0, 0, 0] } = {}) {
    const ob = link(D.objects.new(name, D.meshes.new(name)), parent, at);
    const x = w / 2;
    const y = h / 2;
    await bulk.mesh_upload({
      object: ob.name,
      positions: new Float32Array([-x, -y, 0, x, -y, 0, x, y, 0, -x, y, 0]),
      face_vertices: new Int32Array([0, 1, 2, 3]),
      face_sizes: new Int32Array([4]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    });
    ob.data.materials.append(materials[mat]);
    return ob;
  }

  /**
   * any mesh from raw data: `positions` as flat xyz, `faces` as lists of
   * vertex indices (counter-clockwise from outside)
   */
  async function mesh(name, positions, faces, mat, { parent = null, at = [0, 0, 0] } = {}) {
    const ob = link(D.objects.new(name, D.meshes.new(name)), parent, at);
    await bulk.mesh_upload({
      object: ob.name,
      positions: new Float32Array(positions),
      face_vertices: new Int32Array(faces.flat()),
      face_sizes: new Int32Array(faces.map((f) => f.length)),
    });
    ob.data.materials.append(materials[mat]);
    return ob;
  }

  return { link, prism, quad, mesh };
}
