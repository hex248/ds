// sluicefang (#38, lampreel's evolution), 96x96, three-quarters on: a long heavy grey sea serpent, the
// same dark back and pale belly, thrown into a big loop in front of it before the body runs back and
// out to the right, the old soft fin along its tail. its head is long and heavy now, reared up at the
// left and turned on you, and it carries the lamprey's sucker as its mouth, two long fangs grown down
// from the rim. behind the head a hood of gill flaps sweeps back along the neck: big ragged ribbed
// flaps of thin dark red flesh, darker at the roots, the light showing through their edges. its eyes
// are small and flat and set into its head, and they have no lids: a pale silvery green with a
// pinprick pupil, shining the way an animal's do in the dark. green poison spots run down its flank.
const { P, RAMPS: R, snap } = require("./palette.cjs");
const { eelGrey, along, tube, fin } = require("./glasseel.cjs");
const { belly, hide, sucker, blit } = require("./lampreel.cjs");
const S = 96;
const O = R.outline[0];

const pale = belly.slice(1);
const gill = P.hueRamp(3, { hue: 6, shift: 14, sat: 0.36, satDrop: 0.15, light: [0.16, 0.46] }).map(snap);
const shine = [snap(P.col(P.hsl(110, 0.3, 0.5))), snap(P.col(P.hsl(130, 0.22, 0.8)))];
const tooth = R.bone[4];

/** merge depth maps: whatever is nearest wins */
function merge(a, b) {
  return a.map((q, i) => (!q ? b[i] : !b[i] ? q : b[i].z > q.z ? b[i] : q));
}

/** where one stretch of body lies over another, a dark seam on the far one so the coils separate */
function seams(b, map) {
  const out = [];
  for (let y = 1; y < b.h - 1; y++)
    for (let x = 1; x < b.w - 1; x++) {
      const q = map[y * b.w + x];
      if (!q) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const o = map[(y + dy) * b.w + x + dx];
        if (o && o.z - q.z > 4 && (o.part !== q.part || Math.abs(o.t - q.t) > 0.08)) {
          out.push([x, y]);
          break;
        }
      }
    }
  for (const [x, y] of out) b.pset(x, y, eelGrey[0]);
}

/** poison spots in a row down its flank, where that stretch of body faces us */
function spots(b, map, pts, { t0, t1, n, off = 0.15 }) {
  for (let k = 0; k < n; k++) {
    const t = t0 + ((t1 - t0) * k) / (n - 1);
    const [x, y, , r] = along(pts, t);
    const [ax, ay] = along(pts, t - 0.003);
    const [bx, by] = along(pts, t + 0.003);
    const tl = Math.hypot(bx - ax, by - ay) || 1;
    const gx = Math.floor(x + ((by - ay) / tl) * off * r), gy = Math.floor(y - ((bx - ax) / tl) * off * r);
    const q = map[gy * b.w + gx];
    if (!q || q.part || Math.abs(q.t - t) > 0.04) continue;
    b.pset(gx, gy, shine[1]);
    if (r > 5) {
      b.pset(gx + 1, gy, shine[0]);
      b.pset(gx, gy + 1, shine[0]);
    }
  }
}

/**
 * one gill flap: a thin ragged blade of flesh from its root at (x0, y0) along `ang`, curling by
 * `bend` as it goes, fanned with ribs from the root. dark at the root, the light coming through
 * towards its edge; `dim` darkens the far ones.
 */
function flap(dst, { x0, y0, ang, len, wid, bend = 0, ribs = 4, seed = 1, dim = 0 }) {
  const rng = P.rng(seed);
  const b = new P.Buf(dst.w, dst.h);
  const rag = Array.from({ length: 8 }, () => rng());
  for (let s = 0; s <= len; s += 0.25) {
    const k = s / len;
    const a = ang + bend * k;
    let cx = x0, cy = y0;
    // walk the curved spine out to s
    for (let u = 0; u < s; u += 0.5) {
      cx += Math.cos(ang + bend * (u / len)) * 0.5;
      cy += Math.sin(ang + bend * (u / len)) * 0.5;
    }
    const vx = -Math.sin(a), vy = Math.cos(a);
    const ragged = 1 - 0.28 * rag[Math.floor(k * 7.99)] * k;
    const w = wid * (0.25 + 0.75 * Math.sin(Math.PI * Math.min(0.999, k ** 0.75))) * (1 - k ** 4) * ragged;
    for (let e = -w; e <= w; e += 0.25) {
      const x = Math.floor(cx + vx * e), y = Math.floor(cy + vy * e);
      const f = (e / Math.max(w, 0.5) + 1) / 2;
      const rib = k > 0.12 && Math.abs(((f * ribs) % 1) - 0.5) < 0.09;
      const lit = (vx * -0.65 + vy * -0.76) * (e / Math.max(w, 0.5));
      let i = k < 0.22 ? 0 : 1;
      if (w - Math.abs(e) < 1.1 && k > 0.15) i = 2;
      else if (lit > 0.45 && k > 0.3) i = 2;
      if (rib) i = Math.max(0, i - 1);
      b.pset(x, y, gill[Math.max(0, i - dim)]);
    }
  }
  // a dark edge along its shadowed sides, so the layered flaps part from one another
  for (let y = 1; y < b.h - 1; y++)
    for (let x = 1; x < b.w - 1; x++) {
      if (b.get(x, y) >>> 24) dst.pset(x, y, b.get(x, y));
      else if (b.get(x - 1, y) >>> 24 || b.get(x, y - 1) >>> 24) dst.pset(x, y, eelGrey[0]);
    }
}

