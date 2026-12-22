// the soundtrack's instruments, as the songs mix them: sparse, nothing in a hurry. a worn music box,
// drones, static, and things a long way off. they're made in ../voices.ts.
const set = {
  box: { wave: "sine", gain: 0.62, pan: 0.2, delay: 0.34 },
  toll: { wave: "sine", gain: 0.5, pan: -0.35 },
  drone: { wave: "sine", gain: 0.36, pan: 0 },
  breath: { wave: "sine", gain: 0.4, pan: -0.25, delay: 0.3 },
  whale: { wave: "sine", gain: 0.62, pan: 0.1, delay: 0.4 },
  murmur: { wave: "sine", gain: 0.24, pan: 0.15 },
  pluck: { wave: "sine", gain: 0.6, pan: -0.1 },
  static: { wave: "noise", gain: 0.2, pan: 0.45 },
  crackle: { wave: "noise", gain: 0.24, pan: -0.45 },
  tick: { wave: "metal", gain: 0.26, pan: 0.3 },
  heart: { wave: "sine", gain: 0.85, pan: 0 },
  reed: { wave: "saw", gain: 0.3, pan: -0.2 },
  hum: { wave: "saw", gain: 0.2, pan: 0 },
  surf: { wave: "noise", gain: 0.3, pan: -0.15 },
  wind: { wave: "noise", gain: 0.3, pan: 0.1 },
  knock: { wave: "sine", gain: 0.45, pan: 0.25 },
  drum: { wave: "sine", gain: 0.75, pan: 0 },
} as const;
export const pick = <K extends keyof typeof set>(...names: K[]) =>
  Object.fromEntries(names.map((n) => [n, { ...set[n] }]));
