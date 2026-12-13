/**
 * MoonCode terminal bridge.
 *
 * Serves a WebSocket at ws://127.0.0.1:4317/pty that runs a real shell on
 * this machine for the browser IDE's terminal, and a read-only git relay at
 * /git-proxy so the browser can clone repositories. Uses node-pty when it is
 * installed (full TTY: colors, vim, htop…) and falls back to plain pipes.
 *
 * Security: it binds to loopback only and accepts connections only from
 * local origins, because anything that can connect gets a shell as you.
 *
 *   npm run server
 *   MOONCODE_PTY_PORT=4317 MOONCODE_CWD=~/code npm run server
 */
import express from 'express';
import { createServer, type IncomingMessage } from 'node:http';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { gitProxy } from './gitProxy.js';

type IPty = import('node-pty').IPty;
type NodePty = typeof import('node-pty');

const PORT = Number(process.env.MOONCODE_PTY_PORT ?? 4317);
const HOST = process.env.MOONCODE_HOST ?? '127.0.0.1';
const CWD = path.resolve((process.env.MOONCODE_CWD ?? process.cwd()).replace(/^~(?=$|\/)/, os.homedir()));
const EXTRA_ORIGINS = (process.env.MOONCODE_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function loadNodePty(): NodePty | null {
  try {
    return createRequire(import.meta.url)('node-pty') as NodePty;
  } catch (err) {
    console.warn(`[mooncode] node-pty unavailable (${(err as Error).message.split('\n')[0]}); using pipe fallback.`);
    return null;
  }
}
const nodePty = loadNodePty();

function defaultShell(): string {
  if (process.platform === 'win32') return process.env.COMSPEC ?? 'powershell.exe';
  return process.env.SHELL ?? (process.platform === 'darwin' ? '/bin/zsh' : '/bin/bash');
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // non-browser clients (curl, tests) send no Origin
  if (EXTRA_ORIGINS.includes(origin)) return true;
  try {
    const { hostname, protocol } = new URL(origin);
    return (protocol === 'http:' || protocol === 'https:') && ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
  } catch {
    return false;
  }
}

type ClientMessage = { type: 'input'; data: string } | { type: 'resize'; cols: number; rows: number };

function send(ws: WebSocket, msg: object) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function handleConnection(ws: WebSocket, req: IncomingMessage) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const cols = Math.max(10, Math.min(500, Number(url.searchParams.get('cols')) || 80));
  const rows = Math.max(4, Math.min(200, Number(url.searchParams.get('rows')) || 24));
  const shell = defaultShell();
  const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', MOONCODE: '1' } as Record<string, string>;

  let pty: IPty | null = null;
  let child: ChildProcessWithoutNullStreams | null = null;

  if (nodePty) {
    try {
      pty = nodePty.spawn(shell, [], { name: 'xterm-256color', cols, rows, cwd: CWD, env });
    } catch (err) {
      console.warn(`[mooncode] node-pty spawn failed: ${(err as Error).message}; using pipe fallback.`);
    }
  }

  if (pty) {
    const p = pty;
    p.onData((data) => send(ws, { type: 'data', data }));
    p.onExit(({ exitCode }) => {
      send(ws, { type: 'exit', code: exitCode });
      ws.close();
    });
    send(ws, { type: 'ready', mode: 'pty', shell, cwd: CWD });
  } else {
    const args = process.platform === 'win32' ? [] : ['-i'];
    const c = spawn(shell, args, { cwd: CWD, env: { ...env, PS1: '' } });
    child = c;
    const forward = (buf: Buffer) => send(ws, { type: 'data', data: buf.toString('utf8') });
    c.stdout.on('data', forward);
    c.stderr.on('data', forward);
    c.on('exit', (code) => {
      send(ws, { type: 'exit', code });
      ws.close();
    });
    c.on('error', (err) => send(ws, { type: 'data', data: `\r\n[mooncode] ${err.message}\r\n` }));
    send(ws, { type: 'ready', mode: 'pipe', shell, cwd: CWD });
  }

  console.log(`[mooncode] terminal opened (${pty ? 'pty' : 'pipe'}): ${shell} in ${CWD}`);

  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      return;
    }
    if (msg.type === 'input' && typeof msg.data === 'string') {
      if (pty) pty.write(msg.data);
      else if (child) {
        if (msg.data === '\x03') child.kill('SIGINT');
        else child.stdin.write(msg.data);
      }
    } else if (msg.type === 'resize' && pty) {
      const c = Math.max(10, Math.min(500, Math.floor(msg.cols)));
      const r = Math.max(4, Math.min(200, Math.floor(msg.rows)));
      if (Number.isFinite(c) && Number.isFinite(r)) pty.resize(c, r);
    }
  });

  ws.on('close', () => {
    pty?.kill();
    child?.kill();
    console.log('[mooncode] terminal closed');
  });
}

const app = express();
app.get('/health', (_req, res) => {
  res.json({ ok: true, mode: nodePty ? 'pty' : 'pipe', shell: defaultShell(), cwd: CWD, git: true });
});
// Lets the browser clone repositories (see server/gitProxy.ts).
app.use('/git-proxy', gitProxy(isAllowedOrigin));

// Same-origin Anthropic Messages API proxy for MoonCode's native Claude panel during local dev.
app.post('/api/claude', express.text({ type: '*/*', limit: '512kb' }), async (req, res) => {
  if (!isAllowedOrigin(req.headers.origin)) {
    res.status(403).json({ error: { message: 'Forbidden origin' } });
    return;
  }
  const userKey = typeof req.headers['x-api-key'] === 'string' ? req.headers['x-api-key'].trim() : '';
  const apiKey = userKey || process.env.ANTHROPIC_API_KEY?.trim() || '';
  if (!apiKey) {
    res.status(401).json({ error: { message: 'Missing Anthropic API key.' } });
    return;
  }
  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}),
    });
    const text = await upstream.text();
    res.status(upstream.status).type(upstream.headers.get('content-type') ?? 'application/json').send(text);
  } catch (err) {
    res.status(502).json({ error: { message: err instanceof Error ? err.message : 'Upstream request failed.' } });
  }
});

const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  if (pathname !== '/pty' || !isAllowedOrigin(req.headers.origin)) {
    console.warn(`[mooncode] rejected connection from origin ${req.headers.origin ?? '(none)'} to ${pathname}`);
    socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => handleConnection(ws, req));
});

server.listen(PORT, HOST, () => {
  console.log(`[mooncode] terminal bridge on ws://${HOST}:${PORT}/pty (${nodePty ? 'node-pty' : 'pipe fallback'}), cwd ${CWD}`);
});

const shutdown = () => {
  for (const client of wss.clients) client.terminate();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 500).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
