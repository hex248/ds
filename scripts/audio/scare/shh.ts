import {
  bandpass,
  db,
  define,
  drift,
  envelope,
  highpass,
  hz,
  lowpass,
  mix,
  ms,
  noise,
  param,
  reverb,
  saturate,
  seconds,
} from "murmur-audio";

// a whispered "shhh", close to the ear and a little off to one side.
//
// modelled on recordings of people saying it (wikimedia commons: en-uk-shh,
// lingua libre's eng shh): the hiss of air past the tongue, shaped by the
// mouth in front of it into two bands, about 2.2 khz and 5 khz, with a dip
// between them and next to nothing below 1.5 khz, which is what tells a
// mouth from wind. it comes from one place (mono), holds steady, and stops
// when the breath does.
export default define({
  name: "shh",
  description: "A close, whispered shush, as a person says it.",
  duration: seconds(1.6),
  params: {
    seed: param.seed(2),
  },

  render: () => {
    const breath = envelope(
      [
        [ms(0), 0],
        [ms(60), 0.35],
        [ms(150), 0.95],
        [ms(500), 1],
        [ms(1050), 0.85],
        [ms(1200), 0],
      ],
      { curve: "linear" },
    );
    // a steady stream of air, with only the small unsteadiness of a real breath
    const air = noise()
      .shape(breath)
      .gain(drift(0.88, 1, { period: ms(140) }));
    // the mouth's two resonances; they barely move, as the lips hold still
    const low = air.through(bandpass(drift(hz(2100), hz(2350), { period: ms(400) }), { resonance: 3.2 }));
    const high = air.through(bandpass(drift(hz(4600), hz(5100), { period: ms(500) }), { resonance: 2.4 })).gain(db(-2));
    return mix(low, high)
      .through(highpass(hz(1850), { resonance: 0.8 }))
      .through(highpass(hz(1850), { resonance: 0.8 }))
      .through(lowpass(hz(5900), { resonance: 0.8 }))
      .through(lowpass(hz(5900), { resonance: 0.8 }))
      .through(saturate({ drive: db(2), mix: 0.3 }))
      .gain(db(-6))
      .pan(-0.25)
      .through(reverb({ size: 0.1, decay: seconds(0.4), mix: 0.08 }));
  },
});
