import { bandpass, db, define, hz, lowpass, mix, ms, noise, param, perc, seconds, square, sweep } from "murmur-audio";

// a pellet spat out: a little falling chip "pew" with a puff on the front
export default define({
  name: "shoot",
  description: "A small chiptune pellet shot.",
  duration: seconds(0.08),
  params: {
    seed: param.seed(11),
  },

  render: () => {
    const pew = square(sweep(hz(980), hz(330), ms(60)), { width: 0.5 })
      .through(lowpass(hz(4500)))
      .shape(perc({ attack: ms(0.6), decay: ms(70) }));
    const puff = noise()
      .through(bandpass(hz(2600), { resonance: 1 }))
      .shape(perc({ attack: ms(0.5), decay: ms(8) }))
      .gain(db(-8));
    return mix(pew, puff).gain(db(-10));
  },
});
