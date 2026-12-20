import { db, define, hz, lowpass, mix, ms, noise, bandpass, param, perc, reverb, saw, seconds, sine, sweep } from "murmur-audio";

// walking into his own line: a soft thud and two plucked strings clashing
export default define({
  name: "bump",
  description: "A thud and a jarring clash of strings.",
  duration: seconds(0.9),
  params: {
    seed: param.seed(6),
  },

  render: () => {
    const thud = sine(sweep(hz(160), hz(55), ms(160))).shape(perc({ attack: ms(1), decay: ms(240) }));
    const knock = noise()
      .through(bandpass(hz(900), { resonance: 1 }))
      .shape(perc({ attack: ms(0.5), decay: ms(40) }))
      .gain(db(-6));
    const string = (pitch: number) =>
      saw(hz(pitch))
        .through(lowpass(sweep(hz(2400), hz(400), ms(300))))
        .shape(perc({ attack: ms(1), decay: ms(500) }));
    return mix(thud, knock, mix(string(233.08), string(246.94)).gain(db(-6)).at(ms(20)))
      .gain(db(-6))
      .through(reverb({ size: 0.5, decay: seconds(0.6), damping: 0.6, mix: 0.2 }));
  },
});
