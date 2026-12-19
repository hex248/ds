// builds the thing behind the handheld and exports public/models/wraith.glb.
// run with scripts/model/build.sh (baku psychoscript, blender z-up, metres).
//
// a skeleton in a heavy hooded cloak, at human scale: the anatomy comes from
// blender's cc0 human base meshes (params.bundle, fetched by fetch-assets.sh),
// with the scanned skull, eyeballs staring from its orbits, and every bone of
// both hands. the cloak, hood and sleeves are draped by cloth simulation.
//
// it's rigged so the site can pose it: an armature on the skeleton's joints
// (Spine, Neck, Head, UpperArm_s, Forearm_s, Hand_s and three or four bones a
// finger), each bone mesh riding its bone, the sleeves skinned. a finger bone's
// x axis is its knuckle's hinge: turning it negative about x curls it to the palm.
// it faces -y, its origin on the ground between its feet. ambient occlusion is
// baked into the vertex colours: red for a surface's outside, green its inside.
// the site styles parts by material name.

await ba.session.reset({});

const FINGERS = ["thumb", "index", "middle", "ring", "little"];
const SIDES = ["L", "R"];

const apply = (ob, mod) => bpy.ops.object.modifier_apply({ modifier: mod.name }, { active_object: ob, object: ob, selected_objects: [ob] });
const at = (ob) => {
  const t = ob.matrix_world.translation;
  return Vector([t.x, t.y, t.z]);
};
const bounds = (ob) => {
  const p = Array.from(ob.bound_box).map((c) => ob.matrix_world.matmul(Vector(Array.from(c))));
  return [0, 1, 2].map((a) => [Math.min(...p.map((v) => v[a])), Math.max(...p.map((v) => v[a]))]);
};
const centre = (ob) => Vector(bounds(ob).map(([lo, hi]) => (lo + hi) / 2));
/** a skeleton part by its name in the bundle */
const G = (name) => D.objects[`GEO-skeletion.${name}`];

// --- the anatomy ------------------------------------------------------------------

await ba.asset.load({
  path: params.bundle,
  datablocks: { objects: ["Skull - Realistic", "Eye - Realistic"], collections: ["Skeleton - Realistic"] },
});
for (const coll of Array.from(D.collections)) {
  if (!Array.from(C.scene.collection.children).includes(coll)) C.scene.collection.children.link(coll);
}
for (const ob of Array.from(D.objects)) if (!ob.users_collection.length) C.scene.collection.objects.link(ob);
C.view_layer.update();

// stand it at the origin
const skeleton = Array.from(D.objects).filter((o) => o.name.startsWith("GEO-skeletion") && o.type === "MESH");
const lo = [0, 1, 2].map((a) => Math.min(...skeleton.map((o) => bounds(o)[a][0])));
const hi = [0, 1, 2].map((a) => Math.max(...skeleton.map((o) => bounds(o)[a][1])));
const hip = G("hip");
hip.location = [hip.location[0] - (lo[0] + hi[0]) / 2, hip.location[1] - (lo[1] + hi[1]) / 2, hip.location[2] - lo[2]];
C.view_layer.update();

// the scanned skull, its detail kept, in place of the skeleton's plain one
const scan = D.objects["Skull - Realistic"];
{
  const plain = G("skull");
  const offset = centre(plain).sub(centre(scan));
  scan.location = Vector(Array.from(scan.location)).add(offset);
  scan.name = "Skull";
  D.objects.remove(plain);
  const multires = scan.modifiers[0];
  multires.levels = 2;
  apply(scan, multires);
}

for (const ob of Array.from(D.objects)) {
  if (!ob.name.startsWith("GEO-skeletion") || ob.type !== "MESH") continue;
  // mirrored halves share their meshes
  if (ob.data.users > 1) ob.data = ob.data.copy();
  for (const mod of Array.from(ob.modifiers)) {
    if (mod.type === "SUBSURF") mod.levels = 1;
    apply(ob, mod);
  }
}

