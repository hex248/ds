import { db, define, envelope, hz, lowpass, mix, ms, noise, param, perc, seconds, sine, triangle } from "murmur-audio";

// a macaron landing: a soft, squashy little boing
export default define({
  name: "hop",
  description: "A soft cartoon landing boing.",
  duration: seconds(0.15),
  params: {
    seed: param.seed(16),
  },

  render: () => {
    // the pitch squashes down on impact and springs part way back
    const pitch = envelope(
      [
        [ms(0), hz(440)],
        [ms(35), hz(210)],
        [ms(110), hz(300)],
      ],
      { curve: "exponential" },
    );
    const boing = mix(sine(pitch), triangle(pitch.scale(2)).gain(db(-12))).shape(
      perc({ attack: ms(1), decay: ms(140) }),
    );
    const thud = noise()
      .through(lowpass(hz(700)))
      .shape(perc({ attack: ms(0.8), decay: ms(25) }))
      .gain(db(-6));
    return mix(boing, thud).gain(db(-6));
  },
});
