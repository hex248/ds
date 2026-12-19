import { db, define, hz, lowpass, mix, ms, param, perc, reverb, seconds, square, triangle } from "murmur-audio";

// a level gained: a bouncy major arpeggio up an octave and a half, ringing out
export default define({
  name: "levelup",
  description: "A rising chiptune arpeggio for a level up.",
  duration: seconds(0.85),
  params: {
    seed: param.seed(5),
  },

  render: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    const step = 70;
    const note = (pitch: number, i: number) => {
      const last = i === notes.length - 1;
      const decay = ms(last ? 420 : 160);
      return mix(
        square(hz(pitch), { width: 0.25 }).gain(db(-6)),
        triangle(hz(pitch * 2)).gain(db(-12)),
        triangle(hz(pitch / 2)).gain(db(-10)),
      )
        .shape(perc({ attack: ms(1), decay }))
        .at(ms(i * step));
    };
    return mix(...notes.map(note))
      .through(lowpass(hz(7000)))
      .gain(db(-8))
      .through(reverb({ size: 0.45, decay: seconds(0.6), damping: 0.5, mix: 0.18 }));
  },
});
