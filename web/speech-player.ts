import { decodeBase64, type ServerMessage } from '../packages/client/src/index.js';

// MP3 chunks form complete sentence-sized segments. Decode each completed
// segment and schedule it in order while later text/audio continues streaming.
export class SpeechPlayer {
  private segments = new Map<number, Uint8Array<ArrayBuffer>[]>();
  private sources = new Set<AudioBufferSourceNode>();
  private chain = Promise.resolve();
  private nextTime = 0;
  private generation = 0;
  private pending = 0;
  enabled = true;

  constructor(private readonly context: () => AudioContext, private readonly changed: () => void, private readonly failed: () => void) {}
  get playing() { return this.pending > 0 || this.sources.size > 0; }

  receive(event: ServerMessage) {
    if (!this.enabled) return;
    if (event.type === 'speech.start') this.segments.set(event.segment, []);
    if (event.type === 'speech.chunk') this.segments.get(event.segment)?.push(decodeBase64(event.data));
    if (event.type !== 'speech.end' || !this.segments.has(event.segment)) return;
    const chunks = this.segments.get(event.segment)!;
    this.segments.delete(event.segment);
    const generation = this.generation;
    this.pending++;
    this.changed();
    this.chain = this.chain.then(async () => {
      if (generation !== this.generation) return;
      const context = this.context();
      const bytes = await new Blob(chunks, { type: 'audio/mpeg' }).arrayBuffer();
      const buffer = await context.decodeAudioData(bytes);
      if (generation !== this.generation) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      this.sources.add(source);
      source.onended = () => { source.disconnect(); this.sources.delete(source); this.changed(); };
      const start = Math.max(context.currentTime + 0.02, this.nextTime);
      this.nextTime = start + buffer.duration;
      source.start(start);
    }).catch(() => {
      if (generation === this.generation) this.failed();
    }).finally(() => {
      if (generation === this.generation) { this.pending--; this.changed(); }
    });
  }

  stop() {
    this.generation++;
    this.pending = 0;
    this.nextTime = 0;
    this.segments.clear();
    for (const source of this.sources) { source.onended = null; source.stop(); source.disconnect(); }
    this.sources.clear();
    this.chain = Promise.resolve();
    this.changed();
  }
}
