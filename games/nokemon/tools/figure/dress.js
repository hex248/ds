// dressing the figure as each trainer, for the portraits (trainer.js): the body's clothes are zones of
// its mesh, so a costume recolours zones (long sleeves, shorts) and adds simple meshes on bones (hats,
// hair, beards, bags). every material is a flat id colour that the tracer (bible/trace.cjs) reads as a
// region; each character gives its regions their ramps there. nothing here is saved: trainer.js runs
// on a fresh open of figure.blend.
import bpy from 'bpy';
import { Vector } from 'mathutils';
import { aim, turn } from './pose.js';

const C = bpy.context, D = bpy.data;

// the id colours, linear (0.5 renders as 188): they must match trace.cjs's IDS
const IDS = {
  skin: [1, 0, 0], shirt: [0, 1, 0], jeans: [0, 0, 1], band: [1, 1, 0], hair: [1, 0, 1], jar: [0, 1, 1],
  strap: [1, 0.5, 0], eye: [1, 1, 1], hat: [0.5, 0, 1], gear: [0, 0.5, 1], beard: [1, 0, 0.5], coat: [0.5, 1, 0],
  boot: [0, 1, 0.5],
};

function material(region) {
  const name = `id_${region}`;
  let m = D.materials.get(name);
  if (!m) {
    m = D.materials.new(name);
    m.diffuse_color = [...IDS[region], 1];
    m.use_nodes = true;
    const bsdf = m.node_tree.nodes.get('Principled BSDF');
    bsdf.inputs.get('Base Color').default_value = [...IDS[region], 1];
    bsdf.inputs.get('Roughness').default_value = 0.8;
  }
  return m;
}

/** a mesh made by an operator, given a region's material, parented to a bone and kept where it is */
function part(region, bone, make, { name = region, part: id = 6 } = {}) {
  make();
  const ob = C.active_object;
  ob.name = name;
  ob.data.materials.clear();
  ob.data.materials.append(material(region));
  bpy.ops.object.shade_smooth({});
  const rig = D.objects.get('Rig');
  C.view_layer.update();
  const world = ob.matrix_world.copy();
  ob.parent = rig;
  ob.parent_type = 'BONE';
  ob.parent_bone = bone;
  C.view_layer.update();
  ob.matrix_world = world;
  ob['part'] = id;
  return ob;
}

const sphere = (location, scale, segments = 24) => () => {
  bpy.ops.mesh.primitive_uv_sphere_add({ segments, ring_count: Math.round(segments / 2), radius: 1, location });
  C.active_object.scale = scale;
};
const cylinder = (location, radius, depth, rotation = [0, 0, 0], vertices = 24) => () => {
  bpy.ops.mesh.primitive_cylinder_add({ vertices, radius, depth, location, rotation });
};
const cone = (location, radius1, radius2, depth, rotation = [0, 0, 0]) => () => {
  bpy.ops.mesh.primitive_cone_add({ vertices: 32, radius1, radius2, depth, location, rotation });
};
const box = (location, scale, rotation = [0, 0, 0]) => () => {
  bpy.ops.mesh.primitive_cube_add({ size: 1, location, rotation });
  C.active_object.scale = scale;
};

// the body's faces by where they are (rest pose): arms, below the knee, and so on
const BODY = 'GEO-body_male_stylized';
function zone(test, region) {
  const body = D.objects.get(BODY);
  const slots = body.data.materials;
  let slot = Array.from(slots).findIndex((m) => m?.name === `id_${region}`);
  if (slot < 0) {
    slots.append(material(region));
    slot = slots.length - 1;
  }
  const names = Array.from(slots).map((m) => m?.name);
  for (const p of body.data.polygons) {
    const c = p.center;
    if (test(c, names[p.material_index])) p.material_index = slot;
  }
}
const arm = (c) => Math.abs(c[0]) > 0.215 && c[2] < 1.38;
const hand = (c) => arm(c) && c[2] < 0.9;

function hideHair() {
  D.objects.get('Hair').hide_render = true;
  D.objects.get('Hair').hide_viewport = true;
}

const COSTUMES = {
  player: {},

  // alma: a bucket hat, hair to the jaw and a plait, an anorak with long sleeves, binoculars
  birdwatcher: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c) && m === 'Skin') || m === 'Strap' || m === 'Band', 'shirt');
      // the anorak hangs past the hips
      zone((c, m) => m === 'Jeans' && c[2] > 0.82 && Math.abs(c[0]) < 0.22, 'shirt');
      // a bob, behind the face, to the jaw
      part('hair', 'head', sphere([0, 0.035, 1.655], [0.128, 0.135, 0.145]));
      for (let i = 0; i < 5; i++)
        part('hair', 'neck', sphere([0, 0.1 + i * 0.008, 1.5 - i * 0.055], [0.03, 0.03, 0.036], 12), { name: `plait${i}` });
      part('hat', 'head', cylinder([0, -0.02, 1.77], 0.13, 0.11), { part: 7 });
      part('hat', 'head', cone([0, -0.02, 1.715], 0.21, 0.13, 0.04), { name: 'brim', part: 7 });
      // the binoculars, held up to her eyes
      part('gear', 'head', cylinder([-0.04, -0.2, 1.65], 0.032, 0.1, [Math.PI / 2, 0, 0]), { name: 'bino_l', part: 8 });
      part('gear', 'head', cylinder([0.04, -0.2, 1.65], 0.032, 0.1, [Math.PI / 2, 0, 0]), { name: 'bino_r', part: 8 });
    },
    // looking up through the binoculars, both hands on them
    pose() {
      turn('head', [1, 0, 0], 10);
      aim('upper_arm.L', [0.3, -0.36, 1.32]);
      aim('forearm.L', [0.05, -0.24, 1.68]);
      aim('upper_arm.R', [-0.3, -0.36, 1.32]);
      aim('forearm.R', [-0.05, -0.24, 1.68]);
    },
  },
};

