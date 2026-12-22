// the trainers' battle portraits, 64x96: the whole figure, traced from our own 3d figure dressed as
// each of them (tools/figure/dress.js, rendered by trainer.js into build/figure), in their own ramps.
const { P, RAMPS: R, FIGURE, out } = require("./palette.cjs");
const { trace } = require("./trace.cjs");
const fs = require("node:fs");

const LOOKS = {
  // the player, for the dance at the end
  player: { ramps: { boot: [R.shoe[0], R.shoe[1], R.shoe[1]] } },
  birdwatcher: {
    ramps: {
      skin: [R.skin[0], R.skin[1], R.skin[2]],
      shirt: [R.reed[0], R.reed[1], R.reed[2]],
      hat: [R.reed[0], R.reed[1], R.reed[2]],
      jeans: [R.earth[1], R.earth[2], R.earth[3]],
      hair: [R.wood[1], R.wood[2], R.wood[3]],
      boot: [R.wood[0], R.wood[1], R.wood[1]],
    },
  },
  moth_catcher: {
    ramps: {
      shirt: [R.slate[1], R.slate[2], R.slate[3]],
      jeans: [R.earth[1], R.earth[2], R.earth[3]],
      hair: [R.earth[2], R.earth[3], R.earth[4]],
      boot: [R.marsh[0], R.marsh[1], R.marsh[1]],
      gear: [R.earth[1], R.earth[2], R.earth[2]],
      hat: [R.bone[2], R.bone[3], R.bone[3]],
      coat: [R.bone[2], R.bone[3], R.bone[3]],
    },
  },
  rambler: {
    ramps: {
      shirt: [R.water[1], R.water[2], R.water[3]],
      jeans: [R.stone[1], R.stone[2], R.stone[3]],
      hair: [R.stone[2], R.stone[3], R.stone[4]],
      beard: [R.stone[2], R.stone[3], R.stone[4]],
      hat: [R.earth[1], R.earth[2], R.earth[3]],
      coat: [R.earth[1], R.earth[2], R.earth[3]],
      gear: [R.earth[0], R.earth[1], R.earth[2]],
      boot: [R.earth[0], R.earth[1], R.earth[1]],
    },
  },
  lineworker: {
    ramps: {
      coat: [R.lantern[0], R.lantern[1], R.lantern[2]],
      shirt: [R.denim[0], R.denim[1], R.denim[1]],
      jeans: [R.denim[0], R.denim[1], R.denim[1]],
      band: [R.bone[3], R.bone[4], R.bone[4]],
      strap: [R.wood[0], R.wood[1], R.wood[1]],
      hat: [R.lantern[1], R.lantern[2], R.lantern[3]],
      hair: [R.wood[0], R.wood[1], R.wood[2]],
      gear: [R.outline[0], R.denim[0], R.denim[1]],
      boot: [R.wood[0], R.wood[1], R.wood[1]],
    },
  },
  lizzy: {
    ramps: {
      shirt: [R.slate[1], R.slate[2], R.slate[3]],
      jeans: [R.slate[1], R.slate[2], R.slate[3]],
      hair: [R.bone[2], R.bone[3], R.bone[4]],
      gear: [R.outline[0], R.night[1], R.night[1]],
      band: [R.lantern[2], R.lantern[3], R.lantern[4]],
      boot: [R.wood[0], R.wood[1], R.wood[1]],
    },
    brow: R.bone[2],
  },
  edith: {
    ramps: {
      coat: [R.reed[0], R.reed[1], R.reed[2]],
      jeans: [R.earth[1], R.earth[2], R.earth[2]],
      hair: [R.bone[2], R.bone[3], R.bone[4]],
      gear: [R.outline[0], R.outline[0], R.outline[0]],
      band: [R.lantern[0], R.lantern[1], R.lantern[1]],
      jar: [R.bone[2], R.bone[3], R.bone[4]],
      boot: [R.earth[1], R.earth[2], R.earth[2]],
    },
    brow: R.bone[2],
  },
  peat_cutter: {
    ramps: {
      hat: [R.reed[1], R.reed[2], R.reed[3]],
      shirt: [R.bone[2], R.bone[3], R.bone[4]],
      jeans: [R.stone[1], R.stone[2], R.stone[3]],
      band: [R.stone[1], R.stone[2], R.stone[3]],
      hair: [R.hair[0], R.hair[1], R.hair[1]],
      gear: [R.hair[0], R.hair[1], R.hair[1]],
    },
  },
  hedger: {
    ramps: {
      hair: [R.hair[0], R.hair[1], R.hair[2]],
      shirt: [R.marsh[1], R.marsh[2], R.marsh[3]],
      jeans: [R.stone[1], R.stone[2], R.stone[3]],
      band: [R.hair[1], R.hair[2], R.earth[4]],
      jar: [R.stone[2], R.stone[3], R.stone[3]],
      hat: [R.stone[4], R.stone[4], R.stone[4]],
      gear: [R.hair[0], R.hair[1], R.hair[1]],
      boot: [R.stone[1], R.stone[2], R.stone[2]],
    },
  },
  acolyte: {
    ramps: {
      skin: [R.skin[2], R.skin[3], R.skin[3]],
      coat: [R.bone[2], R.bone[3], R.bone[4]],
      hair: [R.slate[1], R.stone[1], R.stone[2]],
      band: [R.earth[1], R.earth[2], R.earth[3]],
      gear: [R.bone[0], R.bone[1], R.bone[2]],
      boot: [R.slate[1], R.stone[1], R.stone[1]],
    },
  },
  gravedigger: {
    ramps: {
      coat: [R.stone[1], R.stone[2], R.stone[3]],
      jeans: [R.stone[1], R.stone[1], R.stone[2]],
      hat: [R.earth[1], R.earth[2], R.earth[3]],
      hair: [R.stone[2], R.stone[3], R.stone[4]],
      beard: [R.stone[3], R.stone[4], R.stone[4]],
      boot: [R.earth[1], R.earth[2], R.earth[3]],
      gear: [R.earth[1], R.earth[2], R.earth[2]],
      strap: [R.stone[2], R.stone[3], R.stone[4]],
      jar: [R.lantern[2], R.lantern[3], R.lantern[4]],
    },
    brow: R.stone[2],
  },
  climber: {
    ramps: {
      skin: [R.skin[0], R.skin[1], R.skin[2]],
      hat: [R.bone[2], R.bone[3], R.bone[4]],
      hair: [R.hair[0], R.hair[1], R.hair[2]],
      shirt: [R.denim[0], R.denim[1], R.denim[2]],
      jeans: [R.stone[1], R.stone[2], R.stone[2]],
      band: [R.bone[2], R.bone[3], R.bone[4]],
      gear: [R.bone[3], R.bone[4], R.bone[4]],
      boot: [R.stone[1], R.stone[1], R.stone[2]],
    },
    brow: R.skin[0],
  },
  fossil_hunter: {
    ramps: {
      hat: [R.bone[2], R.bone[3], R.bone[4]],
      hair: [R.bone[2], R.bone[3], R.bone[4]],
      beard: [R.bone[3], R.bone[4], R.bone[4]],
      shirt: [R.stone[2], R.stone[3], R.stone[3]],
      coat: [R.earth[2], R.earth[3], R.earth[4]],
      jeans: [R.stone[1], R.stone[2], R.stone[2]],
      strap: [R.leather[0], R.leather[1], R.earth[3]],
      gear: [R.leather[0], R.leather[1], R.leather[1]],
      jar: [R.stone[1], R.stone[2], R.stone[3]],
      boot: [R.leather[0], R.leather[1], R.leather[1]],
    },
    brow: R.bone[2],
  },
  deckhand: {
    ramps: {
      skin: [R.skin[0], R.skin[1], R.skin[2]],
      hat: [R.shoe[0], R.lantern[0], R.shoe[1]],
      gear: [R.shoe[0], R.shoe[0], R.lantern[0]],
      hair: [R.hair[0], R.hair[0], R.hair[1]],
      coat: [R.lantern[1], R.lantern[2], R.lantern[3]],
      jeans: [R.lantern[0], R.lantern[1], R.lantern[2]],
      boot: [R.stone[1], R.stone[2], R.stone[2]],
    },
  },
  fisher: {
    ramps: {
      hair: [R.stone[3], R.stone[4], R.stone[5]],
      shirt: [R.water[1], R.water[2], R.water[3]],
      jeans: [R.marsh[0], R.marsh[1], R.marsh[2]],
      gear: [R.marsh[0], R.marsh[1], R.stone[3]],
      band: [R.wood[1], R.wood[2], R.wood[2]],
    },
    brow: R.stone[3],
  },
  beachcomber: {
    ramps: {
      hair: [R.bone[1], R.bone[2], R.bone[3]],
      beard: [R.bone[1], R.bone[2], R.bone[3]],
      coat: [R.earth[1], R.earth[2], R.earth[3]],
      jeans: [R.denim[0], R.denim[1], R.denim[1]],
      gear: [R.stone[2], R.stone[3], R.stone[4]],
      jar: [R.bone[2], R.bone[3], R.bone[3]],
      boot: [R.earth[1], R.earth[1], R.earth[2]],
    },
    brow: R.bone[1],
  },
  willow: {
    ramps: {
      skin: [R.skin[2], R.skin[3], R.skin[3]],
      coat: [R.slate[1], R.stone[1], R.stone[2]],
      hair: [R.hair[0], R.hair[0], R.hair[1]],
      gear: [R.stone[2], R.stone[3], R.stone[4]],
      jar: [R.bone[3], R.bone[4], R.bone[4]],
      band: [R.lantern[2], R.lantern[3], R.lantern[4]],
      boot: [R.slate[1], R.stone[1], R.stone[1]],
    },
  },
  old_gil: {
    ramps: {
      skin: [R.skin[0], R.skin[1], R.skin[2]],
      hat: [R.denim[0], R.denim[1], R.denim[2]],
      shirt: [R.denim[0], R.denim[1], R.denim[2]],
      beard: [R.bone[2], R.bone[3], R.bone[4]],
      hair: [R.bone[2], R.bone[3], R.bone[4]],
      coat: [R.lantern[1], R.lantern[2], R.lantern[3]],
      boot: [R.lantern[1], R.lantern[1], R.lantern[2]],
      strap: [R.wood[0], R.wood[1], R.wood[1]],
      gear: [R.wood[0], R.wood[1], R.wood[1]],
    },
    brow: R.bone[2],
  },
};

