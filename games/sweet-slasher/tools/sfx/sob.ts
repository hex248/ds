import {
  bandpass,
  custom,
  db,
  define,
  envelope,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  reverb,
  saw,
  seconds,
  triangle,
} from "murmur-audio";

// pip crying: a catching hiccup, then a long, wavering whimper falling away
export default define({
  name: "sob",
  description: "A small character sobbing.",
  duration: seconds(1.6),
  params: {
    seed: param.seed(20),
  },

  render: () => {
    // the hiccup sits high and short; the wail starts there and sinks, trembling
    const pitch = custom(
      (ctx) => {
        const t = ctx.time;
        const base = t < 0.2 ? 600 - t * 250 : 590 - (t - 0.2) * 230;
        const tremble = 1 + 0.035 * Math.sin(t * 2 * Math.PI * 6.5) * Math.min(1, t * 2);
        return base * tremble;
      },
      { unit: "hz" },
    );
    const breath = envelope(
      [
        [ms(0), 0],
        [ms(25), 0.8],
        [ms(150), 0.6],
        [ms(190), 0],
        [ms(250), 0],
        [ms(320), 1],
        [ms(700), 0.75],
        [ms(1100), 0],
      ],
      { curve: "linear" },
    );
    // a voice: a buzz through two vowel-ish formants, softened with a plain tone
    const buzz = saw(pitch);
    const voice = mix(
      buzz.through(bandpass(hz(850), { resonance: 3 })),
      buzz.through(bandpass(hz(1350), { resonance: 4 })).gain(db(-4)),
      triangle(pitch).gain(db(-4)),
    ).shape(breath);
    const air = noise()
      .through(bandpass(hz(2400), { resonance: 1.5 }))
      .shape(breath)
      .gain(db(-20));
    return mix(voice, air)
      .through(lowpass(hz(5000)))
      .gain(db(-6))
      .through(reverb({ size: 0.4, decay: seconds(0.7), damping: 0.6, mix: 0.18 }));
  },
});
