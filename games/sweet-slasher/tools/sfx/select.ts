import { db, define, hz, lowpass, mix, ms, param, perc, seconds, sine, square } from "murmur-audio";

// a menu choice: the smallest clean chip blip
export default define({
  name: "select",
  description: "A tiny UI blip.",
  duration: seconds(0.05),
  params: {
    seed: param.seed(8),
  },

  render: () => {
    const blip = square(hz(1760), { width: 0.25 })
      .through(lowpass(hz(6000)))
      .shape(perc({ attack: ms(0.6), decay: ms(40) }));
    const tick = sine(hz(3520))
      .shape(perc({ attack: ms(0.5), decay: ms(12) }))
      .gain(db(-10));
    return mix(blip, tick).gain(db(-8));
  },
});
