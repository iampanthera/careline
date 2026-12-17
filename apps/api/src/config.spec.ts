import { readEnvironment } from './config';

const env = { JWT_SECRET: 's'.repeat(32), DATABASE_URL: 'postgresql://localhost/clinic' };
it('parses settings once and preserves the local assessment defaults', () => {
  expect(readEnvironment(env)).toMatchObject({ port: 3001, ttlSeconds: 3600, chaosEnabled: true });
  expect(
    readEnvironment({ ...env, PORT: '4050', JWT_TTL: '3m', CHAOS_ENABLED: 'false' }),
  ).toMatchObject({ port: 4050, ttlSeconds: 180, chaosEnabled: false });
});
it.each([
  ['JWT_TTL', '0h'],
  ['PORT', '-1'],
  ['CHAOS_ENABLED', 'yes'],
  ['DATABASE_URL', 'bad-url'],
  ['JWT_SECRET', 'short'],
])('rejects invalid %s on startup', (field, value) => {
  expect(() => readEnvironment({ ...env, [field]: value })).toThrow(field);
});
