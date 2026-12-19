import {
  bandpass,
  brown,
  db,
  define,
  hz,
  lowpass,
  ms,
  noise,
  param,
  perc,
  perSecond,
  reverb,
  type ScatterEvent,
  saturate,
  scatter,
  seconds,
  sine,
  sweep,
} from "murmur-audio";

// hands bursting out of the floor: boards and earth splitting, wet and crunching
export default define({
  name: "hands",
  description: "Something tearing up through the floor.",
  duration: seconds(0.4),
  params: {
    seed: param.seed(24),
  },

  render: () => {
    const rip = noise()
      .through(bandpass(hz(1100), { resonance: 1 }))
      .shape(perc({ attack: ms(1), decay: ms(120) }))
      .through(saturate({ drive: db(12) }))
      .gain(db(-1));
    const earth = brown()
      .through(lowpass(hz(900)))
      .shape(perc({ attack: ms(3), decay: ms(320) }))
      .gain(db(-2));
    const thump = sine(sweep(hz(95), hz(45), ms(180)))
      .shape(perc({ attack: ms(1.5), decay: ms(260) }))
      .through(saturate({ drive: db(8) }))
      .gain(db(-6));
    // splinters and grit thrown up with them
    const grit = (event: ScatterEvent) =>
      noise()
        .through(bandpass(hz(event.random.range(600, 3000) * event.pitch), { resonance: 3 }))
        .shape(perc({ attack: ms(0.4), decay: ms(event.random.range(6, 22)) }));
    const debris = scatter(grit, { rate: perSecond(70), vary: { pitch: 0.3, gain: 0.8, pan: 0.8 }, length: ms(50) })
      .shape(perc({ attack: ms(2), decay: ms(300) }))
      .gain(db(3));
    const room = reverb({ size: 0.4, decay: seconds(0.45), damping: 0.6, mix: 0.18 });
    return {
      rip: rip.through(room),
      earth: earth.through(room),
      thump,
      debris: debris.through(room),
    };
  },
});
