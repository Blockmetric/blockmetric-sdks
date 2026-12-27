/** One Server-Sent Events frame (https://html.spec.whatwg.org/multipage/server-sent-events.html). */
export interface SseFrame {
  event: string
  data: string
  id: string | null
  retry: number | null
}

/**
 * Incremental SSE parser: feed text chunks, get complete frames. Handles CRLF / CR / LF line endings, multi-line
 * data, comments (": ping") and frames split across chunks.
 */
export class SseParser {
  private buf = ''
  private event = ''
  private data: string[] = []
  private id: string | null = null
  private retry: number | null = null

  push(chunk: string): SseFrame[] {
    this.buf += chunk
    const out: SseFrame[] = []
    for (;;) {
      const m = /\r\n|\r|\n/.exec(this.buf)
      if (!m) break
      // A lone CR at the end may be the first half of CRLF: wait for more input.
      if (m[0] === '\r' && m.index === this.buf.length - 1) break
      const line = this.buf.slice(0, m.index)
      this.buf = this.buf.slice(m.index + m[0].length)
      const frame = this.line(line)
      if (frame) out.push(frame)
    }
    return out
  }

  private line(line: string): SseFrame | null {
    if (line === '') {
      const frame: SseFrame = { event: this.event || 'message', data: this.data.join('\n'), id: this.id, retry: this.retry }
      const emit = this.data.length > 0 || this.retry !== null
      this.event = ''
      this.data = []
      this.retry = null
      this.id = null
      return emit ? frame : null
    }
    if (line.startsWith(':')) return null
    const i = line.indexOf(':')
    const field = i < 0 ? line : line.slice(0, i)
    let value = i < 0 ? '' : line.slice(i + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'event') this.event = value
    else if (field === 'data') this.data.push(value)
    else if (field === 'id' && !value.includes('\0')) this.id = value
    else if (field === 'retry' && /^\d+$/.test(value)) this.retry = Number(value)
    return null
  }
}
