import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { type Session, sessionSchema } from './session';
import { cache } from 'react';
export const backend = process.env.API_URL || 'http://127.0.0.1:3001';
export const cookieName = 'careline_session';
export const requireSession = cache(async (): Promise<Session> => {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) redirect('/login');
  const result = await fetch(backend + '/auth/session', {
    headers: { Authorization: 'Bearer ' + token },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (result.status === 401) redirect('/login?expired=1');
  if (!result.ok) throw new Error('Unable to check session');
  return sessionSchema.parse(await result.json());
});
