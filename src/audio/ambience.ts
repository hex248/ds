import { TRACKING_PASS_SECONDS, TRACKING_WIDTH, trackingStrength } from "../scene/tracking";

/**
 * The tape deck around the game: a looping hum that sags as the tracking
 * band passes, and a thump for flashes, plus the one-off sounds of the
 * ending (see scare.ts), and the handheld's own sounds as it moves. The clips
 * are synthesised by scripts/audio (bun run build:audio).
 *
 * The hum is the bed, which ducks under the game's own sound while it plays.
 */

const audioUrl = (name: string) => `${import.meta.env.BASE_URL}audio/${name}.mp3`;

/** The hum clip repeats exactly over 1 s to 5 s; the padding absorbs MP3 encoder delay. */
const HUM = { url: audioUrl("hum"), loopStart: 1, loopEnd: 5, volume: 0.22 };
const THUMP = { url: audioUrl("thump"), volume: 0.5 };
/** Seconds the hum takes to fade in after the enter gate. */
const HUM_FADE_IN = 3;
/** Share of the bed's level left while a game plays. */
const DUCKED_LEVEL = 0.3;
/** Time constant of ducking and unducking, in seconds. */
const DUCK_TIME = 0.4;
/** How far the hum sags in pitch as the tracking band passes, in cents. */
const TRACKING_DIP_CENTS = -35;
/** Points in the pitch sag's curve. */
const DIP_STEPS = 32;
/** The ending's sounds, rendered with murmur (scripts/audio/scare). */
export type Effect = "dread" | "slam" | "shards" | "creak" | "drone" | "shh" | "snap" | "mend" | "whoosh";
const EFFECTS: Effect[] = ["dread", "slam", "shards", "creak", "drone", "shh", "snap", "mend", "whoosh"];
/**
 * The handheld's own sounds as it moves (scripts/audio/device), each at its level: the
 * cartridge's flight, slide, seating click and eject pop, the turn, the lid's hinge and its
 * snap shut, and the shelf's hover tick. The clips are levelled alike, so these set the mix.
 */
const DEVICE_SOUNDS = {
  swish: 0.25,
  slide: 0.35,
  click: 0.55,
  spin: 0.35,
  hinge: 0.35,
  shut: 0.6,
  pop: 0.5,
  tick: 0.18,
};
export type DeviceSound = keyof typeof DEVICE_SOUNDS;
/** Seconds the dread takes to fall silent when it's cut: dead, but without a click. */
const CUT_TIME = 0.02;

export class Ambience {
  private bed: GainNode;
  /** Cuts the bed to silence and back, apart from ducking. */
  private hush: GainNode;
  private hum: AudioBufferSourceNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private started = false;
  /** Stops the dread, while it plays. */
  private stopDread: (() => void) | null = null;

  constructor(
    private context: AudioContext,
    private output: AudioNode,
  ) {
    this.bed = context.createGain();
    this.hush = context.createGain();
    this.bed.connect(this.hush).connect(output);
    for (const { url } of [HUM, THUMP]) void this.load(url);
    for (const name of [...EFFECTS, ...Object.keys(DEVICE_SOUNDS)]) void this.load(audioUrl(name));
  }

  /** Starts the hum, fading in. Call after a user gesture has resumed the context. */
  async start() {
    if (this.started) return;
    this.started = true;
    const source = this.context.createBufferSource();
    source.buffer = await this.load(HUM.url);
    source.loop = true;
    source.loopStart = HUM.loopStart;
    source.loopEnd = HUM.loopEnd;

    const gain = this.context.createGain();
    const now = this.context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(HUM.volume, now + HUM_FADE_IN);
    source.connect(gain).connect(this.bed);
    source.start(0, HUM.loopStart);
    this.hum = source;
  }

  /** Sinks the bed under the game while it plays, and brings it back when it stops or pauses. */
  duck(ducked: boolean) {
    const gain = this.bed.gain;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.setTargetAtTime(ducked ? DUCKED_LEVEL : 1, now, DUCK_TIME);
  }

  /** The tracking band has reached the middle of the frame: the hum sags with it. */
  trackingPass() {
    if (!this.started || !this.hum) return;

    // follows the band's own strength as it climbs past: none, deepest midway, none
    const curve = Float32Array.from({ length: DIP_STEPS }, (_, i) => {
      const distance = (i / (DIP_STEPS - 1) - 0.5) * 2 * TRACKING_WIDTH;
      return TRACKING_DIP_CENTS * trackingStrength(distance);
    });
    const detune = this.hum.detune;
    const now = this.context.currentTime;
    detune.cancelScheduledValues(now);
    detune.setValueCurveAtTime(curve, now, TRACKING_PASS_SECONDS);
  }

  /** Drops the hum to dead silence at once, or lets it back in slowly. */
  silence(silent: boolean) {
    const gain = this.hush.gain;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    if (silent) gain.linearRampToValueAtTime(0, now + 0.04);
    else gain.setTargetAtTime(1, now, 0.8);
  }

  /** One of the ending's sounds; `rate` above 1 plays it higher, `pan` places it -1 left to 1 right. */
  effect(name: Effect, { volume = 1, rate = 1, pan = 0 }: { volume?: number; rate?: number; pan?: number } = {}) {
    let destination = this.output;
    if (pan) {
      const panner = this.context.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(this.output);
      destination = panner;
    }
    void this.play(audioUrl(name), volume, destination, rate);
  }

  /** One of the handheld's sounds as it moves (see scene/director.ts), at its own level. */
  device(name: DeviceSound) {
    if (!this.started) return;
    void this.play(audioUrl(name), DEVICE_SOUNDS[name], this.output);
  }

  /** The dread that builds before the ending (see scare.ts): starts it, or cuts it dead. */
  dread(on: boolean) {
    this.stopDread?.();
    this.stopDread = null;
    if (!on) return;
    let cut = false;
    let stop: (() => void) | null = null;
    void this.play(audioUrl("dread"), 1, this.output).then((playing) => {
      stop = playing;
      if (cut) playing();
    });
    this.stopDread = () => {
      cut = true;
      stop?.();
    };
  }

  /** A soft thump to go with a full-frame flash. Not ducked, as it marks something the player did. */
  thump() {
    void this.play(THUMP.url, THUMP.volume, this.output);
  }

  /** Plays a clip, returning what cuts it off. */
  private async play(url: string, volume: number, destination: AudioNode, rate = 1) {
    const source = this.context.createBufferSource();
    source.buffer = await this.load(url);
    source.playbackRate.value = rate;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(destination);
    source.start();
    return () => {
      const now = this.context.currentTime;
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + CUT_TIME);
      source.stop(now + CUT_TIME);
    };
  }

  private load(url: string) {
    let buffer = this.buffers.get(url);
    if (!buffer) {
      buffer = fetch(url)
        .then((response) => response.arrayBuffer())
        .then((data) => this.context.decodeAudioData(data));
      this.buffers.set(url, buffer);
    }
    return buffer;
  }
}
