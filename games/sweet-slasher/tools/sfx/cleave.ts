import {
  bandpass,
  db,
  define,
  envelope,
  hz,
  lowpass,
  ms,
  noise,
  param,
  perc,
  reverb,
  saturate,
  seconds,
  sine,
  strike,
  sweep,
} from "murmur-audio";

// the butcher's cleaver (or pip's scythe): a heavy whoosh, then a meaty chop with a ring of steel
export default define({
  name: "cleave",
  description: "A heavy blade swing and chop.",
  duration: seconds(0.65),
  params: {
    seed: param.seed(26),
  },

  render: () => {
    const swing = envelope(
      [
        [ms(0), 0],
        [ms(150), 1],
        [ms(175), 0],
      ],
      { curve: "exponential" },
    );
    const whoosh = noise()
      .through(bandpass(sweep(hz(400), hz(2200), ms(175)), { resonance: 1.8 }))
      .shape(swing)
      .gain(db(-6));
    const chop = noise()
      .through(bandpass(hz(1300), { resonance: 0.9 }))
      .shape(perc({ start: ms(170), attack: ms(0.5), decay: ms(70) }))
      .through(saturate({ drive: db(12) }))
      .gain(db(-2));
    const meat = sine(sweep(hz(150), hz(55), ms(120)))
      .shape(perc({ attack: ms(1), decay: ms(200) }))
      .through(saturate({ drive: db(8) }))
      .at(ms(170))
      .gain(db(-4));
    const steel = strike({ frequency: hz(1250), material: "metal", hardness: 0.8, ring: 0.25 })
      .through(lowpass(hz(6000)))
      .at(ms(170))
      .gain(db(-12));
    const room = reverb({ size: 0.35, decay: seconds(0.4), damping: 0.6, mix: 0.15 });
    return {
      whoosh,
      chop: chop.through(room),
      meat,
      steel: steel.through(room),
    };
  },
});
