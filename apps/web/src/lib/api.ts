import { toast } from 'sonner';
import { z } from 'zod';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const logoutResponse = z.object({ ok: z.literal(true) });
let pendingLogout: Promise<boolean> | undefined;

async function clearSessionCookie() {
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'x-careline': '1' },
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    return response.ok && logoutResponse.safeParse(await response.json()).success;
  } catch {
    return false;
  }
}

export async function signOut(expired = false) {
  pendingLogout ??= clearSessionCookie();
  const confirmed = await pendingLogout;
  // Expired sessions must leave protected pages even if cleanup is unavailable.
  if (confirmed || expired) {
    window.location.replace(expired ? '/login?expired=1' : '/login');
    return;
  }
  pendingLogout = undefined;
  toast.error('Logout failed', {
    id: 'logout-failed',
    description: 'Your session may still be active. Check your connection and select Logout again.',
    duration: Infinity,
    closeButton: true,
  });
}

const errorPayload = z.object({ message: z.union([z.string(), z.array(z.string())]) });

export async function api<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  headers.set('x-careline', '1');
  const timeout = AbortSignal.timeout(15000);
  const response = await fetch('/api/' + path, {
    ...init,
    headers,
    cache: 'no-store',
    signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
  if (response.status === 401 && path !== 'auth/login') void signOut(true);
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = errorPayload.safeParse(data);
    const message = error.success ? error.data.message : 'Request failed';
    throw new ApiError(response.status, Array.isArray(message) ? message.join(' ') : message);
  }
  const result = schema.safeParse(data);
  if (!result.success)
    throw new ApiError(
      502,
      'The clinic returned an unexpected response. Refresh to check the record.',
    );
  return result.data;
}
