/**
 * Git smart-HTTP relay for the browser.
 *
 * Browsers can't talk to git hosts directly (no CORS), so isomorphic-git
 * sends its requests here: /git-proxy/<host>/<repo path>/(info/refs|git-upload-pack).
 * The relay forwards them to https://<host>/… and streams the answer back.
 *
 * Deliberately narrow:
 *  - only well-known git hosts (extend with MOONCODE_GIT_HOSTS=host1,host2)
 *  - only the read-only clone/fetch endpoints (git-upload-pack); no pushes
 *  - only requests from local origins, same rule as the terminal
 *  - Authorization headers are forwarded for that request only, never logged or stored
 */
import type { Request, RequestHandler, Response } from 'express';
import { Readable } from 'node:stream';

const DEFAULT_HOSTS = ['github.com', 'gitlab.com', 'bitbucket.org', 'codeberg.org', 'gitea.com', 'git.sr.ht'];
const ALLOWED_HOSTS = new Set([
  ...DEFAULT_HOSTS,
  ...(process.env.MOONCODE_GIT_HOSTS ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
]);
const FORWARD_REQUEST_HEADERS = ['authorization', 'content-type', 'accept', 'git-protocol'];
const FORWARD_RESPONSE_HEADERS = ['content-type', 'cache-control', 'expires', 'pragma', 'www-authenticate'];
const MAX_REQUEST_BYTES = 16 * 1024 * 1024;
const MAX_REDIRECTS = 5;

/** Only the read side of git's smart HTTP protocol. */
function isUploadPackPath(pathname: string, search: URLSearchParams, method: string): boolean {
  if (method === 'GET') return pathname.endsWith('/info/refs') && search.get('service') === 'git-upload-pack';
  if (method === 'POST') return pathname.endsWith('/git-upload-pack');
  return false;
}

function readBody(req: Request): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_REQUEST_BYTES) {
        reject(new Error('request too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function setCors(res: Response, origin: string | undefined) {
  if (!origin) return;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type, accept, git-protocol, user-agent, x-http-method-override');
  res.setHeader('Access-Control-Expose-Headers', 'content-type, www-authenticate');
  res.setHeader('Access-Control-Max-Age', '600');
}

export function gitProxy(isAllowedOrigin: (origin: string | undefined) => boolean): RequestHandler {
  return async (req, res) => {
    const origin = req.headers.origin;
    if (!isAllowedOrigin(origin)) {
      res.status(403).type('text/plain').send('Forbidden origin');
      return;
    }
    setCors(res, origin);
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    // req.url is relative to the /git-proxy mount: "/github.com/owner/repo.git/info/refs?…"
    const incoming = new URL(req.url, 'http://relay.local');
    const [, host, ...rest] = incoming.pathname.split('/');
    const hostname = (host ?? '').toLowerCase();
    if (!ALLOWED_HOSTS.has(hostname)) {
      res.status(403).type('text/plain').send(`Git host "${hostname}" is not allowed (set MOONCODE_GIT_HOSTS to add it).`);
      return;
    }
    const pathname = '/' + rest.join('/');
    if (!isUploadPackPath(pathname, incoming.searchParams, req.method)) {
      res.status(403).type('text/plain').send('Only clone/fetch (git-upload-pack) requests are relayed.');
      return;
    }

    try {
      const body = req.method === 'POST' ? await readBody(req) : undefined;
      const headers: Record<string, string> = { 'user-agent': 'git/isomorphic-git (MoonCode)' };
      for (const h of FORWARD_REQUEST_HEADERS) {
        const v = req.headers[h];
        if (typeof v === 'string') headers[h] = v;
      }

      let target = new URL(`https://${hostname}${pathname}${incoming.search}`);
      let upstream: globalThis.Response | undefined;
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        upstream = await fetch(target, { method: req.method, headers, body, redirect: 'manual' });
        const location = upstream.headers.get('location');
        if (upstream.status < 300 || upstream.status >= 400 || !location) break;
        const next = new URL(location, target);
        // Follow redirects only to other allowed git hosts over https.
        if (next.protocol !== 'https:' || !ALLOWED_HOSTS.has(next.hostname.toLowerCase())) {
          res.status(502).type('text/plain').send(`Refusing redirect to ${next.hostname}`);
          return;
        }
        target = next;
      }
      if (!upstream) throw new Error('no response');

      res.status(upstream.status);
      for (const h of FORWARD_RESPONSE_HEADERS) {
        const v = upstream.headers.get(h);
        if (v) res.setHeader(h, v);
      }
      console.log(`[mooncode] git ${req.method} ${hostname}${pathname} → ${upstream.status}`);
      if (upstream.body) Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream).pipe(res);
      else res.end();
    } catch (err) {
      console.warn(`[mooncode] git relay error for ${hostname}${pathname}: ${(err as Error).message}`);
      if (!res.headersSent) res.status(502).type('text/plain').send(`Git relay error: ${(err as Error).message}`);
      else res.destroy();
    }
  };
}
