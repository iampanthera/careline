import { z } from 'zod';
import { patientActions } from './permissions';

const identity = z.object({ email: z.string().min(1), role: z.enum(['admin', 'user']) });
const exp = z.int().positive();
// Ignore grants for newer features while checking the wire format strictly.
const permissions = z
  .array(z.string().min(1))
  .transform((grants) => patientActions.filter((action) => grants.includes(action)));
export const sessionSchema = identity.extend({ exp, permissions });
export const upstreamLogin = z.object({ user: identity, token: z.string().min(1) });
export const loginResponse = z.object({ user: identity, exp });
export type Session = z.infer<typeof sessionSchema>;
