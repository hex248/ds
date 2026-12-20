import { bandpass, brown, db, define, hz, lowpass, mix, ms, noise, param, perc, reverb, seconds, sine, sweep } from "murmur-audio";

// an ember landing: a dull thump and a hiss of sparks
export default define({
  name: "ember",
  description: "A thump and a hiss of sparks.",
  duration: seconds(0.5),
  params: {
    seed: param.seed(13),
  },

  render: () => {
    const thump = sine(sweep(hz(140), hz(50), ms(120))).shape(perc({ attack: ms(1), decay: ms(180) }));
    const hiss = noise()
      .through(bandpass(hz(4200), { resonance: 1 }))
      .shape(perc({ attack: ms(2), decay: ms(260) }))
      .gain(db(-10));
    const body = brown()
      .through(lowpass(hz(700)))
      .shape(perc({ attack: ms(1), decay: ms(120) }))
      .gain(db(-6));
    return mix(thump, hiss, body)
      .gain(db(-6))
      .through(reverb({ size: 0.4, decay: seconds(0.4), damping: 0.6, mix: 0.15 }));
  },
});
