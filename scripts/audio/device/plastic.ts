import { type Duration, type Frequency, highpass, hz, impulse, mix, ms, noise, perc, resonate } from "murmur-audio";

/**
 * A hard plastic click: a sharp, bright transient over a few quick resonances of the part
 * that's struck. The transient carries it; the resonances only colour it, and die within a
 * few milliseconds, as any longer turns a click into a knock or a plop. `frequency` sets how
 * big the part sounds (higher is smaller), `decay` how long it rings.
 */
export function plastic(frequency: Frequency, decay: Duration = ms(6)) {
  const snap = noise()
    .through(highpass(hz(3000)))
    .shape(perc({ attack: ms(0.05), decay: ms(1.5) }));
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
  return mix(snap, body.gain(0.35));
}
