import {
  bandpass,
  brown,
  db,
  define,
  highpass,
  hz,
  lowpass,
  ms,
  noise,
  param,
  perc,
  perSecond,
  reverb,
  type ScatterEvent,
  saturate,
  scatter,
  seconds,
  sine,
  sweep,
} from "murmur-audio";

// the lid slammed shut by a hand from behind: a hard plastic crack over a deep
// thump, with the case splintering in the first instant
export default define({
  name: "slam",
  description: "A handheld's lid slammed shut so hard it cracks.",
  duration: seconds(0.9),
  params: {
    seed: param.seed(7),
  },

  render: () => {
    const crack = noise()
      .through(bandpass(hz(2200), { resonance: 0.8 }))
      .shape(perc({ attack: ms(0.4), decay: ms(45) }))
      .through(saturate({ drive: db(14) }))
      .gain(db(9));

    const thump = sine(sweep(hz(90), hz(38), ms(250)))
      .shape(perc({ attack: ms(2), decay: ms(500) }))
      .through(saturate({ drive: db(6) }))
      .gain(db(2));

    const body = brown()
      .through(lowpass(hz(500)))
      .shape(perc({ attack: ms(3), decay: ms(300) }))
      .gain(db(4));

    // splinters: short, hard plastic snaps right after the hit
    const snap = (event: ScatterEvent) =>
      noise()
        .through(highpass(hz(event.random.range(1500, 4000) * event.pitch)))
        .shape(perc({ attack: ms(0.3), decay: ms(event.random.range(4, 14)) }));
    const splinters = scatter(snap, { rate: perSecond(60), vary: { pitch: 0.3, gain: 0.7, pan: 0.6 }, length: ms(40) })
      .shape(perc({ attack: ms(1), decay: ms(220) }))
      .gain(db(-4));

    const room = reverb({ size: 0.4, decay: seconds(0.9), damping: 0.6, mix: 0.2 });
    return {
      crack: crack.through(room),
      thump,
      body: body.through(room),
      splinters: splinters.through(room),
    };
  },
});
