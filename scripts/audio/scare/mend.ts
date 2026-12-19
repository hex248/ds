import { db, define, hz, mix, ms, param, perc, reverb, seconds, sine } from "murmur-audio";

// the handheld whole again: a soft, warm chord that blooms and fades, with one
// note sitting just slightly flat
export default define({
  name: "mend",
  description: "A soft chord as something broken is made whole, one note a touch flat.",
  duration: seconds(2.0),
  params: {
    seed: param.seed(1),
  },

  render: () => {
    const note = (freq: number, at: number) =>
      mix(sine(hz(freq)), sine(hz(freq * 2)).gain(0.2))
        .shape(perc({ attack: ms(30), decay: seconds(2) }))
        .at(ms(at));
    // c major, rolled upward; the top e a few cents low
    return mix(note(261.6, 0), note(329.6, 60), note(392, 120), note(523.3, 180), note(657.2, 240))
      .gain(db(-16))
      .through(reverb({ size: 0.6, decay: seconds(2), mix: 0.3 }));
  },
});
