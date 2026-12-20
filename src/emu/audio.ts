import workletUrl from "./audio-worklet.ts?worker&url";

/** Fade time when muting or unmuting, in seconds. */
const MUTE_FADE = 0.25;
/** Time constant the level follows the volume slider by, in seconds: quick, but without zipper noise. */
const VOLUME_TIME = 0.02;
const MUTED_KEY = "ds:muted";
const VOLUME_KEY = "ds:volume";

/** The slider's 0..1 to a gain: squared, so the slider's travel sounds even. */
const gainFor = (volume: number) => volume * volume;

/**
 * One AudioContext for the page, playing the emulator (and the ambience, see
 * src/audio/ambience.ts) through a master gain. The context is created
 * suspended (so the core can be told its sample rate early) and resumed on
 * the first user gesture.
 */
export class Audio {
  readonly context = new AudioContext({ latencyHint: "interactive" });
  /** Everything audible goes through here, so muting reaches it all. */
  readonly master = this.context.createGain();
  private node: AudioWorkletNode | null = null;
  private ready: Promise<void>;
  private unlocked = false;
  muted = localStorage.getItem(MUTED_KEY) === "1";
  /** 0..1, as the slider shows it. Kept while muted, so unmuting comes back to it. */
  volume = Math.min(1, Math.max(0.01, Number(localStorage.getItem(VOLUME_KEY) ?? 1) || 1));

  constructor() {
    this.master.gain.value = this.muted ? 0 : gainFor(this.volume);
    this.master.connect(this.context.destination);
    this.ready = this.context.audioWorklet.addModule(workletUrl).then(() => {
      this.node = new AudioWorkletNode(this.context, "emulator-audio", { outputChannelCount: [2] });
      this.node.connect(this.master);
    });
  }

  get sampleRate() {
    return this.context.sampleRate;
  }

  /** Call from a user gesture. */
  async resume() {
    await this.ready;
    this.unlocked = true;
    if (this.context.state !== "running") await this.context.resume();
  }

  /** Silences everything while the tab is hidden. Does nothing before the first gesture. */
  setSuspended(suspended: boolean) {
    if (!this.unlocked) return;
    if (suspended) void this.context.suspend();
    else void this.context.resume();
  }

  push(samples: ArrayBuffer) {
    this.node?.port.postMessage(new Float32Array(samples), [samples]);
  }

  clear() {
    this.node?.port.postMessage("clear");
  }

  /** The level as the slider shows it: 0 while muted. */
  get level() {
    return this.muted ? 0 : this.volume;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
    const gain = this.master.gain;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(muted ? 0 : gainFor(this.volume), now + MUTE_FADE);
  }

  /** Sets the level from the slider, 0..1. All the way down mutes, keeping the last volume. */
  setLevel(level: number) {
    if (level <= 0) {
      if (!this.muted) this.setMuted(true);
      return;
    }
    this.volume = Math.min(1, level);
    localStorage.setItem(VOLUME_KEY, String(this.volume));
    if (this.muted) {
      this.muted = false;
      localStorage.setItem(MUTED_KEY, "0");
    }
    const gain = this.master.gain;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.setTargetAtTime(gainFor(this.volume), now, VOLUME_TIME);
  }
}
