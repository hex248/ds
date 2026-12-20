import { bandpass, db, define, envelope, hz, lowpass, mix, ms, param, perc, pink, reverb, seconds, sine, sweep, triangle } from "murmur-audio";

// a line delivered into a lit lantern: the light flies up at the boss, a rising rush into a bright chime
export default define({
  name: "strike",
  description: "A rising rush into a bright chime.",
  duration: seconds(1.3),
  params: {
    seed: param.seed(17),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(250), 1],
        [ms(320), 0],
      ],
      { curve: "linear" },
    );
    const rush = pink()
      .through(bandpass(sweep(hz(500), hz(3000), ms(300)), { resonance: 1.5 }))
      .shape(swell);
    const chime = (pitch: number, i: number) =>
      mix(triangle(hz(pitch)), sine(hz(pitch * 2.98)).gain(db(-14)))
        .shape(perc({ attack: ms(1), decay: ms(800) }))
        .at(ms(260 + i * 30));
    return mix(rush.gain(db(-4)), chime(880, 0), chime(1318.5, 1), chime(1760, 2))
      .through(lowpass(hz(7000)))
      .gain(db(-8))
      .through(reverb({ size: 0.6, decay: seconds(0.8), damping: 0.5, mix: 0.25 }));
  },
});