function portrait(name, pose) {
  const base = `${FIGURE}/trainer_${name}${pose ? `_${pose}` : ""}`;
  const rays = JSON.parse(fs.readFileSync(`${base}.rays.json`, "utf8"));
  const [img] = trace([{ lit: `${base}.png`, id: `${base}.id.png`, ...rays }], {
    w: 64,
    h: 96,
    smooth: 2,
    blur: { shirt: 2 },
    open: {},
    ramps: { ...LOOKS[name].ramps, eye: LOOKS[name].ramps.skin ?? [R.skin[1], R.skin[2], R.skin[3]] },
  });
  // the face, by hand on landmarks projected from the posed head (the rendered eyeballs only mark
  // the sockets, so they trace as skin): each eye dark and two pixels tall, a brow a pixel above it,
  // and the mouth. only where it's skin, so nothing lands on binoculars or a beard
  const marks = JSON.parse(fs.readFileSync(`${base}.marks.json`, "utf8"));
  const skinRamp = LOOKS[name].ramps.skin ?? [R.skin[1], R.skin[2], R.skin[3]];
  const skin = new Set(skinRamp.map(P.col));
  const at = (k) => [Math.round(marks[k].x - 0.5), Math.round(marks[k].y - 0.5)];
  const paint = (x, y, c) => skin.has(img.get(x, y)) && img.pset(x, y, c);
  const brow = LOOKS[name].brow ?? (LOOKS[name].ramps.hair ?? R.hair)[0];
  for (const k of ["eyeL", "eyeR"]) {
    let [x, y] = at(k);
    // the far eye, against the face's edge, would merge with its outline: a pixel in from it
    if (img.get(x - 1, y) === P.col(R.outline[0])) x += 1;
    paint(x, y, R.outline[0]);
    paint(x, y - 1, R.outline[0]);
    paint(x, y - 3, brow);
    paint(x + (k === "eyeL" ? 1 : -1), y - 3, brow);
  }
  const [mx, my] = at("mouth");
  paint(mx, my, skinRamp[0]);
  paint(mx - 1, my, skinRamp[0]);
  // dancing, he's grinning
  if (pose) {
    // the mark is at the face's edge from this side, so it starts at the first skin in from there
    let x = mx - 3;
    while (x < mx + 6 && !skin.has(img.get(x, my))) x++;
    x++;
    for (const dx of [0, 1, 2]) paint(x + dx, my, R.bone[4]);
    for (const dx of [0, 1, 2]) paint(x + dx, my + 1, R.skin[0]);
    paint(x + 3, my - 1, R.skin[0]);
  }
  return img;
}