const torus = (location, major, minor, rotation = [0, 0, 0]) => () => {
  bpy.ops.mesh.primitive_torus_add({ major_radius: major, minor_radius: minor, major_segments: 32, minor_segments: 8, location, rotation });
};

Object.assign(COSTUMES, {
  // wren: a kid, a bowl cut, a jumper, shorts and wellies, holding the moth net up high
  moth_catcher: {
    head: 1.5,
    // stood to the right, so the net fits
    ax: 40,
    proportions: {
      'thigh.L': [1.45, 0.66, 1.45], 'thigh.R': [1.45, 0.66, 1.45], 'shin.L': [1.4, 0.66, 1.4], 'shin.R': [1.4, 0.66, 1.4],
      spine: [1.2, 0.8, 1.2], chest: [1.2, 0.85, 1.2],
      'upper_arm.L': [1.4, 0.8, 1.4], 'upper_arm.R': [1.4, 0.8, 1.4], 'forearm.L': [1.4, 0.8, 1.4], 'forearm.R': [1.4, 0.8, 1.4],
    },
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c) && m === 'Skin') || m === 'Strap' || m === 'Band', 'shirt');
      // shorts to the knee, bare shins, then wellies
      zone((c, m) => m === 'Jeans' && c[2] < 0.5 && c[2] > 0.3, 'skin');
      zone((c) => c[2] < 0.3, 'boot');
      part('hair', 'head', sphere([0, 0.025, 1.68], [0.13, 0.14, 0.13]));
      // the fringe
      part('hair', 'head', sphere([0, -0.07, 1.735], [0.105, 0.07, 0.045]), { name: 'fringe' });
    },
    pose() {
      aim('upper_arm.R', [-0.4, -0.1, 1.1]);
      aim('forearm.R', [-0.45, -0.2, 1.5]);
      aim('hand.R', [-0.47, -0.22, 1.8]);
      aim('upper_arm.L', [0.3, -0.05, 1.1]);
      turn('head', [0, 0, 1], -8);
      turn('head', [1, 0, 0], 8);
    },
    // the net, held up: a pole from the hand, a hoop at its top, its bag hanging from the hoop. made
    // once the figure is posed (and scaled), where the hand ended up
    held() {
      const grip = Vector(D.objects.get('Rig').pose.bones.get('hand.R').head);
      const reach = Vector([-0.2, -0.04, 0.42]);
      const top = grip.add(reach);
      const mid = grip.add(top).div(2);
      const tilt = Math.atan2(reach[0], reach[2]);
      part('gear', 'hand.R', cylinder(mid.toArray(), 0.024, reach.length + 0.1, [0, tilt, 0]), { name: 'pole', part: 8 });
      const hoop = top.add(Vector([-0.06, 0, 0.11]));
      part('hat', 'hand.R', torus(hoop.toArray(), 0.12, 0.024, [Math.PI / 2, tilt, 0]), { name: 'hoop', part: 9 });
      // the bag of mesh, hanging from the hoop like a sock
      part('coat', 'hand.R', cone(hoop.add(Vector([0, 0.04, -0.16])).toArray(), 0.03, 0.1, 0.24), { name: 'bag', part: 9 });
    },
  },

  // hal: a flat cap, grey hair and beard, a waterproof, a rucksack and bedroll, a walking stick
  rambler: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c) && m === 'Skin') || m === 'Band', 'shirt');
      zone((c, m) => m === 'Jeans' && c[2] > 0.82 && Math.abs(c[0]) < 0.22, 'shirt');
      part('hair', 'head', sphere([0, 0.04, 1.65], [0.122, 0.125, 0.13]));
      // a short beard round the chin, and a moustache
      part('beard', 'head', sphere([0, -0.115, 1.505], [0.065, 0.05, 0.05]), { part: 10 });
      part('beard', 'head', sphere([0, -0.16, 1.56], [0.04, 0.02, 0.014]), { name: 'moustache', part: 10 });
      part('hat', 'head', sphere([0, -0.01, 1.765], [0.135, 0.15, 0.06]), { part: 7 });
      part('hat', 'head', box([0, -0.15, 1.74], [0.22, 0.12, 0.022], [0.2, 0, 0]), { name: 'peak', part: 7 });
      // the rucksack, the bedroll strapped on top, its straps over his shoulders
      part('coat', 'chest', box([0, 0.2, 1.22], [0.34, 0.2, 0.42]), { name: 'pack', part: 11 });
      part('gear', 'chest', cylinder([0, 0.2, 1.48], 0.075, 0.42, [0, Math.PI / 2, 0]), { name: 'bedroll', part: 12 });
      zone((c, m) => m === 'Strap', 'coat');
      part('coat', 'chest', box([0.12, -0.12, 1.3], [0.04, 0.03, 0.3]), { name: 'strap_l', part: 11 });
      part('coat', 'chest', box([-0.12, -0.12, 1.3], [0.04, 0.03, 0.3]), { name: 'strap_r', part: 11 });
      // the walking stick, planted
      part('gear', 'hand.L', cylinder([0.43, -0.1, 0.45], 0.014, 0.9), { name: 'stick', part: 13 });
    },
    pose() {
      aim('upper_arm.L', [0.32, -0.1, 1.08]);
      aim('forearm.L', [0.43, -0.16, 0.9]);
      aim('upper_arm.R', [-0.22, -0.08, 1.1]);
      aim('forearm.R', [-0.14, -0.2, 1.28]);
      turn('head', [0, 0, 1], 10);
    },
  },

  // the lineworkers: a hard hat, a hi-vis vest over navy sleeves, a tool belt, a coil of cable
  lineworker: {
    dress() {
      hideHair();
      const torso = (c) => !arm(c) && c[2] > 0.95 && c[2] < 1.5;
      zone((c, m) => (m === 'Shirt' || m === 'Strap') && torso(c), 'coat');
      zone((c, m) => arm(c) && !hand(c) && (m === 'Skin' || m === 'Shirt' || m === 'Band'), 'shirt');
      // the vest's reflective stripe, and the tool belt
      zone((c, m) => m === 'id_coat' && c[2] > 1.16 && c[2] < 1.2, 'band');
      zone((c, m) => m === 'Jeans' && c[2] > 0.93 && c[2] < 0.98, 'strap');
      part('hair', 'head', sphere([0, 0.03, 1.66], [0.118, 0.125, 0.12]));
      part('hat', 'head', sphere([0, -0.01, 1.76], [0.13, 0.145, 0.1]), { part: 7 });
      part('hat', 'head', cylinder([0, -0.03, 1.745], 0.165, 0.02), { name: 'brim', part: 7 });
    },
    pose() {
      aim('upper_arm.L', [0.36, 0.06, 1.18]);
      aim('forearm.L', [0.17, -0.06, 1.0]);
      aim('upper_arm.R', [-0.3, -0.06, 1.08]);
      aim('forearm.R', [-0.3, -0.24, 1.0]);
      turn('head', [0, 0, 1], 6);
    },
    held() {
      const grip = Vector(D.objects.get('Rig').pose.bones.get('hand.R').head);
      part('gear', 'hand.R', torus(grip.add(Vector([-0.02, -0.04, -0.1])).toArray(), 0.1, 0.022, [0, Math.PI / 2, 0]), { name: 'coil', part: 8 });
    },
  },

  // lizzy: a pale bob with goggles pushed up, a boiler suit, a cable across her, a lit bulb held up
  lizzy: {
    dress() {
      hideHair();
      zone((c, m) => m === 'Jeans' || m === 'Band', 'shirt');
      zone((c, m) => m === 'Strap', 'gear');
      part('hair', 'head', sphere([0, 0.03, 1.655], [0.132, 0.14, 0.15]));
      part('hair', 'head', sphere([0, -0.06, 1.74], [0.11, 0.08, 0.05]), { name: 'fringe' });
      // the goggles: a strap round her head and two lenses on her forehead
      part('gear', 'head', torus([0, 0.0, 1.74], 0.14, 0.012, [0.25, 0, 0]), { name: 'goggle_strap', part: 8 });
      part('band', 'head', cylinder([-0.045, -0.13, 1.755], 0.03, 0.03, [Math.PI / 2 + 0.3, 0, 0]), { name: 'lens_r', part: 9 });
      part('band', 'head', cylinder([0.045, -0.13, 1.755], 0.03, 0.03, [Math.PI / 2 + 0.3, 0, 0]), { name: 'lens_l', part: 9 });
    },
    pose() {
      aim('upper_arm.L', [0.36, 0.06, 1.18]);
      aim('forearm.L', [0.17, -0.06, 1.0]);
      aim('upper_arm.R', [-0.36, -0.1, 1.2]);
      aim('forearm.R', [-0.36, -0.2, 1.5]);
      aim('hand.R', [-0.36, -0.22, 1.7]);
      turn('head', [0, 0, 1], -10);
    },
    held() {
      const grip = Vector(D.objects.get('Rig').pose.bones.get('hand.R').tail);
      part('band', 'hand.R', sphere(grip.add(Vector([0, -0.02, 0.08])).toArray(), [0.085, 0.085, 0.1]), { name: 'bulb', part: 10 });
    },
  },

  // edith: a silver bun, a rust scarf, the long olive coat over a skirt, a jar held out (her round
  // glasses traced as dark sockets at this size, so she has none, as on her overworld sprite)
  edith: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c)) || m === 'Strap' || m === 'Band' || (m === 'Shirt' && !arm(c)), 'coat');
      zone((c, m) => m === 'Jeans' && c[2] > 0.55, 'coat');
      zone((c, m) => m === 'Jeans' && c[2] <= 0.55 && c[2] > 0.3, 'jeans');
      part('hair', 'head', sphere([0, 0.025, 1.69], [0.13, 0.138, 0.128]));
      part('hair', 'head', sphere([0, 0.1, 1.79], [0.065, 0.06, 0.06]), { name: 'bun' });
      part('band', 'neck', torus([0, -0.02, 1.49], 0.075, 0.035), { name: 'scarf', part: 9 });
      part('band', 'chest', box([0.04, -0.12, 1.36], [0.05, 0.03, 0.16]), { name: 'scarf_end', part: 9 });
      // the coat's skirts, down past the knee
      part('coat', 'hips', cone([0, 0.0, 0.74], 0.27, 0.19, 0.42), { name: 'coat_tail', part: 11 });
      const jar = D.objects.get('Jar');
      jar.hide_render = false;
      jar.hide_viewport = false;
    },
    head: 1.3,
    pose() {
      aim('upper_arm.L', [0.28, -0.16, 1.12]);
      aim('forearm.L', [0.22, -0.4, 1.12]);
      aim('upper_arm.R', [-0.26, 0.02, 1.08]);
      turn('head', [0, 0, 1], 8);
      turn('head', [1, 0, 0], -4);
    },
  },
});

