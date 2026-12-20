import { db, define, hz, lowpass, mix, ms, param, perc, reverb, seconds, sine, triangle } from "murmur-audio";

// the souls going home: the line's chord resolves, a rolled d major over a soft temple bowl
export default define({
  name: "cash",
  description: "A resolving rolled chord and a bowl.",
  duration: seconds(2.2),
  params: {
    seed: param.seed(3),
  },

  render: () => {
    const notes = [293.66, 440, 587.33, 739.99, 880];
    const bell = (pitch: number, i: number) =>
      mix(triangle(hz(pitch)), sine(hz(pitch * 3.01)).gain(db(-16)))
        .shape(perc({ attack: ms(2), decay: ms(1300) }))
        .at(ms(i * 55));
    const bowl = mix(sine(hz(146.83)), sine(hz(146.83 * 2.76)).gain(db(-10)), sine(hz(146.83 * 5.4)).gain(db(-18))).shape(
      perc({ attack: ms(3), decay: ms(1800) }),
    );
    return mix(...notes.map(bell), bowl.gain(db(-4)))
      .through(lowpass(hz(6000)))
      .gain(db(-10))
      .through(reverb({ size: 0.7, decay: seconds(1.2), damping: 0.5, mix: 0.28 }));
  },
});
