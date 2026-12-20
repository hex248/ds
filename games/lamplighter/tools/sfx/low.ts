import { db, define, hz, lowpass, mix, ms, param, perc, seconds, triangle } from "murmur-audio";

// the oil running low: two soft low knocks, like a lamp's base on wood
export default define({
  name: "low",
  description: "Two soft low knocks.",
  duration: seconds(0.45),
  params: {
    seed: param.seed(21),
  },

  render: () => {
    const knock = triangle(hz(220)).shape(perc({ attack: ms(1), decay: ms(120) }));
    return mix(knock, knock.at(ms(180)))
      .through(lowpass(hz(2000)))
      .gain(db(-8));
  },
});
