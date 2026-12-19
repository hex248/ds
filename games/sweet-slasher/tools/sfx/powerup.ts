import { db, define, hz, lowpass, mix, ms, param, perc, reverb, seconds, sine, square, triangle } from "murmur-audio";

// a pickup grabbed: a sparkling flick up the scale with a shimmer on top
export default define({
  name: "powerup",
  description: "A sparkly pickup flourish.",
  duration: seconds(0.45),
  params: {
    seed: param.seed(13),
  },

  render: () => {
    const notes = [1046.5, 1318.5, 1568, 2093];
    const note = (pitch: number, i: number) => {
      const last = i === notes.length - 1;
      return mix(triangle(hz(pitch)), square(hz(pitch), { width: 0.25 }).gain(db(-10)))
        .shape(perc({ attack: ms(1), decay: ms(last ? 260 : 90) }))
        .at(ms(i * 45));
    };
    // a quick high trill over the last note
    const shimmer = mix(
      ...[0, 1, 2, 3].map((i) =>
        sine(hz(i % 2 ? 4186 : 3136))
          .shape(perc({ attack: ms(0.8), decay: ms(40) }))
          .at(ms(140 + i * 30)),
      ),
    ).gain(db(-14));
    return mix(...notes.map(note), shimmer)
      .through(lowpass(hz(8000)))
      .gain(db(-8))
      .through(reverb({ size: 0.35, decay: seconds(0.4), damping: 0.5, mix: 0.14 }));
  },
});
