import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../users/decorators/current-user.decorator.js';
import { Public } from '../users/decorators/public.decorator.js';
import { Roles } from '../users/decorators/roles.decorator.js';
import type { SafeUser } from '../users/users.constants.js';
import { SubscriptionsService } from './subscriptions.service.js';

@Controller()
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Public()
  @Get('plans')
  listPlans() {
    return this.subscriptionsService.listPlans();
  }

  @Get('subscriptions/me')
  @Roles('SHOP_OWNER', 'ADMIN')
  getMySubscription(@CurrentUser() actor: SafeUser) {
    return this.subscriptionsService.getMySubscription(actor);
  }

  @Post('subscriptions/select')
  @Roles('SHOP_OWNER', 'ADMIN')
  selectPlan(@CurrentUser() actor: SafeUser, @Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.planTier !== 'string') {
      throw new BadRequestException('planTier must be a string.');
    }
    return this.subscriptionsService.selectPlan(actor, obj.planTier.trim().toUpperCase());
  }
}
