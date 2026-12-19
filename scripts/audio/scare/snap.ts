import { db, define, highpass, hz, mix, ms, noise, param, perc, reverb, seconds, strike } from "murmur-audio";

// a piece of the handheld clicking back into place: a crisp plastic snap.
// the site plays it a step higher for each piece, so a repair rises like a scale.
export default define({
  name: "snap",
  description: "A crisp plastic click, a part snapping home.",
  duration: seconds(0.5),
  params: {
    seed: param.seed(4),
  },

  render: () => {
    const click = strike({ frequency: hz(1400), material: "wood", hardness: 1, ring: 0.5 });
    const tick = noise()
      .through(highpass(hz(4000)))
      .shape(perc({ attack: ms(0.3), decay: ms(6) }))
      .gain(db(-6));
    return mix(click, tick)
      .gain(db(9))
      .through(reverb({ size: 0.2, mix: 0.1 }));
  },
});
