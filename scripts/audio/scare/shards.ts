import {
  db,
  define,
  envelope,
  hz,
  ms,
  param,
  perSecond,
  reverb,
  type ScatterEvent,
  scatter,
  seconds,
  strike,
} from "murmur-audio";

// the broken handheld's pieces drifting apart: a sparse tinkle of plastic and
// glass, thinning out into silence
export default define({
  name: "shards",
  description: "Small pieces of plastic and glass settling, thinning to nothing.",
  duration: seconds(1.8),
  params: {
    seed: param.seed(3),
  },

  render: () => {
    const tink = (event: ScatterEvent) =>
      strike({
        frequency: hz(event.random.range(1800, 5200) * event.pitch),
        material: event.random.next() < 0.6 ? "glass" : "wood",
        hardness: 0.9,
        ring: 0.4,
      });
    const thinning = envelope(
      [
        [ms(0), 1],
        [seconds(1.6), 0],
      ],
      { curve: "linear" },
    );
    return scatter(tink, { rate: perSecond(14), vary: { pitch: 0.3, gain: 0.8, pan: 1 }, length: ms(400) })
      .shape(thinning)
      .gain(db(4))
      .through(reverb({ size: 0.6, decay: seconds(1.4), mix: 0.3 }));
  },
});
