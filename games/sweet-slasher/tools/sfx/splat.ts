import {
  bandpass,
  db,
  define,
  hz,
  lfo,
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

// the nightmare's arrival: every sweet bursting at once, a wet, gloopy explosion with gore raining down
export default define({
  name: "splat",
  description: "A huge, wet, gory burst.",
  duration: seconds(1),
  params: {
    seed: param.seed(19),
  },

  render: () => {
    // a throaty gush that closes down as it goes, wobbling like something thick
    const gush = noise()
      .through(bandpass(sweep(hz(1800), hz(280), ms(500)), { resonance: 2.2 }))
      .gain(lfo(hz(18), { min: 0.45, max: 1 }))
      .shape(perc({ attack: ms(2), decay: ms(650) }))
      .through(saturate({ drive: db(10) }))
      .gain(db(2));
    const thump = sine(sweep(hz(150), hz(50), ms(300)))
      .shape(perc({ attack: ms(1.5), decay: ms(500) }))
      .through(saturate({ drive: db(12) }))
      .gain(db(-4));
    // wet gobbets landing: little falling plops
    const gobbet = (event: ScatterEvent) =>
      sine(sweep(hz(event.random.range(500, 1100) * event.pitch), hz(event.random.range(120, 260)), ms(40)))
        .through(lowpass(hz(2500)))
        .shape(perc({ attack: ms(0.8), decay: ms(event.random.range(25, 70)) }));
    const gobbets = scatter(gobbet, { rate: perSecond(24), vary: { pitch: 0.3, gain: 0.7, pan: 1 }, length: ms(120) })
      .shape(perc({ start: ms(60), attack: ms(40), decay: ms(800) }))
      .gain(db(2));
    const space = reverb({ size: 0.7, decay: seconds(1.1), damping: 0.55, mix: 0.28 });
    return {
      gush: gush.through(space),
      thump,
      gobbets: gobbets.through(space),
    };
  },
});
