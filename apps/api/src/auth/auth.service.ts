import { APP_CONFIG, type AppConfig } from '../config';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hashSync } from 'bcrypt';
import { Database } from '../database/database.module';
import type { LoginDto } from './login.dto';
import type { Role } from '@prisma/client';

// Keep database enum values internal. The HTTP and JWT contracts use lower case.
export const apiRoles = {
  ADMIN: 'admin',
  USER: 'user',
} as const satisfies Record<Role, Lowercase<Role>>;

export type Principal = {
  sub: string;
  email: string;
  role: (typeof apiRoles)[Role];
  exp: number;
  permissions: readonly string[];
};

@Injectable()
export class AuthService {
  // Do comparable work for an unknown email and an incorrect password.
  private readonly fallbackHash = hashSync('invalid account', 12);

  constructor(
    private readonly db: Database,
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'ttlSeconds'>,
  ) {}
  // The account or its grants may have changed since sign-in.
  async principal(sub: string, exp: number): Promise<Principal> {
    const user = await this.db.user.findUnique({
      where: { id: sub },
      select: { email: true, role: true, policy: { select: { permissions: true } } },
    });
    if (!user) throw new UnauthorizedException('Account no longer available');
    return {
      sub,
      exp,
      email: user.email,
      role: apiRoles[user.role],
      permissions: user.policy.permissions,
    };
  }

  async login({ email, password }: LoginDto, short = false) {
    const account = await this.db.user.findUnique({ where: { email } });
    const valid = await compare(password, account?.passwordHash ?? this.fallbackHash);
    if (!account || !valid || Buffer.byteLength(password) > 72)
      throw new UnauthorizedException('Incorrect email or password');
    const user = { email: account.email, role: apiRoles[account.role] };
    const token = await this.jwt.signAsync(
      { sub: account.id, ...user },
      { expiresIn: short ? Math.min(5, this.config.ttlSeconds) : this.config.ttlSeconds },
    );
    return { token, user };
  }
}