const PORTRAITS = Object.fromEntries(Object.keys(LOOKS).filter((name) => name !== "player").map((name) => [name, portrait(name)]));
/** the player's dance, by pose (figure/dance.js) */
const DANCE = Object.fromEntries(["left", "right", "up", "down"].map((pose) => [pose, portrait("player", pose)]));
module.exports = { PORTRAITS, DANCE };

if (require.main === module) {
  const items = [];
  for (const [name, img] of Object.entries(PORTRAITS)) {
    items.push({ buf: img, label: name.toUpperCase(), scale: 4 });
    items.push({ buf: img, label: "1X", scale: 1 });
    console.log(name, "colours:", P.colorCount(img).length);
  }
  // on the foe's pad, as they stand in battle
  const field = new P.Buf(Object.keys(PORTRAITS).length * 70 + 6, 104);
  field.rect(0, 0, field.w, field.h, R.marsh[2]);
  Object.values(PORTRAITS).forEach((img, i) => {
    for (let y = 0; y < 96; y++) for (let x = 0; x < 64; x++) if (img.get(x, y) >>> 24) field.pset(6 + i * 70 + x, 4 + y, img.get(x, y));
  });
  items.push({ buf: field, label: "1X IN THE GRASS", scale: 1 }, { buf: field, label: "2X", scale: 2 });
  P.save(P.sheet(items, { cols: 2, gap: 10 }), out("trainers.png"));
  P.save(P.sheet(Object.entries(DANCE).map(([pose, buf]) => ({ buf, label: pose.toUpperCase(), scale: 4 })), { cols: 4, gap: 10 }), out("dance.png"));
}