/** a small flat lidless eye set into the head: silvery green, a pinprick pupil, a hard glint */
function eye(b, ex, ey, rx, ry) {
  for (let y = Math.floor(ey - ry - 1); y <= ey + ry + 1; y++)
    for (let x = Math.floor(ex - rx - 1); x <= ex + rx + 1; x++) {
      const d = Math.hypot((x + 0.5 - ex) / rx, (y + 0.5 - ey) / ry);
      if (d > 1.45) continue;
      b.pset(x, y, d > 1 ? eelGrey[0] : y + 0.5 > ey + ry * 0.3 ? shine[0] : shine[1]);
    }
  b.pset(Math.floor(ex), Math.floor(ey), O);
  b.pset(Math.floor(ex) - 1, Math.floor(ey - ry * 0.6), tooth);
}

/** the fangs, long and pale, hanging from the sucker's rim */
function fangs(b, list) {
  for (const [x, y, len, lean] of list)
    for (let k = 0; k < len; k++) {
      const xx = Math.round(x + lean * k), yy = y + k;
      b.pset(xx, yy, tooth);
      if (k < len - 2) b.pset(xx + 1, yy, pale[1]);
      else if (k === len - 2) b.pset(xx + 1, yy, eelGrey[2]);
    }
}

/** the body and head as depth maps, the head marked as a part of its own */
function bodyAndHead(w, h, body, headPts) {
  const hm = tube(w, h, headPts).map((q) => q && { ...q, part: 1 });
  return { body: tube(w, h, body), head: hm };
}

function front() {
  const b = new P.Buf(S, S);
  // the head: snout down front left towards us, back of the skull up to the right
  const headPts = [
    [17, 54, 30, 5.6],
    [22, 50, 26, 7.4],
    [29, 47, 22, 8.4],
    [36, 47, 18, 8],
  ];
  // the body: down from behind the head into a big loop on the ground in front, round and back
  // behind the neck, then out to the right and away to the tail
  const pts = [
    [36, 48, 16, 7.6],
    [41, 56, 16, 7.8],
    [40, 64, 18, 8.4],
    [32, 74, 20, 8.8],
    [30, 83, 22, 8.8],
    [42, 88, 24, 8.6],
    [57, 87, 20, 8.4],
    [62, 78, 10, 8],
    [54, 70, 0, 7.6],
    [44, 68, -6, 7.4],
    [52, 63, -12, 7],
    [66, 64, -10, 6.4],
    [77, 69, -8, 5.6],
    [85, 76, -6, 4.6],
    [91, 80, -4, 3.4],
    [95, 76, -4, 2],
    [95, 70, -4, 1],
  ];
  const finInk = new P.Buf(S, S);
  fin(finInk, pts, { from: 0.55, belly: 0.82, fh: (t) => 0.8 + (t - 0.55) * 9, cols: [eelGrey[1], eelGrey[1], eelGrey[3]] });
  blit(b, finInk);
  // the far side of the hood, behind everything
  flap(b, { x0: 37, y0: 43, ang: -0.3, len: 28, wid: 5.6, bend: 0.45, ribs: 5, seed: 3, dim: 1 });
  flap(b, { x0: 40, y0: 49, ang: 0.15, len: 30, wid: 5.6, bend: 0.3, ribs: 5, seed: 4, dim: 1 });
  const { body, head } = bodyAndHead(S, S, pts, headPts);
  const map = merge(body, head);
  blit(b, hide(body, S, S, { pale }));
  seams(b, body);
  spots(b, body, pts, { t0: 0.16, t1: 0.84, n: 18, off: 0.35 });
  // the near side of the hood, layered and swept back along the neck, then the head over its roots
  flap(b, { x0: 34, y0: 44, ang: -0.12, len: 31, wid: 6.6, bend: 0.35, ribs: 7, seed: 7 });
  flap(b, { x0: 36, y0: 51, ang: 0.5, len: 25, wid: 6.2, bend: 0.2, ribs: 6, seed: 9 });
  flap(b, { x0: 33, y0: 56, ang: 1.15, len: 16, wid: 4.6, bend: 0.1, ribs: 4, seed: 11 });
  blit(b, hide(head, S, S, { pale, under: -0.55 }));
  seams(b, map);
  // the sucker on the end of its snout, turned towards us, and the fangs off its lower rim
  sucker(b, 16, 55, 5.4, 7.2, { rings: 1, rot: 0.35, flesh: gill, teeth: [pale[1], tooth] });
  fangs(b, [[12, 61, 8, -0.15], [19, 62, 7, 0.05]]);
  // the eyes, set into the sides of the head behind the snout
  eye(b, 25.5, 45.5, 1.8, 1.4);
  eye(b, 33.5, 43, 1.3, 1.2);
  return P.selout(b, eelGrey[2], O);
}

