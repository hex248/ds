import { db, define, hz, lowpass, mix, ms, param, perc, reverb, seconds, square, triangle } from "murmur-audio";

// a run beginning: a quick bright run up the scale into a ringing top note
export default define({
  name: "start",
  description: "A sparkling rising run to start a game.",
  duration: seconds(0.6),
  params: {
    seed: param.seed(9),
  },

  render: () => {
    const notes = [783.99, 1046.5, 1318.5, 1567.98, 2093];
    const note = (pitch: number, i: number) => {
      const last = i === notes.length - 1;
      return mix(triangle(hz(pitch)), square(hz(pitch), { width: 0.125 }).gain(db(-12)))
        .shape(perc({ attack: ms(1), decay: ms(last ? 320 : 110) }))
        .at(ms(i * 45));
    };
    return mix(...notes.map(note))
      .through(lowpass(hz(7500)))
      .gain(db(-8))
      .through(reverb({ size: 0.4, decay: seconds(0.5), damping: 0.5, mix: 0.16 }));
  },
});
