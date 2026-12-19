import { brown, db, define, drift, envelope, hz, lowpass, mix, param, reverb, saw, seconds, sine } from "murmur-audio";

// what hangs in the air while the face stares: a low, slowly beating drone
// that swells, then sinks away as it drifts back into the dark
export default define({
  name: "drone",
  description: "A low, uneasy drone that swells and fades.",
  duration: seconds(9),
  params: {
    seed: param.seed(11),
  },

  render: () => {
    const swell = envelope(
      [
        [seconds(0), 0],
        [seconds(2), 1],
        [seconds(5.5), 0.9],
        [seconds(9), 0],
      ],
      { curve: "linear" },
    );
    // two low tones a few hertz apart beat against each other, with a tritone above
    const low = mix(sine(hz(55)), sine(hz(57.3)).gain(0.8), sine(hz(77.8)).gain(0.35));
    const grit = saw(hz(55.4))
      .through(lowpass(drift(hz(120), hz(320), { period: seconds(2) })))
      .gain(db(-14));
    const air = brown({ stereo: true })
      .through(lowpass(hz(400)))
      .gain(db(-12));
    return mix(low, grit, air)
      .shape(swell)
      .gain(db(-19))
      .through(reverb({ size: 0.8, decay: seconds(3), mix: 0.35 }));
  },
});
