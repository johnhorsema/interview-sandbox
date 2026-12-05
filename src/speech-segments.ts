// Segment text while tokens arrive so Fish Audio can speak before the reply finishes.
export class SpeechSegments {
  private pending = '';

  push(delta: string, flush = false): string[] {
    this.pending += delta;
    const segments: string[] = [];
    while (this.pending) {
      const sentence = /[。！？][」』”’）】]*|[.!?](?:\s|$)/u.exec(this.pending);
      let end = sentence ? sentence.index + sentence[0].length : 0;
      if (!end && this.pending.length >= 400) {
        end = this.pending.lastIndexOf(' ', 400);
        if (end < 80) {
          end = 400;
          // Keep supplementary Unicode characters intact at a hard length limit.
          if (/[\uD800-\uDBFF]/u.test(this.pending[end - 1]!)) end--;
        }
      }
      if (!end && flush) end = this.pending.length;
      if (!end) break;
      const text = this.pending.slice(0, end).trim();
      this.pending = this.pending.slice(end);
      if (text) segments.push(text);
    }
    return segments;
  }
}
