// antennare (#20, statikit's evolution), 96x96, three-quarters on, crouched low on long folded hind
// legs: a lanky hare with a big round head, a blunt cream muzzle and a large dark eye, the same dune-grey
// fur standing on end in soft tufts. both ears rise from the crown: the near one has grown into a tall
// steel lattice mast with a light at the top; the far one is a broad leaf with a pale inside that rises,
// then folds sharply back at a creased joint where no ear should bend, its tip hanging behind its head.
const { P, RAMPS: R } = require("./palette.cjs");
const { fur, pale, steel, tuft, leafShapes, leafInner, bead, crackle, palePatch, eye } = require("./statikit.cjs");
const S = 96;
const O = R.outline[0];

/** the mast: two rails narrowing to the top, the lit one on the left, braced with alternating diagonals */
function mast(b, x0, y0, x1, y1, w0, w1, panels) {
  const at = (t, s) => [x0 + (x1 - x0) * t + s * (w0 + (w1 - w0) * t), y0 + (y1 - y0) * t];
  const line = (a, c, col) => {
    const n = Math.max(1, Math.round(Math.max(Math.abs(c[0] - a[0]), Math.abs(c[1] - a[1]))));
    for (let k = 0; k <= n; k++) b.pset(Math.round(a[0] + ((c[0] - a[0]) * k) / n), Math.round(a[1] + ((c[1] - a[1]) * k) / n), col);
  };
  for (let i = 0; i < panels; i++) {
    const t0 = i / panels;
    const t1 = (i + 1) / panels;
    line(at(t0, i % 2 ? 1 : -1), at(t1, i % 2 ? -1 : 1), steel[1]);
    if (i % 2 === 0) line(at(t0, -1), at(t0, 1), steel[1]);
  }
  line(at(0, -1), at(1, -1), steel[2]);
  line(at(0, 1), at(1, 1), steel[0]);
  line(at(1, -1), at(1, 1), steel[2]);
}

/** the crease at the fold: a hard dark line across the ear */
function crease(b, x0, y0, x1, y1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let k = 0; k <= n; k++) b.pset(Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), fur[0]);
}

function front() {
  const b = new P.Buf(S, S);
  // the folded ear's hanging half, behind everything: from the fold down behind its head
  P.solid(b, [P.cap(55, 38, 63, 50, 3.6, 1.6)], fur.slice(0, 4), { k: 1.2 });
  // the far ear's rising half: a broad leaf up from the crown to the fold, its pale inside towards us
  P.solid(b, leafShapes(43, 55, 55, 38, 4), fur, { k: 1.2 });
  leafInner(b, 43, 55, 55, 38, 4);
  crease(b, 52, 37, 58, 40);
  // a pale puff of a tail
  P.solid(b, [P.ell(80, 69, 4, 4)], fur, { k: 1.2 });
  palePatch(b, 79, 68, 3, 3);
  // the far legs, in shadow behind
  P.solid(b, [P.cap(50, 76, 46, 86, 2.6, 2.2), P.ell(44, 87, 4, 1.6)], fur.slice(0, 3), { k: 1.2 });
  // crouched: the big folded thigh, the body sloping down to the chest, the long hind foot flat on the
  // ground, thin forelegs, and the big round head held low
  P.solid(
    b,
    [
      P.ell(66, 74, 14, 11.5),
      P.cap(64, 72, 46, 72, 10, 9.5),
      P.cap(78, 86, 54, 87, 3.2, 2.6),
      P.cap(41, 76, 36, 86, 3, 2.4),
      P.ell(32, 87, 4.5, 1.8),
      P.cap(46, 72, 40, 66, 7.5, 7.5),
      P.ell(36, 61, 12, 10),
      P.ell(26, 66, 6.5, 5.5),
      tuft(45, 68, Math.PI * 0.15, 3.5),
      tuft(41, 72, Math.PI * 0.45, 3),
      tuft(36, 73, Math.PI * 0.55, 3),
      tuft(73, 63, -Math.PI * 0.35, 3),
      tuft(79, 70, 0, 3),
      tuft(31, 51, -Math.PI * 0.7, 2.5, 1.8),
    ],
    fur,
    { k: 1.3 },
  );
  // the cream muzzle, throat and belly
  palePatch(b, 25, 67, 6, 4.2);
  palePatch(b, 40, 73, 4, 5);
  palePatch(b, 54, 81, 8, 1.6);
  eye(b, 32, 59, 3.6, 4.4);
  // a nose on the blunt end of the muzzle, and a split lip
  b.pset(20, 64, fur[0]);
  b.pset(21, 64, fur[0]);
  b.pset(20, 65, fur[1]);
  b.pset(21, 66, fur[1]);
  b.pset(21, 67, fur[1]);
  b.pset(22, 68, fur[1]);
  // the near ear: a short fur sheath at the crown, then the steel mast, its light at the top
  P.solid(b, [P.cap(37, 55, 38, 49, 4, 3.2)], fur, { k: 1.2 });
  mast(b, 38, 50, 43, 31, 3, 0.8, 4);
  bead(b, 43, 29, 1.8);
  crackle(b, [[46, 29], [48, 31], [49, 28], [52, 29]]);
  crackle(b, [[65, 51], [67, 50], [66, 53], [68, 54]]);
  return P.selout(b, fur[1], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: haunches, the back, the big round head; the mast rising off the left of the
  // crown, and on the right the broad ear rising beside it, then folded back towards us, its pale
  // inside showing on the hanging half
  P.solid(
    b,
    [
      P.ell(32, 54, 17, 11),
      P.ell(15, 57, 7.5, 6),
      P.ell(49, 57, 7.5, 6),
      P.ell(32, 37, 13, 10.5),
      tuft(19, 38, Math.PI * 0.95, 4),
      tuft(20, 43, Math.PI * 0.8, 3.5),
      tuft(45, 38, Math.PI * 0.05, 4),
      tuft(44, 43, Math.PI * 0.2, 3.5),
    ],
    fur,
    { k: 1.3 },
  );
  palePatch(b, 32, 58, 4, 3.5);
  // the ear's rising half, its furry back to us
  P.solid(b, leafShapes(36, 30, 42, 12, 4), fur, { k: 1.2 });
  // the hanging half, folded back over the crown, its pale inside up
  P.solid(b, [P.cap(43, 12, 47, 26, 3.4, 1.4)], fur, { k: 1.2 });
  leafInner(b, 43, 11, 47, 27, 3.4);
  crease(b, 39, 12, 46, 11);
  // the mast
  P.solid(b, [P.cap(27, 30, 26, 22, 4, 3.2)], fur, { k: 1.2 });
  mast(b, 26, 23, 23, 5, 3, 0.8, 4);
  bead(b, 23, 3, 1.8);
  crackle(b, [[19, 3], [17, 5], [16, 2], [13, 3]]);
  return P.selout(b, fur[1], O);
}

module.exports = { antennare: front(), antennareBack: back() };
