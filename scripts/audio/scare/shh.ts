import {
  bandpass,
  db,
  define,
  drift,
  envelope,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  reverb,
  seconds,
} from "murmur-audio";

// a whispered "shhh", close to the ear and a little off to one side, worn
// thin like old tape, its tail dissolving into hiss
export default define({
  name: "shh",
  description: "A close, whispered shush, tape-worn, trailing into hiss.",
  duration: seconds(2.2),
  params: {
    seed: param.seed(2),
  },

  render: () => {
    const breath = envelope(
      [
        [ms(0), 0],
        [ms(120), 0.8],
        [ms(400), 1],
        [ms(1300), 0.7],
        [ms(1700), 0],
      ],
      { curve: "linear" },
    );
    // the "sh": hiss focused around a few kilohertz, wavering as the lips move
    const sh = noise({ stereo: true })
      .through(bandpass(drift(hz(2600), hz(3600), { period: ms(300) }), { resonance: 1.4 }))
      .through(lowpass(hz(6500)))
      .shape(breath)
      .gain(db(-6));
    // a little lower breath underneath
    const throat = noise()
      .through(bandpass(hz(900), { resonance: 0.9 }))
      .shape(breath)
      .gain(db(-14));
    const tail = noise({ stereo: true })
      .through(lowpass(hz(3000)))
      .shape(
        envelope(
          [
            [ms(1300), 0],
            [ms(1700), 0.25],
            [ms(2200), 0],
          ],
          { curve: "linear" },
        ),
      )
      .gain(db(-14));
    return mix(sh, throat, tail)
      .pan(-0.25)
      .through(reverb({ size: 0.2, mix: 0.12 }));
  },
});
