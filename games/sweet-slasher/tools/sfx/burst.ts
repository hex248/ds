import {
  bandpass,
  db,
  define,
  highpass,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  perc,
  perSecond,
  type ScatterEvent,
  scatter,
  seconds,
  square,
  sweep,
} from "murmur-audio";

// pop rocks going off: a fizzing crackle of tiny pops over a quick falling zap
export default define({
  name: "burst",
  description: "A crackle of tiny candy pops.",
  duration: seconds(0.24),
  params: {
    seed: param.seed(12),
  },

  render: () => {
    const crackle = (event: ScatterEvent) =>
      noise()
        .through(bandpass(hz(event.random.range(1800, 6500) * event.pitch), { resonance: 2 }))
        .shape(perc({ attack: ms(0.3), decay: ms(event.random.range(3, 9)) }));
    const pops = scatter(crackle, { rate: perSecond(220), vary: { pitch: 0.2, gain: 0.7, pan: 0.6 }, length: ms(25) })
      .through(highpass(hz(1200)))
      .shape(perc({ attack: ms(1), decay: ms(200) }))
      .gain(db(6));
    const zap = square(sweep(hz(1800), hz(500), ms(70)), { width: 0.5 })
      .through(lowpass(hz(4500)))
      .shape(perc({ attack: ms(0.5), decay: ms(60) }))
      .gain(db(-12));
    return mix(pops, zap).gain(db(-8));
  },
});