// --- milestone 6 ----------------------------------------------------------------------------------

/** a cylinder from world point a to b (for shafts, rods and handles) */
const rod = (a, b, radius, vertices = 12) => () => {
  const from = Vector(a), to = Vector(b), dir = to.sub(from);
  bpy.ops.mesh.primitive_cylinder_add({ vertices, radius, depth: dir.length, location: from.add(to).div(2).toArray() });
  C.active_object.rotation_mode = 'QUATERNION';
  C.active_object.rotation_quaternion = Vector([0, 0, 1]).rotation_difference(dir);
};
const pose = () => D.objects.get('Rig').pose.bones;
/** where the posed figure's feet stand (as trainer.js frames it) */
const ground = () => Math.min(...['shin.L', 'shin.R'].map((b) => pose().get(b).tail[2])) - 0.07;
/** the middle of a posed hand, where it holds things */
const grip = (side) => {
  const b = pose().get(`hand.${side}`);
  return Vector(b.head).add(Vector(b.tail)).div(2);
};
const torso = (c) => !arm(c) && c[2] > 0.9 && c[2] < 1.5;
// rolled sleeves: the shirt down to the elbow
const elbow = (c) => arm(c) && c[2] > 1.08;
const legs = (c, m) => m === 'Jeans' && c[2] < 0.93;

