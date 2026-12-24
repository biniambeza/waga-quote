import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  IS_OPTIONAL_AUTH_KEY,
  IS_PUBLIC_KEY,
  SAFE_USER_SELECT,
  type AuthenticatedRequest,
  type SafeUser,
} from '../users.constants.js';
import { TokenService } from '../services/token.service.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: TokenService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const isOptional = this.reflector.getAllAndOverride<boolean>(
      IS_OPTIONAL_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractBearerToken(request.headers.authorization);

    if (!token) {
      if (isOptional) return true;
      throw new UnauthorizedException('Missing Bearer access token.');
    }

    let payload;
    try {
      payload = this.tokenService.verifyAccessToken(token);
    } catch (error) {
      if (isOptional) return true;
      throw error;
    }

    // Load live user from DB so role changes, deactivations, or deletions apply immediately.
    const user = (await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: SAFE_USER_SELECT,
    })) as SafeUser | null;

    if (!user || !user.isActive) {
      if (isOptional) return true;
      throw new UnauthorizedException('Account is inactive or no longer exists.');
    }

    request.user = user;
    return true;
  }

  private extractBearerToken(
    header: string | string[] | undefined,
  ): string | null {
    if (typeof header !== 'string') {
      return null;
    }
    const [scheme, token] = header.trim().split(/\s+/);
    if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
      return null;
    }
    return token;
  }
}
