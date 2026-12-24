import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../users/decorators/current-user.decorator.js';
import { Public } from '../users/decorators/public.decorator.js';
import { Roles } from '../users/decorators/roles.decorator.js';
import type { SafeUser } from '../users/users.constants.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Public()
  @Post()
  create(@Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.quoteId !== 'string' || !obj.quoteId.trim()) {
      throw new BadRequestException('quoteId is required.');
    }
    if (obj.deliveryMethod !== 'PICKUP' && obj.deliveryMethod !== 'DELIVERY') {
      throw new BadRequestException(
        'deliveryMethod must be "PICKUP" or "DELIVERY".',
      );
    }
    const customerNote =
      typeof obj.customerNote === 'string'
        ? obj.customerNote.slice(0, 300)
        : undefined;

    return this.ordersService.createOrder({
      quoteId: obj.quoteId.trim(),
      deliveryMethod: obj.deliveryMethod,
      customerNote,
    });
  }

  @Public()
  @Get(':referenceCode')
  getByReferenceCode(@Param('referenceCode') referenceCode: string) {
    return this.ordersService.getByReferenceCode(referenceCode);
  }

  @Patch(':id/decision')
  @Roles('SHOP_OWNER', 'ADMIN')
  decide(
    @CurrentUser() actor: SafeUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (obj.action !== 'CONFIRM' && obj.action !== 'REJECT') {
      throw new BadRequestException('action must be "CONFIRM" or "REJECT".');
    }
    const rejectionReason =
      typeof obj.rejectionReason === 'string' ? obj.rejectionReason : undefined;

    return this.ordersService.decideOrder(
      actor,
      id,
      obj.action,
      rejectionReason,
    );
  }
}
