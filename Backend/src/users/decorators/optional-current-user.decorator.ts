import {
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import type { AuthenticatedRequest, SafeUser } from '../users.constants.js';

export const OptionalCurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): SafeUser | null => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.user ?? null;
  },
);
