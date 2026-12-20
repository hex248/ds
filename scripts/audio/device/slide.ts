import {
  bandpass,
  brown,
  db,
  define,
  envelope,
  hz,
  mix,
  ms,
  noise,
  param,
  perc,
  perSecond,
  type ScatterEvent,
  scatter,
  seconds,
} from "murmur-audio";
import { tape } from "./tape";

// a cartridge sliding along the slot's rails: plastic rubbing on plastic, with the faint
// tick of its edges catching. it lasts the slide (0.5 s), quickest in the middle.
export default define({
  name: "slide",
  description: "A small plastic card sliding along rails.",
  duration: seconds(0.6),
  params: {
    seed: param.seed(12),
  },

  render: () => {
    const travel = envelope(
      [
        [ms(0), 0],
        [ms(120), 0.8],
        [ms(260), 1],
        [ms(440), 0.5],
        [ms(500), 0],
      ],
      { curve: "linear" },
    );
    const rub = noise()
      .through(bandpass(hz(1500), { resonance: 1.4 }))
      .gain(db(-4));
    const body = brown()
      .through(bandpass(hz(400), { resonance: 0.8 }))
      .gain(db(-2));
    const edge = (event: ScatterEvent) =>
      noise()
        .through(bandpass(hz(event.random.range(1800, 3000) * event.pitch), { resonance: 2 }))
        .shape(perc({ attack: ms(0.5), decay: ms(event.random.range(3, 8)) }));
    const ticks = scatter(edge, { rate: perSecond(40), vary: { pitch: 0.2, gain: 0.8 }, length: ms(30) }).gain(db(-8));
    return tape(mix(rub, body, ticks).shape(travel).gain(db(4)));
  },
});
