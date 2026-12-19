import workletUrl from "./audio-worklet.ts?worker&url";

/** Fade time when muting or unmuting, in seconds. */
const MUTE_FADE = 0.25;
const MUTED_KEY = "ds:muted";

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

  constructor() {
    this.master.gain.value = this.muted ? 0 : 1;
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

  setMuted(muted: boolean) {
    this.muted = muted;
    localStorage.setItem(MUTED_KEY, muted ? "1" : "0");
    const gain = this.master.gain;
    const now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(muted ? 0 : 1, now + MUTE_FADE);
  }
}
