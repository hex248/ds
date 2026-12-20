import { bandpass, brown, db, define, hz, lowpass, mix, ms, noise, param, perc, reverb, saturate, seconds, sine, sweep } from "murmur-audio";

// caught by the boss: a burst of flame and a heavy thump
export default define({
  name: "hurt",
  description: "A burst of flame and a heavy thump.",
  duration: seconds(0.8),
  params: {
    seed: param.seed(19),
  },

  render: () => {
    const burst = noise()
      .through(bandpass(sweep(hz(2500), hz(600), ms(300)), { resonance: 1 }))
      .through(saturate({ drive: db(8) }))
      .shape(perc({ attack: ms(1), decay: ms(300) }));
    const thump = sine(sweep(hz(180), hz(50), ms(220))).shape(perc({ attack: ms(1), decay: ms(380) }));
    const body = brown()
      .through(lowpass(hz(900)))
      .shape(perc({ attack: ms(2), decay: ms(260) }))
      .gain(db(-4));
    return mix(burst.gain(db(-6)), thump, body)
      .gain(db(-6))
      .through(reverb({ size: 0.45, decay: seconds(0.5), damping: 0.6, mix: 0.18 }));
  },
});