// eyeballs, real size, set in the orbits, with small pupils staring straight out
const eyeSource = D.objects["Eye - Realistic"];
for (const s of SIDES) {
  const eye = eyeSource.copy();
  eye.data = eyeSource.data.copy();
  eye.name = `Eye_${s}`;
  C.scene.collection.objects.link(eye);
  const size = 0.025 / eyeSource.dimensions[0];
  eye.scale = [size, size, size];
  eye.location = [(s === "L" ? 1 : -1) * 0.036, -0.078, 1.652];
  bpy.ops.mesh.primitive_uv_sphere_add({ radius: 1, segments: 16, ring_count: 8, location: [eye.location[0], -0.0898, 1.652] });
  const pupil = C.active_object;
  pupil.name = `Pupil_${s}`;
  pupil.scale = [0.0048, 0.0019, 0.0048];
}
D.objects.remove(eyeSource);
C.view_layer.update();

// --- the rig ------------------------------------------------------------------------

const rig = D.objects.new("Wraith", D.armatures.new("Wraith"));
C.scene.collection.objects.link(rig);
const bone = (name) => name.replace(/\./g, "_");
const segmentBone = (seg, finger, s) => `${seg[0].toUpperCase()}${seg.slice(1)}_${finger}_${s}`;
{
  bpy.ops.object.mode_set({ mode: "EDIT" }, { active_object: rig, object: rig, selected_objects: [rig] });
  const eb = rig.data.edit_bones;
  const add = (name, head, tail, parent, back) => {
    const b = eb.new(name);
    b.head = head;
    b.tail = tail;
    if (parent) b.parent = eb[parent];
    // z on the back of the hand (or behind the body), so x is the hinge
    b.align_roll(back);
  };
  const c1 = at(G("spine_cervical_c1"));
  add("Spine", at(G("ripcage")), at(G("spine_thoracic_t1")), null, Vector([0, 1, 0]));
  add("Neck", at(G("spine_cervical_c7")), c1, "Spine", Vector([0, 1, 0]));
  add("Head", c1, c1.add(Vector([0, 0, 0.2])), "Neck", Vector([0, 1, 0]));
  for (const s of SIDES) {
    const wrist = at(G(`hand_center.${s}`));
    const knuckle = (f) => at(G(`proximal.${f}.${s}`));
    // the back of the hand: across the knuckles crossed with the way the hand points,
    // turned away from the way the fingers already curl
    const along = knuckle("middle").sub(wrist);
    let back = knuckle("index").sub(knuckle("little")).cross(along).normalized();
    const straight = knuckle("middle").add(along.normalized().mul(0.08));
    if (centre(G(`distal.middle.${s}`)).sub(straight).dot(back) > 0) back = back.mul(-1);
    add(`UpperArm_${s}`, at(G(`arm_humerus.${s}`)), at(G(`arm_radius.${s}`)), "Spine", back);
    add(`Forearm_${s}`, at(G(`arm_radius.${s}`)), wrist, `UpperArm_${s}`, back);
    add(`Hand_${s}`, wrist, knuckle("middle"), `Forearm_${s}`, back);
    for (const f of FINGERS) {
      const chain = f === "thumb" ? ["metacarpal", "proximal", "distal"] : ["metacarpal", "proximal", "middle", "distal"];
      let parent = `Hand_${s}`;
      chain.forEach((seg, i) => {
        const head = at(G(`${seg}.${f}.${s}`));
        // the last bone ends at its mesh's far end
        const tail = i + 1 < chain.length ? at(G(`${chain[i + 1]}.${f}.${s}`)) : head.add(centre(G(`${seg}.${f}.${s}`)).sub(head).mul(2));
        add(segmentBone(seg, f, s), head, tail, parent, back);
        parent = segmentBone(seg, f, s);
      });
    }
  }
  bpy.ops.object.mode_set({ mode: "OBJECT" }, { active_object: rig, object: rig, selected_objects: [rig] });
}

/** parents an object to a bone without moving it (blender parents to a bone's tail) */
function ride(ob, boneName) {
  const world = Matrix(ob.matrix_world);
  const b = rig.data.bones[boneName];
  const parent = rig.matrix_world.matmul(b.matrix_local).matmul(Matrix.Translation(Vector([0, b.length, 0])));
  ob.parent = rig;
  ob.parent_type = "BONE";
  ob.parent_bone = boneName;
  ob.matrix_parent_inverse = parent.inverted();
  ob.matrix_basis = world;
}

