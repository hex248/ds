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

export function dress(name) {
  const costume = COSTUMES[name];
  if (!costume) throw new Error(`no costume "${name}"`);
  // everyone's feet are shoes or boots
  zone((c) => c[2] < 0.1, 'boot');
  costume.dress?.();
  C.view_layer.update();
  return { pose: costume.pose, held: costume.held, head: costume.head, proportions: costume.proportions, ax: costume.ax };
}
