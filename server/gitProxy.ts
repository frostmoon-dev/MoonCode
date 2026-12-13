/**
 * The git relay for the local bridge: adapts Express to the shared core in
 * ./gitRelay.ts. Only requests from local origins are served, the same rule
 * as the terminal. The hosted site uses api/git-proxy.ts instead.
 */
import type { Request, RequestHandler, Response } from 'express';
import { Readable } from 'node:stream';
import { MAX_REQUEST_BYTES, relayGit } from './gitRelay.js';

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

    let body: Buffer | undefined;
    try {
      body = req.method === 'POST' ? await readBody(req) : undefined;
    } catch {
      res.status(413).type('text/plain').send('Request too large.');
      return;
    }

    // req.url is relative to the /git-proxy mount: "/github.com/owner/repo.git/info/refs?…"
    const incoming = new URL(req.url, 'http://relay.local');
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);

    const answer = await relayGit(
      { method: req.method, path: incoming.pathname, search: incoming.search, headers, body },
      (line) => console.log(`[mooncode] ${line}`),
    );
    res.status(answer.status);
    answer.headers.forEach((v, k) => res.setHeader(k, v));
    if (answer.body) Readable.fromWeb(answer.body as import('node:stream/web').ReadableStream).pipe(res);
    else res.end();
  };
}
