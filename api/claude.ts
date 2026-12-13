/**
 * Same-origin Vercel serverless proxy for the Anthropic Messages API so MoonCode's
 * native Claude Coding Agent works cleanly on web and mobile with the user's API key
 * (or an optional ANTHROPIC_API_KEY configured on the Vercel deployment).
 */

function sameOrigin(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) {
    return new Response(JSON.stringify({ error: { message: 'Forbidden origin' } }), {
      status: 403,
      headers: { 'content-type': 'application/json' },
    });
  }

  const userKey = request.headers.get('x-api-key')?.trim() ?? '';
  const apiKey = userKey || process.env.ANTHROPIC_API_KEY?.trim() || '';
  if (!apiKey) {
    return new Response(JSON.stringify({ error: { message: 'Missing Anthropic API key.' } }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  }

  const body = await request.text();
  if (body.length > 512_000) {
    return new Response(JSON.stringify({ error: { message: 'Request payload too large.' } }), {
      status: 413,
      headers: { 'content-type': 'application/json' },
    });
  }

  const upstream = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body,
  });

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
  });
}
