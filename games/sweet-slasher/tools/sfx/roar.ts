import {
  bandpass,
  custom,
  db,
  define,
  envelope,
  highpass,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  reverb,
  saturate,
  saw,
  seconds,
  square,
} from "murmur-audio";

// the sweet tooth (or butcher) roaring: a long, low, grinding bellow through a huge throat
export default define({
  name: "roar",
  description: "A monstrous, grinding roar.",
  duration: seconds(1.7),
  params: {
    seed: param.seed(25),
  },

  render: () => {
    // it heaves up, then sags, with a rough flutter in the throat
    const pitch = custom(
      (ctx) => {
        const t = ctx.time;
        const contour = t < 0.25 ? 70 + t * 120 : 100 - (t - 0.25) * 32;
        return contour * (1 + 0.06 * Math.sin(t * 2 * Math.PI * 27) + 0.03 * Math.sin(t * 2 * Math.PI * 11));
      },
      { unit: "hz" },
    );
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(160), 1],
        [ms(700), 0.85],
        [ms(1300), 0],
      ],
      { curve: "linear" },
    );
    const growl = mix(saw(pitch), square(pitch.scale(0.5), { width: 0.4 }).gain(db(-4))).through(
      saturate({ drive: db(16) }),
    );
    const breath = noise()
      .through(lowpass(hz(2500)))
      .gain(db(-6));
    // a big open mouth: formants that keep it audible on a small speaker
    const mouth = mix(growl, breath);
    const voice = mix(
      mouth.through(bandpass(hz(600), { resonance: 2.5 })),
      mouth.through(bandpass(hz(1150), { resonance: 3 })).gain(db(-1)),
      mouth.through(bandpass(hz(2300), { resonance: 3 })).gain(db(-8)),
      mouth.through(lowpass(hz(220))).gain(db(-12)),
    )
      .shape(swell)
      .through(saturate({ drive: db(6) }));
    return voice
      .through(highpass(hz(60)))
      .through(lowpass(hz(4500)))
      .gain(db(-8))
      .through(reverb({ size: 0.75, decay: seconds(0.9), damping: 0.6, mix: 0.25 }));
  },
});
