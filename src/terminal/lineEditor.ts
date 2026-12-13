import type { Terminal } from '@xterm/xterm';

/**
 * Readline-style input for shells that have no TTY of their own (the
 * simulated shell, and the bridge's pipe fallback): echo, cursor movement,
 * history, Ctrl+C / Ctrl+L / Ctrl+U, and Tab completion.
 */
export class LineEditor {
  private buf = '';
  private pos = 0;
  private history: string[] = [];
  private hIndex = 0;
  private prompt = '';
  private active = false;

  constructor(
    private readonly term: Terminal,
    private readonly onLine: (line: string) => void | Promise<void>,
    private readonly complete?: (buf: string) => string[],
    private readonly onInterrupt?: () => void,
  ) {}

  start(prompt: string) {
    this.prompt = prompt;
    this.buf = '';
    this.pos = 0;
    this.active = true;
    this.term.write(prompt);
  }

  pause() {
    this.active = false;
  }

  /** Re-prints the prompt and pending input (after async output scrolled past it). */
  refresh() {
    if (this.active) this.redraw();
  }

  private redraw() {
    this.term.write('\r\x1b[2K' + this.prompt + this.buf);
    const back = this.buf.length - this.pos;
    if (back > 0) this.term.write(`\x1b[${back}D`);
  }

  private insert(text: string) {
    this.buf = this.buf.slice(0, this.pos) + text + this.buf.slice(this.pos);
    this.pos += text.length;
    this.redraw();
  }

  handle(data: string) {
    if (data === '\x03') {
      // Ctrl+C works even while a command runs.
      this.term.write('^C\r\n');
      this.onInterrupt?.();
      if (this.active) this.start(this.prompt);
      return;
    }
    if (!this.active) return;
    switch (data) {
      case '\r': {
        const line = this.buf;
        this.term.write('\r\n');
        if (line.trim()) this.history.push(line);
        this.hIndex = this.history.length;
        this.active = false;
        void this.onLine(line);
        return;
      }
      case '\x7f':
      case '\b':
        if (this.pos > 0) {
          this.buf = this.buf.slice(0, this.pos - 1) + this.buf.slice(this.pos);
          this.pos--;
          this.redraw();
        }
        return;
      case '\x1b[3~':
        if (this.pos < this.buf.length) {
          this.buf = this.buf.slice(0, this.pos) + this.buf.slice(this.pos + 1);
          this.redraw();
        }
        return;
      case '\x1b[D':
        if (this.pos > 0) {
          this.pos--;
          this.term.write(data);
        }
        return;
      case '\x1b[C':
        if (this.pos < this.buf.length) {
          this.pos++;
          this.term.write(data);
        }
        return;
      case '\x1b[A':
      case '\x1b[B': {
        if (!this.history.length) return;
        this.hIndex = Math.max(0, Math.min(this.history.length, this.hIndex + (data === '\x1b[A' ? -1 : 1)));
        this.buf = this.history[this.hIndex] ?? '';
        this.pos = this.buf.length;
        this.redraw();
        return;
      }
      case '\x1b[H':
      case '\x01':
        this.pos = 0;
        this.redraw();
        return;
      case '\x1b[F':
      case '\x05':
        this.pos = this.buf.length;
        this.redraw();
        return;
      case '\x15':
        this.buf = this.buf.slice(this.pos);
        this.pos = 0;
        this.redraw();
        return;
      case '\x0c':
        this.term.write('\x1b[2J\x1b[H');
        this.redraw();
        return;
      case '\t': {
        if (!this.complete) return;
        const options = this.complete(this.buf.slice(0, this.pos));
        if (options.length === 1) this.insert(options[0]);
        else if (options.length > 1) {
          this.term.write('\r\n' + options.join('  ') + '\r\n');
          this.redraw();
        }
        return;
      }
    }
    // Printable input (including paste); drop other escape sequences.
    if (data.startsWith('\x1b')) return;
    const text = data.replace(/\r\n?/g, '\n');
    const lines = text.split('\n');
    if (lines.length > 1) {
      // Pasted multi-line text: run each line in order.
      this.insert(lines[0]);
      const rest = lines.slice(1);
      const first = this.buf;
      this.term.write('\r\n');
      this.active = false;
      void (async () => {
        await this.onLine(first);
        for (const l of rest.filter(Boolean)) await this.onLine(l);
      })();
      return;
    }
    this.insert(text.replace(/[\x00-\x1f]/g, ''));
  }
}
