import { db, define, hz, lowpass, mix, ms, param, perc, reverb, saw, seconds, square, triangle } from "murmur-audio";

// a cake on its way: two low, slow, ominous notes falling a fourth
export default define({
  name: "warn",
  description: "A two-note low warning.",
  duration: seconds(0.8),
  params: {
    seed: param.seed(27),
  },

  render: () => {
    const note = (pitch: number) =>
      mix(
        square(hz(pitch), { width: 0.5 }).gain(db(-4)),
        saw(hz(pitch * 1.005)).gain(db(-4)),
        triangle(hz(pitch / 2)).gain(db(-4)),
      )
        .through(lowpass(hz(3200)))
        .shape(perc({ attack: ms(3), decay: ms(420) }));
    return mix(note(196), note(146.83).at(ms(300)))
      .gain(db(-8))
      .through(reverb({ size: 0.5, decay: seconds(0.6), damping: 0.6, mix: 0.15 }));
  },
});