{
  const riders = new Map();
  for (const ob of Array.from(D.objects)) {
    if (ob.type !== "MESH") continue;
    const name = ob.name.replace("GEO-skeletion.", "");
    if (name === "hip" || name.startsWith("Pupil_")) continue;
    const [part, finger, side] = name.split(".");
    let target = "Spine";
    if (/^spine_cervical/.test(name)) target = "Neck";
    else if (/^(Skull|Eye_)/.test(name)) target = "Head";
    else if (part === "arm_humerus") target = `UpperArm_${finger}`;
    else if (part === "arm_radius" || part === "arm_ulna") target = `Forearm_${finger}`;
    else if (part === "hand_center") target = `Hand_${finger}`;
    else if (side && rig.data.bones.get(segmentBone(part, finger, side))) target = segmentBone(part, finger, side);
    riders.set(ob, target);
  }
  // freed from their old parents first, so each keeps its place
  const worlds = new Map([...riders.keys()].map((ob) => [ob, Matrix(ob.matrix_world)]));
  for (const [ob] of riders) {
    ob.parent = null;
    ob.matrix_world = worlds.get(ob);
  }
  D.objects.remove(hip);
  C.view_layer.update();
  for (const [ob, target] of riders) {
    ride(ob, target);
    if (ob.name.startsWith("GEO-skeletion.")) ob.name = `Bone_${bone(ob.name.replace("GEO-skeletion.", ""))}`;
  }
  // each pupil turns with its eye
  for (const s of SIDES) {
    const eye = D.objects[`Eye_${s}`];
    const pupil = D.objects[`Pupil_${s}`];
    const world = Matrix(pupil.matrix_world);
    pupil.parent = eye;
    pupil.matrix_parent_inverse = eye.matrix_world.inverted();
    pupil.matrix_basis = world;
  }
}

// --- the cloth ----------------------------------------------------------------------

/** a mesh from flat positions and quads (or a mix, with sizes) */
async function sheet(name, positions, faces, sizes) {
  const ob = D.objects.new(name, D.meshes.new(name));
  C.scene.collection.objects.link(ob);
  await bulk.mesh_upload({ object: name, positions: new Float32Array(positions), face_vertices: new Int32Array(faces), face_sizes: new Int32Array(sizes) });
  return ob;
}

/** cloth on a mesh, pinned by its "Pin" group, baked and frozen at the last frame */
async function drape(obs, { frames, quality = 6, mass, bend, pinStiffness = 1, self = true, distance = 0.005 }) {
  for (const ob of obs) {
    const cloth = ob.modifiers.new("Cloth", "CLOTH");
    const s = cloth.settings;
    s.quality = quality;
    s.mass = mass;
    s.air_damping = 2;
    s.tension_stiffness = 30;
    s.compression_stiffness = 30;
    s.shear_stiffness = 20;
    s.bending_stiffness = bend;
    s.vertex_group_mass = "Pin";
    s.pin_stiffness = pinStiffness;
    const cs = cloth.collision_settings;
    cs.distance_min = distance;
    cs.use_self_collision = self;
    cs.self_distance_min = distance * 0.7;
    cs.collision_quality = 3;
    cloth.point_cache.frame_start = 1;
    cloth.point_cache.frame_end = frames;
  }
  C.scene.frame_start = 1;
  C.scene.frame_end = frames;
  await ba.bake.physics({ kind: "CLOTH", objects: obs.map((o) => o.name), frame_start: 1, frame_end: frames });
  C.scene.frame_set(frames);
  for (const ob of obs) {
    apply(ob, ob.modifiers.get("Cloth"));
    ob.data.shade_smooth();
    ob.vertex_groups.remove(ob.vertex_groups.get("Pin"));
  }
}

// a body for the cloth to hang on: the skeleton fused into one gaunt solid
const body = (() => {
  const copies = Array.from(D.objects)
    .filter((o) => o.type === "MESH")
    .map((o) => {
      const copy = o.copy();
      copy.data = o.data.copy();
      copy.parent = null;
      copy.matrix_world = Matrix(o.matrix_world);
      C.scene.collection.objects.link(copy);
      return copy;
    });
  C.view_layer.update();
  bpy.ops.object.join({}, { active_object: copies[0], selected_objects: copies });
  const ob = copies[0];
  ob.name = "Body";
  const remesh = ob.modifiers.new("Remesh", "REMESH");
  remesh.mode = "VOXEL";
  remesh.voxel_size = 0.02;
  apply(ob, remesh);
  // fleshed out a little, so the cloth doesn't catch on every rib
  const inflate = ob.modifiers.new("Inflate", "DISPLACE");
  inflate.strength = 0.012;
  inflate.mid_level = 0;
  apply(ob, inflate);
  ob.modifiers.new("Collision", "COLLISION");
  ob.collision.thickness_outer = 0.008;
  ob.collision.cloth_friction = 8;
  return ob;
})();
bpy.ops.mesh.primitive_plane_add({ size: 6, location: [0, 0, 0] });
const floor = C.active_object;
floor.modifiers.new("Collision", "COLLISION");

