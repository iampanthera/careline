import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { hashSync } from 'bcrypt';
import { Database } from '../database/database.module';
import { AuthService } from './auth.service';
import { PermissionsGuard } from './access';

const credentials = { email: 'a@example.com', password: 'password' };
const findUnique = jest.fn();
const jwt = new JwtService({ secret: 'unit-test-secret' });
const service = new AuthService({ user: { findUnique } } as unknown as Database, jwt, {
  ttlSeconds: 3600,
});
const account = {
  id: 'abc',
  email: credentials.email,
  role: 'ADMIN',
  passwordHash: hashSync(credentials.password, 4),
};

it.each([
  ['ADMIN', 'admin'],
  ['USER', 'user'],
])(
  'returns and signs the public role for %s and supports shorter sessions',
  async (stored, role) => {
    findUnique.mockResolvedValue({ ...account, role: stored });
    const { token, user } = await service.login(credentials, true);
    expect(user).toEqual({ email: account.email, role });
    const claims = jwt.verify(token);
    expect(claims).toMatchObject({ sub: account.id, ...user });
    expect(claims.exp - claims.iat).toBe(5);
    expect(claims).not.toHaveProperty('passwordHash');
    expect(claims).not.toHaveProperty('permissions');
  },
);
it.each([account, null])('rejects wrong password and unknown accounts', async (value) => {
  findUnique.mockResolvedValue(value);
  await expect(service.login({ ...credentials, password: 'incorrect' })).rejects.toThrow(
    UnauthorizedException,
  );
});
it('rejects a session when the account no longer exists', async () => {
  findUnique.mockResolvedValueOnce(null);
  await expect(service.principal(account.id, 123)).rejects.toThrow(UnauthorizedException);
});
it('requires the specific action regardless of other grants', () => {
  const guard = new PermissionsGuard({
    getAllAndOverride: () => 'patients.edit',
  } as unknown as Reflector);
  const check = (permissions?: string[]) =>
    guard.canActivate({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user: permissions ? { permissions } : undefined }),
      }),
    } as unknown as ExecutionContext);
  expect(() => check()).toThrow(UnauthorizedException);
  expect(() => check([])).toThrow(ForbiddenException);
  expect(() => check(['patients.create'])).toThrow(ForbiddenException);
  expect(check(['patients.edit'])).toBe(true);
});
