import { db, define, hz, lowpass, mix, ms, param, perc, reverb, saw, seconds, sweep, triangle } from "murmur-audio";

// a wisp joining the line: one koto-like pluck on d4. the game plays it faster for higher notes,
// climbing the night's pentatonic scale as the line grows
export default define({
  name: "pluck",
  description: "A soft koto pluck.",
  duration: seconds(1.1),
  params: {
    seed: param.seed(2),
  },

  render: () => {
    const pitch = 293.66;
    const string = mix(
      saw(hz(pitch)).through(lowpass(sweep(hz(3200), hz(500), ms(260)))),
      triangle(hz(pitch)).gain(db(-2)),
      triangle(hz(pitch * 2.003)).gain(db(-14)),
    ).shape(perc({ attack: ms(1), decay: ms(700) }));
    return string.gain(db(-8)).through(reverb({ size: 0.55, decay: seconds(0.8), damping: 0.5, mix: 0.22 }));
  },
});
