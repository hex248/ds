import { db, define, envelope, hz, lowpass, mix, ms, param, perc, reverb, saw, seconds, sine, triangle } from "murmur-audio";

// the sun coming up: a slow warm swell of d major, with bells breaking over it
export default define({
  name: "dawn",
  description: "A slow warm major swell with bells.",
  duration: seconds(3.4),
  params: {
    seed: param.seed(20),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(1400), 1],
        [ms(2200), 0.8],
        [ms(3200), 0],
      ],
      { curve: "linear" },
    );
    const pad = mix(...[146.83, 220, 293.66, 369.99].map((p) => mix(saw(hz(p)), saw(hz(p * 1.004)))))
      .through(lowpass(hz(1400)))
      .shape(swell)
      .gain(db(-10));
    const bell = (pitch: number, i: number) =>
      mix(triangle(hz(pitch)), sine(hz(pitch * 3)).gain(db(-16)))
        .shape(perc({ attack: ms(2), decay: ms(1400) }))
        .at(ms(900 + i * 180));
    return mix(pad, ...[587.33, 739.99, 880, 1174.7].map(bell))
      .gain(db(-8))
      .through(reverb({ size: 0.8, decay: seconds(1.4), damping: 0.5, mix: 0.3 }));
  },
});
