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
  reverb,
  saturate,
  seconds,
  sine,
  square,
  sweep,
} from "murmur-audio";

// pip's death: one heavy, crunching impact with a glitchy collapse under it; the game-over jingle follows
export default define({
  name: "crash",
  description: "A heavy, final impact.",
  duration: seconds(0.55),
  params: {
    seed: param.seed(7),
  },

  render: () => {
    const crack = noise()
      .through(bandpass(hz(1800), { resonance: 0.8 }))
      .shape(perc({ attack: ms(0.4), decay: ms(70) }))
      .through(saturate({ drive: db(12) }))
      .gain(db(4));
    const thump = sine(sweep(hz(190), hz(60), ms(220)))
      .shape(perc({ attack: ms(1), decay: ms(380) }))
      .through(saturate({ drive: db(8) }));
    const body = brown()
      .through(lowpass(hz(1200)))
      .shape(perc({ attack: ms(2), decay: ms(300) }))
      .gain(db(3));
    // a chip voice crumpling: a falling, crushed pulse
    const collapse = square(sweep(hz(520), hz(55), ms(380)), { width: 0.3 })
      .through(saturate({ drive: db(10) }))
      .through(lowpass(hz(2400)))
      .shape(perc({ attack: ms(2), decay: ms(420) }))
      .gain(db(-6));
    const room = reverb({ size: 0.35, decay: seconds(0.5), damping: 0.6, mix: 0.16 });
    return {
      crack: crack.gain(db(-6)).through(room),
      thump: thump.gain(db(-6)),
      body: body.gain(db(-6)).through(room),
      collapse: collapse.gain(db(-6)).through(room),
    };
  },
});
