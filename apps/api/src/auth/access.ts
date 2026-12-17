import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { isUUID } from 'class-validator';
import { apiRoles, AuthService, type Principal } from './auth.service';

export const Public = () => SetMetadata('public', true);
type Permission = 'patients.create' | 'patients.edit' | 'patients.delete';
export const RequirePermission = Reflector.createDecorator<Permission>();
const tokenRoles = Object.values(apiRoles);
type TokenClaims = Pick<Principal, 'sub' | 'email' | 'role' | 'exp'>;
type AuthRequest = Request & { user?: Principal };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}
  async canActivate(context: ExecutionContext) {
    if (
      this.reflector.getAllAndOverride<boolean>('public', [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException('Authentication required');
    let user: TokenClaims;
    try {
      user = await this.jwt.verifyAsync<TokenClaims>(token, { algorithms: ['HS256'] });
      if (
        !Number.isInteger(user.exp) ||
        !isUUID(user.sub) ||
        !user.email ||
        !tokenRoles.includes(user.role)
      )
        throw new Error();
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
    // Database errors must not masquerade as expired credentials.
    request.user = await this.auth.principal(user.sub, user.exp);
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const required = this.reflector.getAllAndOverride(RequirePermission, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (required === undefined) return true;
    const { user } = context.switchToHttp().getRequest<AuthRequest>();
    if (!user) throw new UnauthorizedException();
    if (!user.permissions.includes(required))
      throw new ForbiddenException('You do not have permission for this action.');
    return true;
  }
}
