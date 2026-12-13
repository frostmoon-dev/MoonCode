/** WebSocket client for the local terminal bridge (server/index.ts). */

export type ServerMessage =
  | { type: 'ready'; mode: 'pty' | 'pipe'; shell: string; cwd: string }
  | { type: 'data'; data: string }
  | { type: 'exit'; code: number | null };

export type ClientMessage = { type: 'input'; data: string } | { type: 'resize'; cols: number; rows: number };

export interface PtyConnection {
  mode: 'pty' | 'pipe';
  shell: string;
  cwd: string;
  send: (msg: ClientMessage) => void;
  close: () => void;
}

export const PTY_PORT = 4317;

function candidates(): string[] {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const urls = [`${proto}//${location.host}/pty`, `ws://127.0.0.1:${PTY_PORT}/pty`, `ws://localhost:${PTY_PORT}/pty`];
  return [...new Set(urls)];
}

function tryUrl(
  url: string,
  size: { cols: number; rows: number },
  onData: (data: string) => void,
  onClose: (code: number | null) => void,
  timeoutMs: number,
): Promise<PtyConnection> {
  return new Promise((resolve, reject) => {
    let settled = false;
    // True only once the bridge said "ready". A socket that failed to connect
    // still fires "close" after "error"; that must not look like a shell exiting.
    let connected = false;
    let ws: WebSocket;
    try {
      ws = new WebSocket(`${url}?cols=${size.cols}&rows=${size.rows}`);
    } catch (e) {
      reject(e);
      return;
    }
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        ws.close();
        reject(new Error('timeout'));
      }
    }, timeoutMs);

    ws.onmessage = (ev) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(ev.data)) as ServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'ready' && !settled) {
        settled = true;
        connected = true;
        clearTimeout(timer);
        resolve({
          mode: msg.mode,
          shell: msg.shell,
          cwd: msg.cwd,
          send: (m) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m)),
          close: () => {
            ws.onclose = null;
            ws.close();
          },
        });
      } else if (msg.type === 'data') onData(msg.data);
      else if (msg.type === 'exit' && connected) onClose(msg.code);
    };
    ws.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`could not connect to ${url}`));
      }
    };
    ws.onclose = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error('closed'));
      } else if (connected) onClose(null);
    };
  });
}

/** Tries the Vite proxy first, then the bridge port directly. Rejects if none answer. */
export async function connectPty(
  size: { cols: number; rows: number },
  onData: (data: string) => void,
  onClose: (code: number | null) => void,
): Promise<PtyConnection> {
  let lastErr: unknown;
  for (const url of candidates()) {
    try {
      return await tryUrl(url, size, onData, onClose, 2500);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('terminal bridge unavailable');
}
