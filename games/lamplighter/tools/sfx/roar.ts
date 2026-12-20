import { bandpass, custom, db, define, envelope, highpass, hz, lowpass, mix, ms, param, pink, reverb, saturate, saw, seconds } from "murmur-audio";

// the boss waking: not a beast's roar but a vast flame breathing, with a choir of souls inside it
export default define({
  name: "roar",
  description: "A vast flame breathing with many voices in it.",
  duration: seconds(2.6),
  params: {
    seed: param.seed(10),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(400), 1],
        [ms(1400), 0.8],
        [ms(2400), 0],
      ],
      { curve: "linear" },
    );
    const voice = (base: number, wobble: number) =>
      saw(
        custom((ctx) => base * (1 + 0.03 * Math.sin(ctx.time * 2 * Math.PI * wobble)) * (1 - ctx.time * 0.08), {
          unit: "hz",
        }),
      );
    const choir = mix(voice(98, 5.3), voice(116.5, 4.1), voice(146.8, 6.2), voice(155.6, 3.7))
      .through(bandpass(hz(700), { resonance: 1.5 }))
      .through(saturate({ drive: db(8) }));
    const flame = pink().through(lowpass(hz(1800))).gain(db(2));
    return mix(choir, flame)
      .shape(swell)
      .through(highpass(hz(50)))
      .gain(db(-10))
      .through(reverb({ size: 0.85, decay: seconds(1.4), damping: 0.6, mix: 0.3 }));
  },
});
