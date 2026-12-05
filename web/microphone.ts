import { encodeWav } from '../packages/client/src/index.js';

export class MicrophoneRecorder {
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private node?: AudioWorkletNode;
  private gain?: GainNode;
  private chunks: Float32Array[] = [];
  private samples = 0;
  private disposed = false;
  private limitReached = false;
  private stopped?: () => void;

  constructor(private readonly context: AudioContext, private readonly onLimit: () => void) {}

  async start() {
    if (!navigator.mediaDevices?.getUserMedia || !this.context.audioWorklet) {
      throw new Error('Microphone capture is unavailable. Use a supported browser on localhost or HTTPS, or type your answer.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: {
      channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
    } });
    if (this.disposed) { stream.getTracks().forEach(track => track.stop()); throw new DOMException('Cancelled', 'AbortError'); }
    this.stream = stream;
    try {
      await this.context.audioWorklet.addModule('/assets/recorder-worklet.js');
      if (this.disposed) throw new DOMException('Cancelled', 'AbortError');
      this.source = this.context.createMediaStreamSource(stream);
      this.node = new AudioWorkletNode(this.context, 'interview-recorder');
      this.gain = this.context.createGain();
      this.gain.gain.value = 0;
      // Keep the processor connected without playing microphone feedback.
      this.source.connect(this.node).connect(this.gain).connect(this.context.destination);
      const limit = Math.min(this.context.sampleRate * 90, Math.floor((10 * 1024 * 1024 - 44) / 2));
      this.node.port.onmessage = ({ data }) => {
        if (data.type === 'stopped') { this.stopped?.(); return; }
        if (this.disposed || data.type !== 'samples') return;
        const chunk = (data.samples as Float32Array).subarray(0, Math.max(0, limit - this.samples));
        if (chunk.length) { this.chunks.push(chunk); this.samples += chunk.length; }
        if (this.samples >= limit && !this.limitReached) {
          this.limitReached = true;
          this.onLimit();
        }
      };
    } catch (error) {
      this.cancel();
      throw error;
    }
  }

  async stop(): Promise<Uint8Array> {
    if (!this.node || this.disposed) throw new Error('No active microphone recording.');
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, 1000);
      this.stopped = () => { clearTimeout(timer); resolve(); };
      this.node!.port.postMessage({ type: 'stop' });
    });
    const samples = new Float32Array(this.samples);
    let offset = 0;
    for (const chunk of this.chunks) { samples.set(chunk, offset); offset += chunk.length; }
    this.cancel();
    if (samples.length < this.context.sampleRate / 4) throw new Error('That recording was too short. Please speak for at least a moment.');
    return encodeWav(samples, this.context.sampleRate);
  }

  cancel() {
    this.disposed = true;
    this.stopped?.();
    this.stream?.getTracks().forEach(track => track.stop());
    this.source?.disconnect();
    this.node?.disconnect();
    this.node?.port.close();
    this.gain?.disconnect();
    this.chunks = [];
  }
}
