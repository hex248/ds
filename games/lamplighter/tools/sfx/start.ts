import { db, define, hz, lowpass, mix, ms, param, perc, reverb, saw, seconds, sweep, triangle } from "murmur-audio";

// a night beginning: three plucks climbing the scale into a ringing fourth
export default define({
  name: "start",
  description: "Rising koto plucks to start a run.",
  duration: seconds(1.2),
  params: {
    seed: param.seed(7),
  },

  render: () => {
    const notes = [293.66, 349.23, 440, 587.33];
    const pluck = (pitch: number, i: number) =>
      mix(saw(hz(pitch)).through(lowpass(sweep(hz(3000), hz(500), ms(220)))), triangle(hz(pitch)).gain(db(-2)))
        .shape(perc({ attack: ms(1), decay: ms(i === notes.length - 1 ? 800 : 300) }))
        .at(ms(i * 90));
    return mix(...notes.map(pluck))
      .gain(db(-9))
      .through(reverb({ size: 0.55, decay: seconds(0.8), damping: 0.5, mix: 0.22 }));
  },
});
