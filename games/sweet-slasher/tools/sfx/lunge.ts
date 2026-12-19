import {
  bandpass,
  db,
  define,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  perc,
  reverb,
  saturate,
  saw,
  seconds,
  sweep,
} from "murmur-audio";

// a lurcher or stalker lunging: a short, ragged, throaty rasp
export default define({
  name: "lunge",
  description: "A harsh snarling rasp.",
  duration: seconds(0.22),
  params: {
    seed: param.seed(21),
  },

  render: () => {
    const throat = saw(sweep(hz(210), hz(85), ms(160)))
      .through(saturate({ drive: db(14) }))
      .through(bandpass(hz(900), { resonance: 1.2 }));
    const rasp = noise()
      .through(bandpass(sweep(hz(1600), hz(700), ms(160)), { resonance: 2 }))
      .gain(db(-2));
    return mix(throat, rasp)
      .shape(perc({ attack: ms(4), decay: ms(190) }))
      .through(lowpass(hz(4500)))
      .gain(db(-8))
      .through(reverb({ size: 0.3, decay: seconds(0.35), damping: 0.6, mix: 0.14 }));
  },
});
