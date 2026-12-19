import { db, define, hz, lowpass, mix, ms, param, perc, seconds, square, triangle } from "murmur-audio";

// a sugar gem collected: one bright two-step blip; the game pitches it up as a streak climbs
export default define({
  name: "gem",
  description: "A tiny bright pickup blip.",
  duration: seconds(0.1),
  params: {
    seed: param.seed(4),
  },

  render: () => {
    const note = (pitch: number, decay: number) =>
      mix(square(hz(pitch), { width: 0.25 }).gain(db(-6)), triangle(hz(pitch * 2)).gain(db(-10)))
        .through(lowpass(hz(7000)))
        .shape(perc({ attack: ms(0.6), decay: ms(decay) }));
    return mix(note(1568, 45), note(2093, 70).at(ms(32))).gain(db(-6));
  },
});
