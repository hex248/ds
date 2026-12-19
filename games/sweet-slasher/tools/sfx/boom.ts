import {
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
  sweep,
} from "murmur-audio";

// a fizz bomb (or the sweet tooth's stomp) going off: a gritty crack over a deep, crunchy thump
export default define({
  name: "boom",
  description: "A short, punchy explosion.",
  duration: seconds(0.5),
  params: {
    seed: param.seed(15),
  },

  render: () => {
    const crack = noise()
      .through(lowpass(hz(4000)))
      .shape(perc({ attack: ms(0.5), decay: ms(110) }))
      .through(saturate({ drive: db(14) }))
      .gain(db(-1));
    // saturated so the thump still reads on small speakers
    const thump = sine(sweep(hz(180), hz(55), ms(280)))
      .shape(perc({ attack: ms(1.5), decay: ms(420) }))
      .through(saturate({ drive: db(10) }))
      .gain(db(-4));
    const rumble = brown()
      .through(lowpass(sweep(hz(2500), hz(300), ms(400))))
      .shape(perc({ attack: ms(3), decay: ms(380) }))
      .gain(db(-2));
    const room = reverb({ size: 0.5, decay: seconds(0.6), damping: 0.6, mix: 0.15 });
    return {
      crack: crack.through(room),
      thump,
      rumble: rumble.through(room),
    };
  },
});
