import { bandpass, db, define, envelope, hz, lowpass, mix, ms, noise, param, seconds, sine, sweep } from "murmur-audio";

// a stalker vanishing (or pip's teeth flying): a hiss sucked inwards that cuts off dead
export default define({
  name: "blink",
  description: "A reversed, sucked-in hiss.",
  duration: seconds(0.22),
  params: {
    seed: param.seed(23),
  },

  render: () => {
    const inhale = envelope(
      [
        [ms(0), 0],
        [ms(120), 0.35],
        [ms(185), 1],
        [ms(200), 0],
      ],
      { curve: "exponential" },
    );
    const hiss = noise()
      .through(bandpass(sweep(hz(700), hz(4200), ms(195)), { resonance: 2.5 }))
      .shape(inhale);
    const pull = sine(sweep(hz(140), hz(420), ms(195)))
      .shape(inhale)
      .gain(db(-8));
    return mix(hiss, pull)
      .through(lowpass(hz(6000)))
      .gain(db(-6));
  },
});