// bell sleeves from the shoulder to just short of the wrist, with torn hems.
// each vertex's distance down the arm is kept, to skin it by
const sleeveAlong = {};
{
  const sleeves = [];
  for (const s of SIDES) {
    const shoulder = at(D.objects[`Bone_arm_humerus_${s}`]).add(Vector([0, 0, -0.04]));
    const elbow = at(D.objects[`Bone_arm_radius_${s}`]);
    const end = elbow.add(at(D.objects[`Bone_hand_center_${s}`]).sub(elbow).mul(0.82));
    const upper = elbow.sub(shoulder).length;
    const total = upper + end.sub(elbow).length;
    const rings = 40;
    const segs = 40;
    const positions = [];
    const along = [];
    for (let r = 0; r <= rings; r++) {
      const d = (r / rings) * total;
      const [from, to, t] = d < upper ? [shoulder, elbow, d / upper] : [elbow, end, (d - upper) / (total - upper)];
      const p = from.add(to.sub(from).mul(t));
      const dir = to.sub(from).normalized();
      const side = dir.cross(Vector([0, 1, 0])).normalized();
      const front = side.cross(dir).normalized();
      const radius = 0.065 + (0.105 - 0.065) * (d / total) ** 2.2;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const v = p.add(side.mul(Math.cos(a) * radius)).add(front.mul(Math.sin(a) * radius));
        positions.push(v.x, v.y, v.z);
        along.push(d);
      }
    }
    const faces = [];
    for (let r = 0; r < rings; r++)
      for (let i = 0; i < segs; i++) {
        // the last rows torn away here and there
        if (r >= rings - 2) {
          const h = Math.imul((i + (s === "L" ? 7 : 0)) * 2654435761, r + 1) >>> 0;
          if (h % 7 === 0 || (r === rings - 1 && h % 3 === 0)) continue;
        }
        const a = r * segs + i;
        const b = r * segs + ((i + 1) % segs);
        faces.push(a, b, b + segs, a + segs);
      }
    const sleeve = await sheet(`Sleeve_${s}`, positions, faces, Array(faces.length / 4).fill(4));
    sleeve.vertex_groups.new({ name: "Pin" }).add([...Array(segs * 2).keys()], 1, "REPLACE");
    sleeves.push(sleeve);
    sleeveAlong[s] = { along, upper };
  }
  await drape(sleeves, { frames: 50, mass: 0.4, bend: 3, distance: 0.004 });
  // the cloak hangs over them
  for (const sleeve of sleeves) {
    sleeve.modifiers.new("Collision", "COLLISION");
    sleeve.collision.thickness_outer = 0.006;
  }
}


