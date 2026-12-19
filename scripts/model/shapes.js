// shape helpers shared by the model scripts (ds.js, cart.js).
// outlines are lists of [x, y] points, counter-clockwise.

/**
 * `r` is one radius for every corner, or [top right, top left, bottom left,
 * bottom right]. every corner gets the same number of points either way.
 */
export function roundedRect(w, h, r, segments = 8) {
  const [tr, tl, bl, br] = Array.isArray(r) ? r : [r, r, r, r];
  const points = [];
  const corners = [
    [w / 2 - tr, h / 2 - tr, 0, tr],
    [-w / 2 + tl, h / 2 - tl, Math.PI / 2, tl],
    [-w / 2 + bl, -h / 2 + bl, Math.PI, bl],
    [w / 2 - br, -h / 2 + br, (3 * Math.PI) / 2, br],
  ];
  for (const [cx, cy, start, r] of corners) {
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
    if (bevel > 0) addBevel(ob, bevel);
    return ob;
  }

  function addBevel(ob, width) {
    const mod = ob.modifiers.new("Bevel", "BEVEL");
    mod.width = width;
    mod.segments = 3;
    mod.limit_method = "ANGLE";
    mod.angle_limit = (40 * Math.PI) / 180;
  }

  /**
   * a flat frame between two outlines with the same number of points (the
   * inner one inside the outer), extruded between z0 and z1
   */
  async function frame(name, outer, inner, z0, z1, mat, { parent = null, at = [0, 0, 0], bevel = 0 } = {}) {
    const n = outer.length;
    if (inner.length !== n) throw new Error(`${name}: outlines differ in length`);
    const positions = [];
    // rings: outer bottom, outer top, inner bottom, inner top
    for (const [outline, z] of [[outer, z0], [outer, z1], [inner, z0], [inner, z1]]) {
      for (const [x, y] of outline) positions.push(x, y, z);
    }
    const ob = 0, ot = n, ib = 2 * n, it = 3 * n;
    const faces = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      faces.push([ot + i, ot + j, it + j, it + i]);
      faces.push([ob + i, ib + i, ib + j, ob + j]);
      faces.push([ob + i, ob + j, ot + j, ot + i]);
      faces.push([ib + i, it + i, it + j, ib + j]);
    }
    const mesh = await meshFrom(name, positions, faces, mat, { parent, at });
    if (bevel > 0) addBevel(mesh, bevel);
    return mesh;
  }

  /**
   * a solid of revolution about z: `profile` is [[radius, z], ...] from the
   * rim of the base up and in to the axis (the last point at radius 0)
   */
  async function lathe(name, profile, mat, { parent = null, at = [0, 0, 0], segments = 32 } = {}) {
    const rings = profile.slice(0, -1);
    const positions = [];
    for (const [r, z] of rings) {
      for (let s = 0; s < segments; s++) {
        const a = (s / segments) * Math.PI * 2;
        positions.push(Math.cos(a) * r, Math.sin(a) * r, z);
      }
    }
    const top = positions.length / 3;
    positions.push(0, 0, profile[profile.length - 1][1]);
    const faces = [Array.from({ length: segments }, (_, s) => segments - 1 - s)];
    for (let k = 0; k < rings.length - 1; k++) {
      for (let s = 0; s < segments; s++) {
        const t = (s + 1) % segments;
        faces.push([k * segments + s, k * segments + t, (k + 1) * segments + t, (k + 1) * segments + s]);
      }
    }
    const last = (rings.length - 1) * segments;
    for (let s = 0; s < segments; s++) faces.push([last + s, last + ((s + 1) % segments), top]);
    return meshFrom(name, positions, faces, mat, { parent, at });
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
  async function meshFrom(name, positions, faces, mat, { parent = null, at = [0, 0, 0] } = {}) {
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

  return { link, prism, frame, lathe, quad, mesh: meshFrom };
}
