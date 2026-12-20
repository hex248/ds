import { type Duration, type Frequency, highpass, hz, impulse, mix, ms, noise, perc, resonate } from "murmur-audio";

/**
 * A hard plastic click: a sharp, bright transient over a few quick resonances of the part
 * that's struck. Short decays keep it snappy; long ones turn it into a knock or a plop.
 * `frequency` sets how big the part sounds (higher is smaller), `decay` how long it rings.
 */
export function plastic(frequency: Frequency, decay: Duration = ms(18)) {
  const snap = noise()
    .through(highpass(hz(2500)))
    .shape(perc({ attack: ms(0.1), decay: ms(2.5) }));
  const body = impulse().through(
    resonate({
      frequency,
      modes: [
        { ratio: 1, decay, gain: 1 },
        { ratio: 1.73, decay: decay.times(0.7), gain: 0.7 },
        { ratio: 2.91, decay: decay.times(0.45), gain: 0.5 },
      ],
    }),
  );
  return mix(snap, body.gain(0.6));
}
