/**
 * Git smart-HTTP relay core, shared by the local bridge (server/gitProxy.ts)
 * and the hosted function (api/git-proxy.ts).
 *
 * Browsers can't talk to git hosts directly (no CORS), so isomorphic-git
 * sends its requests here: /git-proxy/<host>/<repo path>/(info/refs|git-upload-pack).
 * The relay forwards them to https://<host>/… and streams the answer back.
 *
 * Deliberately narrow:
 *  - only well-known git hosts (extend with MOONCODE_GIT_HOSTS=host1,host2)
 *  - only git's smart-HTTP endpoints: clone/fetch (git-upload-pack) and push
 *    (git-receive-pack); nothing else on the host can be reached
 *  - Authorization headers are forwarded for that request only, never logged or stored
 *
 * Who may call it (which origins) is decided by each caller.
 */

const DEFAULT_HOSTS = ['github.com', 'gitlab.com', 'bitbucket.org', 'codeberg.org', 'gitea.com', 'git.sr.ht'];
const FORWARD_REQUEST_HEADERS = ['authorization', 'content-type', 'accept', 'git-protocol'];
const FORWARD_RESPONSE_HEADERS = ['content-type', 'cache-control', 'expires', 'pragma', 'www-authenticate'];
export const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export function allowedHosts(): Set<string> {
  return new Set([
    ...DEFAULT_HOSTS,
    ...(process.env.MOONCODE_GIT_HOSTS ?? '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  ]);
}

const SERVICES = ['git-upload-pack', 'git-receive-pack'];

/** Only git's smart HTTP endpoints: the ref list, fetch and push. */
function isGitServicePath(pathname: string, search: URLSearchParams, method: string): boolean {
  if (method === 'GET') return pathname.endsWith('/info/refs') && SERVICES.includes(search.get('service') ?? '');
  if (method === 'POST') return SERVICES.some((s) => pathname.endsWith('/' + s));
  return false;
}

function text(status: number, body: string): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}

export interface RelayRequest {
  method: string;
  /** "<host>/<repo path>/info/refs", without a leading slash. */
  path: string;
  /** The query string, for example "?service=git-upload-pack". */
  search: string;
  headers: Headers;
  body?: Uint8Array;
}

/** Forwards one git request and returns the host's answer, or a plain-text refusal. */
export async function relayGit(req: RelayRequest, log: (line: string) => void = () => {}): Promise<Response> {
  const hosts = allowedHosts();
  const [host = '', ...rest] = req.path.replace(/^\/+/, '').split('/');
  const hostname = host.toLowerCase();
  if (!hosts.has(hostname)) return text(403, `Git host "${hostname}" is not allowed.`);

  const pathname = '/' + rest.join('/');
  if (pathname.includes('/../') || pathname.endsWith('/..')) return text(400, 'Bad path.');
  const search = new URLSearchParams(req.search);
  if (!isGitServicePath(pathname, search, req.method)) return text(403, 'Only git clone, fetch and push requests are relayed.');
  if (req.body && req.body.byteLength > MAX_REQUEST_BYTES) return text(413, 'Request too large.');

  const headers: Record<string, string> = { 'user-agent': 'git/isomorphic-git (MoonCode)' };
  for (const h of FORWARD_REQUEST_HEADERS) {
    const v = req.headers.get(h);
    if (v) headers[h] = v;
  }

  try {
    let target = new URL(`https://${hostname}${pathname}${req.search}`);
    let upstream: Response | undefined;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      upstream = await fetch(target, { method: req.method, headers, body: req.body as Uint8Array<ArrayBuffer> | undefined, redirect: 'manual' });
      const location = upstream.headers.get('location');
      if (upstream.status < 300 || upstream.status >= 400 || !location) break;
      const next = new URL(location, target);
      // Follow redirects only to other allowed git hosts over https.
      if (next.protocol !== 'https:' || !hosts.has(next.hostname.toLowerCase())) return text(502, `Refusing redirect to ${next.hostname}`);
      target = next;
    }
    if (!upstream) throw new Error('no response');

    const out = new Headers();
    for (const h of FORWARD_RESPONSE_HEADERS) {
      const v = upstream.headers.get(h);
      if (v) out.set(h, v);
    }
    log(`git ${req.method} ${hostname}${pathname} → ${upstream.status}`);
    return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch (err) {
    log(`git relay error for ${hostname}${pathname}: ${(err as Error).message}`);
    return text(502, `Git relay error: ${(err as Error).message}`);
  }
}