Object.assign(COSTUMES, {
  // the peat cutter: a tweed flat cap, a cream shirt with rolled sleeves, chest waders on braces,
  // leaning on the long turf spade
  peat_cutter: {
    dress() {
      hideHair();
      zone((c, m) => (elbow(c) && m === 'Skin') || m === 'Strap', 'shirt');
      zone((c, m) => m === 'Band', 'skin');
      // the waders: legs and feet, and a bib up the front of his chest
      zone((c, m) => m === 'Jeans' || (c[2] < 0.1), 'jeans');
      zone((c, m) => torso(c) && c[2] < 1.3 && c[1] < -0.03 && Math.abs(c[0]) < 0.13, 'jeans');
      part('jeans', 'chest', box([0.085, -0.115, 1.39], [0.035, 0.03, 0.2], [0.12, 0, 0]), { name: 'brace_l', part: 11 });
      part('jeans', 'chest', box([-0.085, -0.115, 1.39], [0.035, 0.03, 0.2], [0.12, 0, 0]), { name: 'brace_r', part: 11 });
      part('hair', 'head', sphere([0, 0.04, 1.65], [0.122, 0.125, 0.12]));
      part('hat', 'head', sphere([0, -0.01, 1.765], [0.135, 0.15, 0.06]), { part: 7 });
      part('hat', 'head', box([0, -0.15, 1.74], [0.22, 0.12, 0.022], [0.2, 0, 0]), { name: 'peak', part: 7 });
    },
    pose() {
      aim('upper_arm.L', [0.34, -0.12, 1.14]);
      aim('forearm.L', [0.42, -0.24, 1.12]);
      aim('upper_arm.R', [-0.36, 0.06, 1.18]);
      aim('forearm.R', [-0.17, -0.06, 1.0]);
      turn('head', [0, 0, 1], 8);
    },
    // the spade stands on its blade, his hand over the grip
    held() {
      const top = grip('L').add(Vector([0.03, -0.02, 0.05]));
      const foot = Vector([top[0] + 0.04, top[1], ground()]);
      part('gear', 'hips', rod(foot.add(Vector([0, 0, 0.3])).toArray(), top.toArray(), 0.022), { name: 'shaft', part: 8 });
      part('gear', 'hips', box(top.add(Vector([0, 0, 0.02])).toArray(), [0.12, 0.035, 0.035]), { name: 'grip', part: 8 });
      part('band', 'hips', box(foot.add(Vector([0, 0, 0.16])).toArray(), [0.11, 0.025, 0.32]), { name: 'blade', part: 9 });
      part('band', 'hips', box(foot.add(Vector([0.075, -0.03, 0.26])).toArray(), [0.05, 0.06, 0.12]), { name: 'wing', part: 9 });
    },
  },

  // the hedger: dark hair in a bun, a green jumper, work trousers, leather gauntlets, the billhook
  // held up in one hand
  hedger: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c) && m === 'Skin') || m === 'Strap', 'shirt');
      // the gauntlets, over the wrist
      zone((c) => arm(c) && c[2] < 1.0, 'band');
      part('hair', 'head', sphere([0, 0.03, 1.685], [0.128, 0.135, 0.137]));
      part('hair', 'head', sphere([0, -0.04, 1.745], [0.118, 0.1, 0.06]), { name: 'hairline' });
      part('hair', 'head', sphere([0, 0.07, 1.83], [0.075, 0.07, 0.065]), { name: 'bun' });
      part('hair', 'head', sphere([0, 0.07, 1.6], [0.12, 0.09, 0.1]), { name: 'nape' });
    },
    pose() {
      aim('upper_arm.L', [0.36, 0.06, 1.18]);
      aim('forearm.L', [0.17, -0.06, 1.0]);
      aim('upper_arm.R', [-0.32, -0.08, 1.1]);
      aim('forearm.R', [-0.34, -0.3, 1.2]);
      turn('head', [0, 0, 1], -6);
    },
    // the billhook: a wooden handle up out of the fist, a broad flat blade facing us, its tip hooked
    // over and down, away from her, with a light edge along the inside of the curve
    held() {
      const g = grip('R');
      const at = (dx, dz) => g.add(Vector([dx, -0.04, dz])).toArray();
      part('gear', 'hand.R', rod(g.sub(Vector([0, 0, 0.07])).toArray(), at(0, 0.14), 0.024), { name: 'haft', part: 10 });
      part('jar', 'hand.R', box(at(0.01, 0.3), [0.12, 0.025, 0.32]), { name: 'blade', part: 11 });
      part('jar', 'hand.R', box(at(-0.075, 0.45), [0.24, 0.025, 0.07]), { name: 'hook', part: 11 });
      part('jar', 'hand.R', box(at(-0.17, 0.395), [0.05, 0.025, 0.13]), { name: 'tip', part: 11 });
      part('hat', 'hand.R', box(g.add(Vector([-0.035, -0.065, 0.27])).toArray(), [0.04, 0.02, 0.28]), { name: 'edge', part: 11 });
    },
  },

  // the acolyte: a dark bob, a pale chapel robe to the ankles with its hood down and a cord belt,
  // the long brass candle snuffer held upright like a staff
  acolyte: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c)) || m === 'Strap' || m === 'Band' || m === 'Shirt' || m === 'Jeans', 'coat');
      part('coat', 'hips', cone([0, 0.0, 0.5], 0.3, 0.19, 0.9), { name: 'skirt', part: 11 });
      part('coat', 'chest', torus([0, 0.07, 1.47], 0.12, 0.05, [0.5, 0, 0]), { name: 'hood', part: 12 });
      part('band', 'hips', torus([0, 0, 0.98], 0.17, 0.016), { name: 'cord', part: 13 });
      part('band', 'hips', box([0.06, -0.16, 0.8], [0.02, 0.02, 0.32]), { name: 'cord_end', part: 13 });
      part('hair', 'head', sphere([0, 0.02, 1.66], [0.14, 0.14, 0.15]));
      part('hair', 'head', sphere([0, -0.065, 1.735], [0.12, 0.07, 0.05]), { name: 'fringe' });
    },
    pose() {
      aim('upper_arm.R', [-0.3, -0.06, 1.12]);
      aim('forearm.R', [-0.3, -0.22, 1.2]);
      aim('upper_arm.L', [0.27, -0.06, 1.12]);
      aim('forearm.L', [0.12, -0.2, 1.06]);
      turn('head', [1, 0, 0], 6);
      turn('head', [0, 0, 1], 6);
    },
    held() {
      const g = grip('R');
      const top = Vector([g[0], g[1], g[2] + 0.62]);
      part('gear', 'hips', rod([g[0], g[1], ground() + 0.02], top.toArray(), 0.014), { name: 'rod', part: 14 });
      part('gear', 'hips', cone(top.add(Vector([0.05, 0, 0.0])).toArray(), 0.045, 0.012, 0.07), { name: 'cup', part: 14 });
      part('gear', 'hips', rod(top.sub(Vector([0, 0, 0.03])).toArray(), top.add(Vector([0.05, 0, 0.02])).toArray(), 0.01), { name: 'arm', part: 14 });
    },
  },

  // the gravedigger: a slouch hat, a gaunt face with grey stubble, a long coat to the knee, muddy
  // boots; one hand on his planted spade, a lit lantern held low in the other
  gravedigger: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c)) || m === 'Strap' || m === 'Band' || (m === 'Shirt' && !arm(c)), 'coat');
      zone((c, m) => m === 'Jeans' && c[2] > 0.55, 'coat');
      zone((c) => c[2] < 0.3, 'boot');
      part('coat', 'hips', cone([0, 0.0, 0.72], 0.27, 0.2, 0.42), { name: 'coat_tail', part: 11 });
      part('hair', 'head', sphere([0, 0.04, 1.65], [0.122, 0.125, 0.12]));
      part('beard', 'head', sphere([0, -0.105, 1.51], [0.06, 0.045, 0.045]), { part: 10 });
      part('hat', 'head', sphere([0, 0.01, 1.775], [0.138, 0.148, 0.1]), { part: 7 });
      part('hat', 'head', cone([0, 0.0, 1.76], 0.25, 0.2, 0.03, [-0.22, 0, 0]), { name: 'brim', part: 7 });
    },
    pose() {
      aim('upper_arm.R', [-0.34, -0.12, 1.12]);
      aim('forearm.R', [-0.42, -0.22, 1.04]);
      aim('upper_arm.L', [0.32, -0.04, 1.1]);
      aim('forearm.L', [0.4, -0.16, 0.92]);
      turn('head', [1, 0, 0], -6);
      turn('head', [0, 0, 1], 6);
    },
    held() {
      const top = grip('R').add(Vector([0, 0, 0.03]));
      const foot = Vector([top[0] - 0.02, top[1], ground()]);
      part('gear', 'hips', rod(foot.add(Vector([0, 0, 0.26])).toArray(), top.toArray(), 0.02), { name: 'shaft', part: 8 });
      part('gear', 'hips', torus(top.add(Vector([0, 0, 0.05])).toArray(), 0.045, 0.014, [Math.PI / 2, 0, 0]), { name: 'grip', part: 8 });
      part('strap', 'hips', box(foot.add(Vector([0, 0, 0.14])).toArray(), [0.16, 0.025, 0.24]), { name: 'blade', part: 9 });
      // the lantern: a frame round a glowing glass, on a bail from his fingers
      const l = grip('L').sub(Vector([0, 0, 0.17]));
      part('jar', 'hand.L', cylinder(l.toArray(), 0.06, 0.12), { name: 'glass', part: 12 });
      part('gear', 'hand.L', cone(l.add(Vector([0, 0, 0.085])).toArray(), 0.075, 0.02, 0.05), { name: 'cap', part: 12 });
      part('gear', 'hand.L', cylinder(l.sub(Vector([0, 0, 0.07])).toArray(), 0.072, 0.025), { name: 'base', part: 12 });
    },
  },

  // the climber: a helmet, a ponytail, a fleece, leggings, a coil of rope over one shoulder and
  // across her, a chalk bag at her hip
  climber: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c) && m === 'Skin') || m === 'Strap' || m === 'Band', 'shirt');
      part('hair', 'head', sphere([0, 0.035, 1.655], [0.126, 0.132, 0.135]));
      for (let i = 0; i < 4; i++)
        part('hair', 'head', sphere([0, 0.15 + i * 0.012, 1.68 - i * 0.06], [0.04, 0.04, 0.045], 12), { name: `tail${i}` });
      part('hat', 'head', sphere([0, 0.0, 1.735], [0.138, 0.15, 0.105]), { part: 7 });
      part('hat', 'head', torus([0, -0.005, 1.7], 0.142, 0.018, [-0.1, 0, 0]), { name: 'rim', part: 8 });
      // the rope: a coil worn over her left shoulder and under her right arm, its loops apart
      for (let i = 0; i < 3; i++)
        part('band', 'chest', torus([0.0, -0.012 * i, 1.27 - i * 0.055], 0.25 - i * 0.02, 0.017, [0.08 * i, 0.6, 0]), { name: `loop${i}`, part: 20 + i });
      part('gear', 'hips', cylinder([-0.13, 0.12, 0.95], 0.06, 0.1), { name: 'chalk', part: 9 });
    },
    pose() {
      aim('upper_arm.L', [0.36, 0.06, 1.18]);
      aim('forearm.L', [0.17, -0.06, 1.0]);
      aim('upper_arm.R', [-0.3, -0.12, 1.14]);
      aim('forearm.R', [-0.12, -0.2, 1.3]);
      turn('head', [0, 0, 1], 10);
    },
  },

  // the fossil hunter: a pale bush hat, a white moustache, a tan gilet over a grey shirt, a satchel
  // on its strap, the geologist's hammer held up
  fossil_hunter: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c) && m === 'Skin') || m === 'Band', 'shirt');
      zone((c, m) => torso(c) && (m === 'Shirt') && Math.abs(c[0]) < 0.2, 'coat');
      part('hair', 'head', sphere([0, 0.04, 1.65], [0.124, 0.127, 0.125]));
      part('beard', 'head', sphere([0, -0.16, 1.565], [0.05, 0.022, 0.016]), { name: 'moustache', part: 10 });
      part('hat', 'head', sphere([0, 0.0, 1.77], [0.13, 0.14, 0.1]), { part: 7 });
      part('hat', 'head', cylinder([0, 0.0, 1.75], 0.23, 0.02, [-0.15, 0, 0]), { name: 'brim', part: 7 });
      // the satchel at his right hip, its strap over the other shoulder (the player's strap)
      part('strap', 'hips', box([-0.2, -0.06, 0.9], [0.07, 0.2, 0.17]), { name: 'satchel', part: 11 });
    },
    pose() {
      aim('upper_arm.R', [-0.3, -0.04, 1.08]);
      aim('forearm.R', [-0.3, -0.24, 1.14]);
      aim('upper_arm.L', [0.3, 0.02, 1.1]);
      aim('forearm.L', [0.34, -0.06, 0.86]);
      turn('head', [0, 0, 1], -4);
      turn('head', [1, 0, 0], 6);
    },
    held() {
      const g = grip('R');
      const top = g.add(Vector([0.0, -0.02, 0.24]));
      part('gear', 'hand.R', rod(g.sub(Vector([0, 0, 0.05])).toArray(), top.toArray(), 0.018), { name: 'haft', part: 12 });
      part('jar', 'hand.R', box(top.toArray(), [0.2, 0.035, 0.04]), { name: 'head', part: 13 });
    },
  },

  // the deckhand: a red docker's beanie, yellow oilskins head to foot, dark wellies, fists on hips
  deckhand: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c)) || m === 'Strap' || m === 'Band' || m === 'Shirt', 'coat');
      zone((c, m) => m === 'Jeans' && c[2] > 0.82, 'coat');
      zone((c) => c[2] < 0.3, 'boot');
      part('hair', 'head', sphere([0, 0.035, 1.65], [0.124, 0.13, 0.125]));
      part('hat', 'head', sphere([0, 0.01, 1.76], [0.14, 0.15, 0.105]), { part: 7 });
      part('gear', 'head', torus([0, 0.0, 1.725], 0.142, 0.04, [-0.12, 0, 0]), { name: 'roll', part: 8 });
      part('coat', 'neck', torus([0, -0.01, 1.5], 0.085, 0.035), { name: 'collar', part: 9 });
      part('coat', 'hips', cone([0, 0.0, 0.85], 0.25, 0.2, 0.24), { name: 'skirt', part: 11 });
      part('coat', 'chest', sphere([0, 0.12, 1.42], [0.13, 0.07, 0.07]), { name: 'hood', part: 12 });
    },
    pose() {
      aim('upper_arm.L', [0.36, 0.06, 1.18]);
      aim('forearm.L', [0.17, -0.06, 1.0]);
      aim('upper_arm.R', [-0.36, 0.06, 1.18]);
      aim('forearm.R', [-0.17, -0.06, 1.0]);
      turn('head', [0, 0, 1], 8);
      turn('head', [1, 0, 0], -6);
    },
  },

  // the fisher: a grey bun, a teal jumper, chest waders on braces, the rod held up, the tackle box
  fisher: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c) && m === 'Skin') || m === 'Strap' || m === 'Band', 'shirt');
      zone((c, m) => m === 'Jeans' || c[2] < 0.1, 'jeans');
      zone((c, m) => torso(c) && c[2] < 1.3 && c[1] < -0.03 && Math.abs(c[0]) < 0.13, 'jeans');
      part('jeans', 'chest', box([0.085, -0.115, 1.39], [0.035, 0.03, 0.2], [0.12, 0, 0]), { name: 'brace_l', part: 11 });
      part('jeans', 'chest', box([-0.085, -0.115, 1.39], [0.035, 0.03, 0.2], [0.12, 0, 0]), { name: 'brace_r', part: 11 });
      part('hair', 'head', sphere([0, 0.03, 1.685], [0.13, 0.137, 0.137]));
      part('hair', 'head', sphere([0, -0.04, 1.745], [0.118, 0.1, 0.06]), { name: 'hairline' });
      part('hair', 'head', sphere([0, 0.13, 1.6], [0.065, 0.06, 0.06]), { name: 'bun' });
    },
    pose() {
      aim('upper_arm.R', [-0.32, -0.08, 1.1]);
      aim('forearm.R', [-0.3, -0.3, 1.16]);
      aim('upper_arm.L', [0.32, 0.02, 1.1]);
      aim('forearm.L', [0.36, -0.06, 0.86]);
      turn('head', [0, 0, 1], -8);
    },
    held() {
      // the rod, up and out over her shoulder, the line hanging from its tip
      const g = grip('R');
      const tip = g.add(Vector([-0.2, 0.08, 0.72]));
      part('gear', 'hand.R', rod(g.sub(Vector([-0.02, 0.01, 0.12])).toArray(), tip.toArray(), 0.012), { name: 'rod', part: 12 });
      part('gear', 'hand.R', cylinder(g.add(Vector([0.0, 0.05, -0.04])).toArray(), 0.035, 0.03, [0, Math.PI / 2, 0]), { name: 'reel', part: 12 });
      part('gear', 'hand.R', rod(tip.toArray(), tip.sub(Vector([0, 0, 0.35])).toArray(), 0.01, 6), { name: 'line', part: 13 });
      // the tackle box, by its handle
      const b = grip('L').sub(Vector([0, 0, 0.12]));
      part('band', 'hand.L', box(b.toArray(), [0.08, 0.2, 0.13]), { name: 'box', part: 14 });
    },
  },

  // the beachcomber: long sun-bleached hair and a beard, a long coat with bulging pockets, jeans,
  // a bucket of finds
  beachcomber: {
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c)) || m === 'Strap' || m === 'Band' || (m === 'Shirt' && !arm(c)), 'coat');
      zone((c, m) => m === 'Jeans' && c[2] > 0.6, 'coat');
      part('coat', 'hips', cone([0, 0.0, 0.76], 0.26, 0.19, 0.38), { name: 'coat_tail', part: 11 });
      part('coat', 'hips', sphere([0.2, -0.1, 0.8], [0.07, 0.05, 0.08]), { name: 'pocket_l', part: 11 });
      part('coat', 'hips', sphere([-0.2, -0.1, 0.8], [0.07, 0.05, 0.08]), { name: 'pocket_r', part: 11 });
      part('jar', 'hips', sphere([0.2, -0.12, 0.88], [0.035, 0.03, 0.03]), { name: 'shell', part: 12 });
      part('hair', 'head', sphere([0, 0.04, 1.677], [0.135, 0.14, 0.145]));
      part('hair', 'head', sphere([0, -0.04, 1.745], [0.118, 0.1, 0.06]), { name: 'hairline' });
      part('hair', 'head', sphere([0, 0.06, 1.53], [0.15, 0.11, 0.11]), { name: 'locks' });
      part('beard', 'head', sphere([0, -0.11, 1.52], [0.075, 0.06, 0.07]), { part: 10 });
    },
    pose() {
      aim('upper_arm.L', [0.3, 0.0, 1.1]);
      aim('forearm.L', [0.34, -0.06, 0.86]);
      aim('upper_arm.R', [-0.3, -0.1, 1.12]);
      aim('forearm.R', [-0.24, -0.3, 1.12]);
      turn('head', [0, 0, 1], 4);
      turn('head', [1, 0, 0], 4);
    },
    held() {
      // the bucket, from his lowered hand, by its bail
      const b = grip('L').sub(Vector([0, 0, 0.2]));
      part('gear', 'hand.L', cone(b.toArray(), 0.075, 0.1, 0.17), { name: 'bucket', part: 13 });
      part('gear', 'hand.L', torus(b.add(Vector([0, 0, 0.1])).toArray(), 0.09, 0.008, [Math.PI / 2, 0, Math.PI / 2]), { name: 'bail', part: 13 });
      // a shell held up, as if to show it
      part('jar', 'hand.R', sphere(grip('R').add(Vector([0, -0.05, 0.06])).toArray(), [0.05, 0.03, 0.045]), { name: 'find', part: 14 });
    },
  },

  // willow: tall and thin and pale, dark hair tied back, a long black cassock-like coat buttoned to
  // its high collar, a ring of iron keys at his belt, a lit taper held before him
  willow: {
    proportions: {
      'thigh.L': [1.2, 0.95, 1.2], 'thigh.R': [1.2, 0.95, 1.2], 'shin.L': [1.15, 0.95, 1.15], 'shin.R': [1.15, 0.95, 1.15],
      hips: [1.0, 1, 1.0], spine: [1.0, 1.05, 1.0], chest: [1.05, 1.05, 1.05],
      'upper_arm.L': [1.15, 1, 1.15], 'upper_arm.R': [1.15, 1, 1.15], 'forearm.L': [1.15, 1, 1.15], 'forearm.R': [1.15, 1, 1.15],
    },
    head: 1.25,
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c)) || m === 'Strap' || m === 'Band' || m === 'Shirt' || m === 'Jeans', 'coat');
      part('coat', 'hips', cone([0, 0.0, 0.48], 0.24, 0.18, 0.92), { name: 'skirt', part: 11 });
      part('coat', 'neck', cylinder([0, -0.01, 1.52], 0.075, 0.1), { name: 'collar', part: 12 });
      part('hair', 'head', sphere([0, 0.035, 1.685], [0.124, 0.132, 0.137]));
      part('hair', 'head', sphere([0, -0.04, 1.745], [0.118, 0.1, 0.06]), { name: 'hairline' });
      part('hair', 'head', sphere([0, 0.14, 1.58], [0.035, 0.035, 0.05]), { name: 'tie' });
      part('hair', 'neck', sphere([0, 0.12, 1.47], [0.03, 0.03, 0.07]), { name: 'tail' });
      // the keys, on their ring at his left hip
      part('gear', 'hips', torus([0.17, -0.1, 0.9], 0.04, 0.008, [Math.PI / 2, 0, 0.4]), { name: 'ring', part: 13 });
      for (const [i, dx] of [-0.03, 0, 0.03].entries())
        part('gear', 'hips', box([0.17 + dx, -0.11, 0.82], [0.012, 0.01, 0.08], [0, dx * 6, 0]), { name: `key${i}`, part: 13 });
    },
    pose() {
      aim('upper_arm.R', [-0.24, -0.06, 1.12]);
      aim('forearm.R', [-0.1, -0.24, 1.14]);
      aim('upper_arm.L', [0.26, 0.02, 1.1]);
      aim('forearm.L', [0.28, -0.04, 0.88]);
      turn('head', [0, 0, 1], 12);
      turn('head', [0, 1, 0], -6);
    },
    held() {
      const g = grip('R');
      part('jar', 'hand.R', rod(g.sub(Vector([0, 0, 0.04])).toArray(), g.add(Vector([0, 0, 0.2])).toArray(), 0.014), { name: 'taper', part: 14 });
      part('band', 'hand.R', sphere(g.add(Vector([0, 0, 0.245])).toArray(), [0.022, 0.022, 0.04]), { name: 'flame', part: 15 });
    },
  },

  // old gil: broad and weathered, a navy knitted cap, a big white beard round a pipe he never
  // lights, a navy jumper with elbow patches, yellow oilskin trousers and boots
  old_gil: {
    proportions: {
      hips: [1.4, 1, 1.4], spine: [1.45, 1, 1.45], chest: [1.4, 1, 1.35], neck: [1.4, 0.7, 1.4],
      'thigh.L': [1.55, 0.8, 1.55], 'thigh.R': [1.55, 0.8, 1.55], 'shin.L': [1.5, 0.82, 1.5], 'shin.R': [1.5, 0.82, 1.5],
      'upper_arm.L': [1.55, 0.95, 1.55], 'upper_arm.R': [1.55, 0.95, 1.55], 'forearm.L': [1.55, 0.95, 1.55], 'forearm.R': [1.55, 0.95, 1.55],
      'hand.L': [1.45, 1.1, 1.45], 'hand.R': [1.45, 1.1, 1.45],
    },
    dress() {
      hideHair();
      zone((c, m) => (arm(c) && !hand(c)) || m === 'Strap' || m === 'Band', 'shirt');
      zone((c, m) => m === 'Jeans', 'coat');
      zone((c) => c[2] < 0.3, 'boot');
      // the elbow patches
      zone((c) => arm(c) && c[2] > 1.02 && c[2] < 1.12 && c[1] > -0.01, 'strap');
      part('hair', 'head', sphere([0, 0.04, 1.64], [0.124, 0.127, 0.12]));
      part('beard', 'head', sphere([0, -0.1, 1.5], [0.11, 0.08, 0.1]), { part: 10 });
      part('beard', 'head', sphere([0, -0.155, 1.565], [0.065, 0.03, 0.025]), { name: 'moustache', part: 10 });
      part('hat', 'head', sphere([0, 0.01, 1.765], [0.13, 0.14, 0.1]), { part: 7 });
      part('hat', 'head', torus([0, 0.01, 1.74], 0.128, 0.028, [-0.18, 0, 0]), { name: 'roll', part: 7 });
      // the pipe, from the corner of his mouth
      part('gear', 'head', rod([0.05, -0.16, 1.54], [0.15, -0.24, 1.5], 0.012), { name: 'stem', part: 16 });
      part('gear', 'head', cylinder([0.16, -0.245, 1.525], 0.03, 0.07), { name: 'bowl', part: 16 });
    },
    pose() {
      aim('upper_arm.L', [0.38, 0.06, 1.16]);
      aim('forearm.L', [0.2, -0.06, 0.98]);
      aim('upper_arm.R', [-0.38, 0.06, 1.16]);
      aim('forearm.R', [-0.2, -0.06, 0.98]);
      turn('head', [1, 0, 0], -8);
      turn('head', [0, 0, 1], 6);
    },
  },
});

export function dress(name) {
  const costume = COSTUMES[name];
  if (!costume) throw new Error(`no costume "${name}"`);
  // everyone's feet are shoes or boots
  zone((c) => c[2] < 0.1, 'boot');
  costume.dress?.();
  C.view_layer.update();
  return { pose: costume.pose, held: costume.held, head: costume.head, proportions: costume.proportions, ax: costume.ax };
}
