// a cloaked figure: a deep hood with nothing but shadow in it, a short cape over the shoulders and a
// heavy robe to the ground, ragged at the hem. 16x32: front, back and side, standing and two steps,
// in which only the robe's foot moves. digits are the cloak's ramp, dark to light.
const { P, RAMPS: R } = require("./palette.cjs");

const COLOURS = { o: R.outline[0], n: R.night[0], 0: R.cloak[0], 1: R.cloak[1], 2: R.cloak[2], 3: R.cloak[3], 4: R.cloak[4], t: R.bone[0] };
const rows = (text) => text.trim().split(/\s+/);

const UPPER = {
  front: rows(`
    ................ ................ ........oo......
    ......oo33o..... .....o3332o..... ....o333221o....
    ...o33221121o... ...o321nnn11o... ...o32nnnnn1o...
    ...o32nnnnn1o... ...o32nnnnn1o... ...o322nnn11o...
    ....o322n21o.... ...oo332211oo... ..o3332222111o..
    .o333222221111o. .o332222211110o. .o322222211110o.
    .oo2222221110oo. .o2oo222110oo0o. .o321oooooo110o.`),
  back: rows(`
    ................ ................ ......oo........
    .....o33oo...... .....o2333o..... ....o333322o....
    ...o33332221o... ...o33322221o... ...o33322211o...
    ...o33222211o... ...o32222111o... ...o322221110o..
    ....o3222110o... ...oo322110oo... ..o3332221111o..
    .o333222221111o. .o332222211110o. .o322222211110o.
    .oo2222221110oo. .o2oo222110oo0o. .o321oooooo110o.`),
  side: rows(`
    ................ ................ ...ooo..........
    ...o32ooo....... ....o3333oo..... ....o333322o....
    ...o33332221o... ...o3332221nno.. ...o333221nnno..
    ...o332221nnno.. ...o322221nnno.. ...o322211nno...
    ....o322211no... ....oo32211o.... ....o3332221o...
    ...o333222211o.. ...o332222110o.. ...o322222110o..
    ...oo2222110oo.. ...o2oo2210o1o.. ...o321oooo10o..`),
};
// the robe from row 21 down: standing, then a step with each foot
const ROBE = {
  front: [
    `.o3221122110ooo. .o3221022111o0o. .o3221022111o0o. .o3221022111o0o. o32221022111100o o32211022t11100o o3221102211t100o o2211o02110o100o .oo1o.oo1oo.oo..`,
    `.o3221122110ooo. .o3221022111o0o. .o3221022111o0o. o322210221110o0o o32211022111100o o32211022t11100o o2211o0221110ooo .oo1o.o21oooo... ..ooo..oo.......`,
    `.o3221122110ooo. .o3221022111o0o. .o3221022111o0o. .o3221022111100o o32221022111100o o32211022t11100o ooo2110221o110oo ...ooo.o21o1oo.. ........oo.ooo..`,
  ],
  back: [
    `.o3222211110ooo. .o3221221110o0o. .o3221221110o0o. .o3221221110o0o. o32221221111100o o32211221111100o o32211221111100o o2211o12110o100o .oo1o.oo1oo.oo..`,
    `.o3222211110ooo. .o3221221110o0o. .o3221221110o0o. o322212211110o0o o32211221111100o o32211221111100o o2211o1221110ooo .oo1o.o21oooo... ..ooo..oo.......`,
    `.o3222211110ooo. .o3221221110o0o. .o3221221110o0o. .o3221221111100o o32221221111100o o32211221111100o ooo2111221o110oo ...ooo.o21o1oo.. ........oo.ooo..`,
  ],
  side: [
    `...o322112110o.. ...o322102110o.. ...o322102110o.. ..o3221022110o.. ..o32210221100o. ..o32210221100o. ..o32110221100o. ..o2110o211o10o. ...oo1o.oo1ooo..`,
    `...o322112110o.. ...o322102110o.. ..o3221022110o.. ..o32210221100o. .o322102211100o. .o322102211100o. o3221102211110oo oo11oo021o1110oo ..oo..ooo.oooo..`,
    `...o322112110o.. ...o322102110o.. ...o322102110o.. ..o3221022110o.. ..o32210221100o. ..o32210221100o. ..o32110221110o. ...o110o21110o.. ....ooo.ooooo...`,
  ],
};

function draw(grid) {
  const b = new P.Buf(16, 32);
  grid.forEach((r, y) => {
    if (r.length !== 16) throw new Error(`cloak row ${y} "${r}" is ${r.length} wide`);
    [...r].forEach((ch, x) => ch !== "." && b.pset(x, y, COLOURS[ch]));
  });
  return b;
}

const cloak = Object.fromEntries(Object.keys(UPPER).map((v) => [v, ROBE[v].map((robe) => draw([...UPPER[v], ...rows(robe)]))]));
module.exports = { cloak };
