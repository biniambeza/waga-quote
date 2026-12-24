import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { Public } from '../users/decorators/public.decorator.js';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Public()
  @Get(':txRef')
  getSummary(@Param('txRef') txRef: string) {
    return this.paymentsService.getPaymentSummary(txRef);
  }

  @Public()
  @Post('chapa/initialize')
  initialize(@Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.shopId !== 'string' || typeof obj.planTier !== 'string') {
      throw new BadRequestException('shopId and planTier are required.');
    }
    if (typeof obj.email !== 'string' || !obj.email.includes('@')) {
      throw new BadRequestException('Valid email is required.');
    }
    return this.paymentsService.initializeChapaPayment({
      shopId: obj.shopId,
      planTier: obj.planTier.trim().toUpperCase(),
      email: obj.email.trim().toLowerCase(),
      userId: typeof obj.userId === 'string' ? obj.userId : null,
      firstName: typeof obj.firstName === 'string' ? obj.firstName : undefined,
      lastName: typeof obj.lastName === 'string' ? obj.lastName : undefined,
    });
  }

  @Public()
  @Get('chapa/verify/:txRef')
  verify(@Param('txRef') txRef: string) {
    return this.paymentsService.verifyAndActivatePayment(txRef, false);
  }

  @Public()
  @Post('chapa/confirm-sandbox/:txRef')
  @HttpCode(200)
  confirmSandbox(@Param('txRef') txRef: string) {
    return this.paymentsService.verifyAndActivatePayment(txRef, true);
  }

  @Public()
  @Post('chapa/webhook')
  @HttpCode(200)
  webhook(
    @Body() body: unknown,
    @Headers('x-chapa-signature') signature?: string,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { ok: true, ignored: true };
    }
    return this.paymentsService.handleChapaWebhook(
      body as Record<string, unknown>,
      signature,
    );
  }
}
