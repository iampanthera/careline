import { NextRequest, NextResponse } from 'next/server';
import { upstreamLogin } from '@/lib/session';
import { decodeJwt } from 'jose';
import { backend, cookieName } from '@/lib/server';

// Only these endpoints can receive a credential from the session cookie.
async function relay(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/');
  const method = request.method;
  if (
    method !== 'GET' &&
    (request.headers.get('x-careline') !== '1' ||
      request.headers.get('sec-fetch-site') === 'cross-site')
  ) {
    return NextResponse.json({ message: 'Invalid origin' }, { status: 403 });
  }
  if (path === 'auth/logout' && method === 'POST') {
    const result = NextResponse.json({ ok: true });
    result.cookies.delete(cookieName);
    return result;
  }
  const login = path === 'auth/login' && method === 'POST';
  if (!login && !/^patients(?:\/[a-f\d-]{36})?$/i.test(path))
    return new NextResponse(null, { status: 404 });
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (!login)
    headers.set('Authorization', 'Bearer ' + (request.cookies.get(cookieName)?.value ?? ''));
  if (method === 'PUT' || method === 'DELETE') {
    const version = request.headers.get('if-match');
    if (!version)
      return NextResponse.json(
        { message: 'Reload this patient before making changes.' },
        { status: 428 },
      );
    headers.set('If-Match', version);
  }
  for (const flag of ['x-short-lived', 'x-no-chaos']) {
    if (request.headers.get(flag) === 'true') headers.set(flag, 'true');
  }
  try {
    const response = await fetch(backend + '/' + path + request.nextUrl.search, {
      method,
      headers,
      body: ['POST', 'PUT'].includes(method) ? await request.text() : undefined,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    const options = {
      status: response.status,
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': 'application/json',
        'x-request-id': response.headers.get('x-request-id') ?? '',
        ...(response.headers.has('etag') ? { etag: response.headers.get('etag')! } : {}),
      },
    };
    if (login && response.ok) {
      const { token, user } = upstreamLogin.parse(await response.json());
      const { exp } = decodeJwt(token);
      if (!exp) throw new Error('Missing expiry');
      const result = NextResponse.json({ user, exp }, options);
      result.cookies.set(cookieName, token, {
        httpOnly: true,
        secure: process.env.COOKIE_SECURE === 'true',
        sameSite: 'lax',
        path: '/',
        expires: new Date(exp * 1000),
      });
      return result;
    }
    const result = new NextResponse(response.body, options);
    if (response.status === 401 && !login) result.cookies.delete(cookieName);
    return result;
  } catch {
    return NextResponse.json(
      { message: 'Clinic service unavailable. Please try again.' },
      { status: 503 },
    );
  }
}
export { relay as GET, relay as POST, relay as PUT, relay as DELETE };