// the cloak: a cone cut from the neck, over the shoulders to the floor, slit up the front.
// its profile is [radius, height] from the neck down
{
  const profile = [
    [0.075, 1.505],
    [0.2, 1.49],
    [0.34, 1.45],
    [0.42, 1.3],
    [0.46, 0.6],
    [0.52, 0.02],
  ];
  const rings = 90;
  const segs = 180;
  const lengths = [0];
  for (let i = 1; i < profile.length; i++) lengths.push(lengths[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const along = (d) => {
    let i = 1;
    while (i < profile.length - 1 && lengths[i] < d) i++;
    const t = (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    return [0, 1].map((k) => profile[i - 1][k] + (profile[i][k] - profile[i - 1][k]) * t);
  };
  const positions = [];
  // the slit splits the circle at the front, so each ring has a column either side of it
  const cols = segs + 1;
  for (let r = 0; r <= rings; r++) {
    const [radius, z] = along((r / rings) * lengths[lengths.length - 1]);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs + 0.75) * Math.PI * 2;
      // a little deeper than wide, as a body is
      positions.push(Math.cos(a) * radius, Math.sin(a) * radius * 0.8 + 0.03, z);
    }
  }
  const faces = [];
  for (let r = 0; r < rings; r++)
    for (let i = 0; i < segs; i++) {
      const a = r * cols + i;
      const b = (r + 1) * cols + i;
      faces.push(a, a + 1, b + 1, b);
    }
  const cloak = await sheet("Cloak", positions, faces, Array(faces.length / 4).fill(4));
  cloak.vertex_groups.new({ name: "Pin" }).add([...Array(cols * 2).keys()], 1, "REPLACE");
  await drape([cloak], { frames: 120, mass: 0.6, bend: 4 });
  cloak.modifiers.new("Collision", "COLLISION");
  cloak.collision.thickness_outer = 0.006;
}

// the hood: a loose shell over the skull, gathered round the neck, with a deep cowl
// whose hemmed rim holds its shape round the face
{
  const [hx, hy, hz] = [0, 0, 1.67];
  const [a, b, c] = [0.15, 0.18, 0.18];
  const segs = 96;
  const rings = 44;
  const skirt = 8;
  const phi0 = 0.95;
  const brow = 0.07;
  const [nr, nz] = [0.1, 1.5];
  const [ow, oh, oz] = [0.105, 0.13, 1.66];
  const positions = [];
  const start = [a * Math.sin(phi0), b * Math.sin(phi0), hz - c * Math.cos(phi0)];
  // from the neckline up to where the shell starts
  for (let r = 0; r < skirt; r++) {
    const t = r / skirt;
    for (let i = 0; i < segs; i++) {
      const u = (i / segs) * Math.PI * 2;
      positions.push(hx + Math.cos(u) * (nr + (start[0] - nr) * t), hy + Math.sin(u) * (nr * 0.9 + (start[1] - nr * 0.9) * t), nz + (start[2] - nz) * t);
    }
  }
  for (let r = 0; r <= rings; r++) {
    const phi = phi0 + (Math.PI - phi0) * (r / rings) * 0.999;
    for (let i = 0; i < segs; i++) {
      const u = (i / segs) * Math.PI * 2;
      const x = a * Math.sin(phi) * Math.cos(u);
      let y = b * Math.sin(phi) * Math.sin(u);
      let z = -c * Math.cos(phi);
      // a peak drooping off the back of the crown
      const back = Math.max(0, Math.sin(u)) ** 2 * Math.max(0, -Math.cos(phi) - 0.2) ** 2;
      y += back * 0.14;
      z -= back * 0.042;
      // the brow juts out over the face
      y -= Math.max(0, -Math.sin(u)) ** 3 * brow * Math.sin(phi);
      positions.push(hx + x, hy + y, hz + z);
    }
  }
  const total = skirt + rings + 1;
  const faces = [];
  const sizes = [];
  for (let r = 0; r < total - 1; r++)
    for (let i = 0; i < segs; i++) {
      const q = [r * segs + i, r * segs + ((i + 1) % segs), (r + 1) * segs + ((i + 1) % segs), (r + 1) * segs + i];
      const [x, y, z] = [0, 1, 2].map((k) => q.reduce((sum, v) => sum + positions[v * 3 + k], 0) / 4);
      // the opening for the face
      if (y < hy - 0.02 && ((x - hx) / ow) ** 2 + ((z - oz) / oh) ** 2 < 1) continue;
      faces.push(...q);
      sizes.push(4);
    }
  // the crown, closed with a fan
  const last = (total - 1) * segs;
  const pole = positions.length / 3;
  positions.push(hx, positions[(last + segs / 4) * 3 + 1], positions[last * 3 + 2] + 0.003);
  for (let i = 0; i < segs; i++) {
    faces.push(last + i, last + ((i + 1) % segs), pole);
    sizes.push(3);
  }
  // the cut's stepped edge pulled onto the opening's ellipse, and onto the shell's front
  const edges = new Map();
  let k = 0;
  for (const n of sizes) {
    for (let j = 0; j < n; j++) {
      const v0 = faces[k + j];
      const v1 = faces[k + ((j + 1) % n)];
      const key = v0 < v1 ? `${v0},${v1}` : `${v1},${v0}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    k += n;
  }
  const rimEdge = new Set();
  for (const [key, n] of edges) if (n === 1) for (const v of key.split(",")) rimEdge.add(+v);
  for (const v of rimEdge) {
    if (v < segs || positions[v * 3 + 1] > hy) continue;
    const x = positions[v * 3] - hx;
    const z = positions[v * 3 + 2] - oz;
    const d = Math.hypot(x / ow, z / oh);
    const nx = x / d;
    const ny = oz + z / d - hz;
    positions[v * 3] = hx + nx;
    positions[v * 3 + 2] = hz + ny;
    positions[v * 3 + 1] = hy - b * Math.sqrt(Math.max(0, 1 - (nx / a) ** 2 - (ny / c) ** 2)) - brow * Math.sqrt(Math.max(0, 1 - (ny / c) ** 2));
  }
  const hood = await sheet("Hood", positions, faces, sizes);
  const pin = hood.vertex_groups.new({ name: "Pin" });
  pin.add([...Array(segs).keys()], 1, "REPLACE");
  // the hem: a band round the opening, mostly held
  const used = new Set(faces);
  const hem = [];
  for (let v = 0; v < positions.length / 3; v++) {
    const d = ((positions[v * 3] - hx) / ow) ** 2 + ((positions[v * 3 + 2] - oz) / oh) ** 2;
    if (used.has(v) && positions[v * 3 + 1] < hy - 0.02 && d >= 0.99 && d < 1.6) hem.push(v);
  }
  pin.add(hem, 0.85, "REPLACE");
  await drape([hood], { frames: 60, quality: 8, mass: 0.4, bend: 6, pinStiffness: 6, distance: 0.004 });
}

D.objects.remove(body);
D.objects.remove(floor);
for (const ob of Array.from(D.objects)) {
  const collision = ob.modifiers?.get("Collision");
  if (collision) ob.modifiers.remove(collision);
}
// what the cloak hides for good, once it's hung on them
for (const ob of Array.from(D.objects)) {
  if (/^Bone_(leg_|foot_|metatarsal|(proximal|middle|distal)_[1-5]_|sacral|coccygeal|spine_lumbar|spine_thoracic_([4-9]|10|t11|t12)$)/.test(ob.name)) D.objects.remove(ob);
}

// the cloak rides the spine and the hood the head; the sleeves bend with the arm,
// upper arm above the elbow and forearm below, blended across it
ride(D.objects.Cloak, "Spine");
ride(D.objects.Hood, "Head");
for (const s of SIDES) {
  const sleeve = D.objects[`Sleeve_${s}`];
  const { along, upper } = sleeveAlong[s];
  const upperGroup = sleeve.vertex_groups.new({ name: `UpperArm_${s}` });
  const foreGroup = sleeve.vertex_groups.new({ name: `Forearm_${s}` });
  along.forEach((d, v) => {
    const x = Math.min(1, Math.max(0, (d - (upper - 0.05)) / 0.1));
    const w = x * x * (3 - 2 * x);
    if (w < 1) upperGroup.add([v], 1 - w, "REPLACE");
    if (w > 0) foreGroup.add([v], w, "REPLACE");
  });
  const world = Matrix(sleeve.matrix_world);
  sleeve.parent = rig;
  sleeve.matrix_parent_inverse = rig.matrix_world.inverted();
  sleeve.matrix_basis = world;
  sleeve.modifiers.new("Armature", "ARMATURE").object = rig;
}

// --- the budget -------------------------------------------------------------------------

const decimate = (ob, ratio) => {
  const mod = ob.modifiers.new("Decimate", "DECIMATE");
  mod.ratio = ratio;
  apply(ob, mod);
};
decimate(D.objects.Skull, 0.048);
decimate(D.objects.Cloak, 0.5);
for (const ob of Array.from(D.objects)) {
  if (!ob.name.startsWith("Bone_")) continue;
  const name = ob.name.slice(5);
  // the hands are seen up close; the rest is mostly in the cloak
  decimate(ob, /^(metacarpal|proximal|middle|distal|hand_center)/.test(name) ? 0.5 : /^arm_/.test(name) ? 0.35 : 0.2);
}

// --- ambient occlusion ----------------------------------------------------------------

// how much of the open sky each vertex sees within OCCLUSION_RANGE: cloth for both its
// faces (red outside, green inside, as the faces are wound), the rest for its outside
const OCCLUSION_RANGE = 0.25;
const RAYS = 48;
const directions = Array.from({ length: RAYS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / RAYS;
  const r = Math.sqrt(1 - y * y);
  const a = i * Math.PI * (3 - Math.sqrt(5));
  return Vector([Math.cos(a) * r, y, Math.sin(a) * r]);
});
const depsgraph = C.evaluated_depsgraph_get();
function openness(point, normal) {
  let seen = 0;
  let total = 0;
  const origin = point.add(normal.mul(0.0015));
  for (const d of directions) {
    const w = d.dot(normal);
    if (w <= 0) continue;
    total += w;
    const [hit, location] = C.scene.ray_cast(depsgraph, origin, d, { distance: OCCLUSION_RANGE });
    // nearer things shade more
    seen += w * (hit ? location.sub(origin).length / OCCLUSION_RANGE : 1);
  }
  return total ? seen / total : 1;
}
for (const ob of Array.from(D.objects)) {
  if (ob.type !== "MESH") continue;
  const me = ob.data;
  const cloth = /^(Cloak|Hood|Sleeve_)/.test(ob.name);
  const count = me.vertices.length;
  const co = new Float32Array(count * 3);
  const no = new Float32Array(count * 3);
  me.vertices.foreach_get("co", co);
  me.vertices.foreach_get("normal", no);
  const m = ob.matrix_world;
  const rotation = m.to_3x3();
  const colours = new Float32Array(count * 4);
  for (let v = 0; v < count; v++) {
    const p = m.matmul(Vector([co[v * 3], co[v * 3 + 1], co[v * 3 + 2]]));
    const n = rotation.matmul(Vector([no[v * 3], no[v * 3 + 1], no[v * 3 + 2]])).normalized();
    const outside = openness(p, n);
    colours.set([outside, cloth ? openness(p, n.mul(-1)) : outside, 0, 1], v * 4);
  }
  const attribute = me.color_attributes.new({ name: "Occlusion", type: "FLOAT_COLOR", domain: "POINT" });
  attribute.data.foreach_set("color", colours);
  me.color_attributes.active_color = attribute;
}

// --- materials and export ---------------------------------------------------------------

/** a material showing its occlusion, so the exporter keeps the vertex colours */
function material(name, rgb) {
  const m = D.materials.new(name);
  m.diffuse_color = [...rgb, 1];
  m.use_nodes = true;
  const occlusion = m.node_tree.nodes.new("ShaderNodeVertexColor");
  occlusion.layer_name = "Occlusion";
  m.node_tree.links.new(occlusion.outputs.get("Color"), m.node_tree.nodes.get("Principled BSDF").inputs.get("Base Color"));
  return m;
}
const materials = {
  Robe: material("Robe", [0.08, 0.08, 0.1]),
  Skull: material("Skull", [0.78, 0.74, 0.66]),
  Bone: material("Bone", [0.7, 0.66, 0.58]),
  Eye: material("Eye", [0.9, 0.88, 0.82]),
  Socket: material("Socket", [0.01, 0.01, 0.01]),
};
let triangles = 0;
for (const ob of Array.from(D.objects)) {
  if (ob.type !== "MESH") continue;
  // nothing is textured
  while (ob.data.uv_layers.length) ob.data.uv_layers.remove(ob.data.uv_layers[0]);
  const kind = /^(Cloak|Hood|Sleeve_)/.test(ob.name) ? "Robe" : ob.name === "Skull" ? "Skull" : ob.name.startsWith("Eye_") ? "Eye" : ob.name.startsWith("Pupil_") ? "Socket" : "Bone";
  ob.data.materials.clear();
  ob.data.materials.append(materials[kind]);
  if (kind !== "Robe") ob.data.shade_smooth();
  for (const p of Array.from(ob.data.polygons)) triangles += p.vertices.length - 2;
}

const glb = await ba.asset.export({ path: params.out, gltf_compression: "meshopt", export_animations: false });

let preview = null;
if (params.preview) {
  preview = await ba.render.contact_sheet({
    path: params.preview,
    preset: "workbench",
    tile_width: 480,
    tile_height: 640,
    views: [
      { label: "front", location: [0, -3.4, 1.3], target: [0, 0, 1.2], lens: 45 },
      { label: "face", location: [0, -1.1, 1.62], target: [0, 0, 1.62], lens: 60 },
      { label: "side", location: [3.2, -0.6, 1.4], target: [0, 0, 1.2], lens: 45 },
    ],
  });
}

return { triangles, export: glb, preview: preview?.path };
