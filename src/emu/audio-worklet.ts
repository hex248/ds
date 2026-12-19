/**
 * Plays the emulator's audio from a ring buffer. Chunks arrive on the port as
 * interleaved stereo Float32Arrays. Playback waits for a little to build up,
 * and drops the oldest audio when too much has, so latency stays bounded
 * whatever the emulator's pacing does.
 */

declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;

/** Ring buffer length, in seconds. */
const CAPACITY_SECONDS = 1;
/** Audio buffered before playback starts or resumes after running dry, in seconds. */
const START_SECONDS = 0.06;
/** Above this much buffered audio, the oldest is dropped down to START_SECONDS. */
const MAX_SECONDS = 0.2;

class EmulatorAudio extends AudioWorkletProcessor {
  private buffer = new Float32Array(Math.ceil(sampleRate * CAPACITY_SECONDS) * 2);
  private read = 0;
  private write = 0;
  private playing = false;

  constructor() {
    super();
    this.port.onmessage = (event: MessageEvent<Float32Array | "clear">) => {
      if (event.data === "clear") {
        this.read = this.write = 0;
        this.playing = false;
        return;
      }
      this.push(event.data);
    };
  }

  /** Buffered stereo frames. */
  private get available() {
    return ((this.write - this.read + this.buffer.length) % this.buffer.length) >> 1;
  }

  private push(samples: Float32Array) {
    const length = this.buffer.length;
    for (let i = 0; i < samples.length; i++) {
      this.buffer[this.write] = samples[i];
      this.write = (this.write + 1) % length;
    }
    if (this.available > sampleRate * MAX_SECONDS) {
      this.read = (this.write - Math.round(sampleRate * START_SECONDS) * 2 + length) % length;
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
    const [left, right] = outputs[0];
    if (!this.playing && this.available >= sampleRate * START_SECONDS) this.playing = true;
    for (let i = 0; i < left.length; i++) {
      if (!this.playing || this.available === 0) {
        this.playing = false;
        left[i] = right[i] = 0;
        continue;
      }
      left[i] = this.buffer[this.read];
      right[i] = this.buffer[this.read + 1];
      this.read = (this.read + 2) % this.buffer.length;
    }
    return true;
  }
}

registerProcessor("emulator-audio", EmulatorAudio);
