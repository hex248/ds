import { bandpass, brown, db, define, drift, envelope, hz, mix, ms, noise, param, reverb, seconds } from "murmur-audio";

// a long bony hand reaching out from behind: a slow dry creak, like old
// joints and stiff cloth
export default define({
  name: "creak",
  description: "Old joints and stiff cloth, creaking slowly.",
  duration: seconds(1.2),
  params: {
    seed: param.seed(5),
  },

  render: () => {
    const swell = envelope(
      [
        [ms(0), 0],
        [ms(300), 1],
        [ms(800), 0.6],
        [ms(1100), 0],
      ],
      { curve: "linear" },
    );
    // a grinding creak: noise through a narrow, wandering band
    const joint = noise()
      .through(bandpass(drift(hz(250), hz(700), { period: seconds(0.25) }), { resonance: 9 }))
      .shape(swell)
      .gain(db(9));
    const cloth = brown()
      .through(bandpass(hz(1200), { resonance: 0.7 }))
      .shape(swell)
      .gain(db(-10));
    return mix(joint, cloth).through(reverb({ size: 0.3, mix: 0.15 }));
  },
});