function back() {
  const b = new P.Buf(64, 64);
  // from behind and above: the long head pointing away up the screen, the hood of flaps sweeping
  // back towards us on both sides of the neck, the eyes shining at the sides of the head, and the
  // body dropping into its coil below
  const headPts = [
    [32, 9, -12, 5],
    [32, 14, -6, 7.6],
    [32, 20, -1, 9.4],
    [32, 25, 2, 8.4]
  ];
  const pts = [[32, 22, 0, 7.6], [30, 32, 4, 8.4], [33, 40, 6, 8.6]];
  const cx = 32, cy = 52, Rx = 21, tilt = 0.36;
  for (let k = 0; k <= 16; k++) {
    const th = (0.6 + (k / 16) * 1.55) * Math.PI;
    const rr = Rx * (1 - (k / 16) * 0.12);
    pts.push([cx + Math.cos(th) * rr, cy + Math.sin(th) * rr * tilt + 3, Math.sin(th) * rr, 8.6 - (k / 16) * 3]);
  }
  pts.push([54, 56, 6, 4.4], [59, 49, 4, 2.6], [58, 42, 2, 1.2]);
  const finInk = new P.Buf(64, 64);
  fin(finInk, pts, { from: 0.62, belly: 0.84, fh: (t) => 0.5 + (t - 0.62) * 8, cols: [eelGrey[1], eelGrey[1], eelGrey[3]] });
  blit(b, finInk);
  const { body, head } = bodyAndHead(64, 64, pts, headPts);
  blit(b, hide(body, 64, 64, { pale, under: -2 }));
  seams(b, body);
  spots(b, body, pts, { t0: 0.04, t1: 0.8, n: 16, off: 0.4 });
  spots(b, body, pts, { t0: 0.04, t1: 0.3, n: 6, off: -0.4 });
  // the hood, swept back and out on both sides, the upper ones first
  flap(b, { x0: 27, y0: 14, ang: Math.PI + 0.25, len: 18, wid: 5.4, bend: -0.8, ribs: 5, seed: 3, dim: 1 });
  flap(b, { x0: 37, y0: 14, ang: -0.25, len: 18, wid: 5.4, bend: 0.8, ribs: 5, seed: 4, dim: 1 });
  flap(b, { x0: 27, y0: 19, ang: Math.PI - 0.25, len: 24, wid: 7, bend: -0.6, ribs: 6, seed: 7 });
  flap(b, { x0: 37, y0: 19, ang: 0.2, len: 23, wid: 7, bend: 0.6, ribs: 6, seed: 9 });
  flap(b, { x0: 28, y0: 24, ang: Math.PI - 0.85, len: 15, wid: 4.6, bend: -0.4, seed: 11 });
  flap(b, { x0: 36, y0: 24, ang: 0.85, len: 15, wid: 4.6, bend: 0.4, seed: 12 });
  // the sucker's rim and its fangs' tips, just showing past the snout
  sucker(b, 32, 6, 6, 3.6, { rings: 1, flesh: gill, teeth: [pale[1], tooth] });
  blit(b, hide(head, 64, 64, { pale, under: -2 }));
  // the eyes at the sides of the head, still shining from behind
  eye(b, 23, 17.5, 1.2, 1.6);
  eye(b, 41, 17.5, 1.2, 1.6);
  return P.selout(b, eelGrey[2], O);
}

module.exports = { sluicefang: front(), sluicefangBack: back() };
