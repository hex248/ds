import { bandpass, db, define, envelope, hz, lowpass, mix, ms, noise, param, pink, reverb, saturate, seconds, sweep } from "murmur-audio";

// the arm of wisps sweeping its lane: a long roaring rush of flame
export default define({
  name: "sweep",
  description: "A rushing whoosh of flame.",
  duration: seconds(0.8),
  params: {
    seed: param.seed(12),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(80), 1],
        [ms(600), 0],
      ],
      { curve: "linear" },
    );
    const rush = pink()
      .through(bandpass(sweep(hz(2400), hz(400), ms(560)), { resonance: 1.3 }))
      .shape(swell);
    const crackle = noise()
      .through(bandpass(hz(3500), { resonance: 2 }))
      .through(saturate({ drive: db(10) }))
      .shape(swell)
      .gain(db(-14));
    return mix(rush, crackle)
      .through(lowpass(hz(5000)))
      .gain(db(-4))
      .through(reverb({ size: 0.5, decay: seconds(0.5), damping: 0.6, mix: 0.18 }));
  },
});
