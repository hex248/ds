import {
  bandpass,
  db,
  define,
  drift,
  envelope,
  hz,
  lfo,
  lowpass,
  mix,
  param,
  pink,
  reverb,
  saw,
  seconds,
  sine,
} from "murmur-audio";

// what fills the quiet once the fanfare's gone sour: it starts under "sweet
// dreams" and builds while the hand creeps over the lid, until the slam cuts
// it dead (about 6.6 s in). a slow beating low end, a grinding cluster that
// opens up as it swells, a thin whine creeping in late, and something like
// breath, close by.
export default define({
  name: "dread",
  description: "A low, building dread that swells until it's cut off.",
  duration: seconds(10),
  params: {
    seed: param.seed(23),
  },

  render: () => {
    const swell = envelope(
      [
        [seconds(0), 0],
        [seconds(2.5), 0.45],
        [seconds(6.6), 1],
        [seconds(8.5), 1],
        [seconds(10), 0],
      ],
      { curve: "linear" },
    );
    const late = envelope(
      [
        [seconds(0), 0],
        [seconds(3.5), 0],
        [seconds(6.6), 1],
        [seconds(10), 0],
      ],
      { curve: "linear" },
    );
    // two low tones a couple of hertz apart, pulsing slowly against each other
    const sub = mix(sine(hz(41.2)), sine(hz(43.1)).gain(0.9)).gain(db(-10));
    // a minor second, grinding, its filter opening as the dread builds
    const cluster = mix(saw(hz(98)), saw(hz(103.8)).gain(0.8), saw(hz(196.4)).gain(0.5), saw(hz(207.2)).gain(0.4))
      .through(
        lowpass(
          envelope(
            [
              [seconds(0), hz(250)],
              [seconds(6.6), hz(1400)],
            ],
            { curve: "exponential" },
          ),
          { resonance: 1.3 },
        ),
      )
      .gain(db(-3));
    // a thin, wavering whine, high up, only near the end
    const whine = sine(drift(hz(1236), hz(1252), { period: seconds(0.7) }))
      .shape(late)
      .gain(db(-26));
    // slow, heavy breaths
    const breath = pink({ stereo: true })
      .through(bandpass(hz(420), { resonance: 1.2 }))
      .gain(lfo(hz(0.32), { min: 0.1, max: 1 }))
      .gain(db(-6));
    return mix(sub, cluster, whine, breath)
      .shape(swell)
      .gain(db(-14))
      .through(reverb({ size: 0.7, decay: seconds(2.5), mix: 0.3 }));
  },
});
