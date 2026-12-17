import { Global, Module } from '@nestjs/common';

export const APP_CONFIG = Symbol('AppConfig');
export type AppConfig = ReturnType<typeof readEnvironment>;

const units = { s: 1, m: 60, h: 3600, d: 86400 };
function ttlSeconds(value: string) {
  const match = /^([1-9]\d{0,5})(s|m|h|d)$/.exec(value);
  if (!match) throw new Error('JWT_TTL must be a duration such as 30m or 1h');
  return Number(match[1]) * units[match[2] as keyof typeof units];
}

export function readEnvironment(env: NodeJS.ProcessEnv) {
  const port = Number(env.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1–65535');
  const secret = env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('Set JWT_SECRET to at least 32 characters');
  const chaos = env.CHAOS_ENABLED ?? 'true';
  if (chaos !== 'true' && chaos !== 'false') throw new Error('CHAOS_ENABLED must be true or false');
  if (
    !env.DATABASE_URL ||
    !URL.canParse(env.DATABASE_URL) ||
    !['postgres:', 'postgresql:'].includes(new URL(env.DATABASE_URL).protocol)
  ) {
    throw new Error('Set DATABASE_URL to a PostgreSQL connection string');
  }
  return Object.freeze({
    port,
    jwtSecret: secret,
    ttlSeconds: ttlSeconds(env.JWT_TTL ?? '1h'),
    chaosEnabled: chaos === 'true',
  });
}

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => readEnvironment(process.env) }],
  exports: [APP_CONFIG],
})
export class ConfigModule {}
