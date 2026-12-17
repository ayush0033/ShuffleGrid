const SHUFFLE_ORIGIN = 'https://shuffler.io';
const FORWARDED_REQUEST_HEADERS = ['accept', 'authorization', 'content-type', 'org-id'];

type RouteContext = { params: Promise<{ path: string[] }> };

async function forward(request: Request, context: RouteContext) {
  const { path } = await context.params;
  if (path.length < 3 || path[0] !== 'api' || !['v1', 'v2'].includes(path[1])) {
    return Response.json({ message: 'Unsupported Shuffle API path.' }, { status: 404 });
  }

  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ') || authorization.length <= 'Bearer '.length) {
    return Response.json({ message: 'A Shuffle API key is required.' }, { status: 401 });
  }

  const upstreamPath = `/${path.map(segment => encodeURIComponent(segment)).join('/')}`;
  const upstreamUrl = new URL(upstreamPath + new URL(request.url).search, SHUFFLE_ORIGIN);
  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
      signal: request.signal,
    });
    const responseHeaders = new Headers();
    const contentType = upstream.headers.get('content-type');
    if (contentType) responseHeaders.set('content-type', contentType);
    responseHeaders.set('cache-control', 'no-store');
    const body = [204, 205, 304].includes(upstream.status) ? null : upstream.body;
    return new Response(body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Shuffle request failed.';
    return Response.json({ message: `Could not reach Shuffle: ${message}` }, { status: 502 });
  }
}

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
