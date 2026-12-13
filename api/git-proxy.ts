/**
 * The git relay on the hosted site (Vercel), so cloning works from a phone or
 * tablet with no computer running the local bridge.
 *
 * vercel.json rewrites /git-proxy/<host>/<repo path>/… to
 * /api/git-proxy?relay=<host>/<repo path>/…, keeping git's own query string.
 *
 * Only pages from this same site may use it: the browser must say the request
 * is same-origin, so other websites can't borrow it. The core rules (allowed
 * hosts, read-only endpoints) live in server/gitRelay.ts.
 */
import { relayGit } from '../server/gitRelay.js';

function sameOrigin(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  // Older browsers without Fetch Metadata: fall back to comparing Origin with Host.
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function handle(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response('Forbidden origin', { status: 403, headers: { 'content-type': 'text/plain' } });

  const url = new URL(request.url);
  const path = url.searchParams.get('relay') ?? '';
  url.searchParams.delete('relay');
  const body = request.method === 'POST' ? new Uint8Array(await request.arrayBuffer()) : undefined;
  return relayGit(
    { method: request.method, path, search: url.search, headers: request.headers, body },
    (line) => console.log(line),
  );
}

export const GET = handle;
export const POST = handle;
