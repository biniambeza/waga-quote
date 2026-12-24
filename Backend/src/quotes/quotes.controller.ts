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
import { OptionalAuth } from '../users/decorators/optional-auth.decorator.js';
import { OptionalCurrentUser } from '../users/decorators/optional-current-user.decorator.js';
import { Public } from '../users/decorators/public.decorator.js';
import { Roles } from '../users/decorators/roles.decorator.js';
import type { SafeUser } from '../users/users.constants.js';
import { QuotesService } from './quotes.service.js';

@Controller('quotes')
export class QuotesController {
  constructor(private readonly quotesService: QuotesService) {}

  @OptionalAuth()
  @Post()
  createQuote(
    @Body() body: unknown,
    @OptionalCurrentUser() user: SafeUser | null,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.request !== 'string') {
      throw new BadRequestException('request must be a string.');
    }
    const clarifications = Array.isArray(obj.clarifications)
      ? obj.clarifications.filter((c): c is string => typeof c === 'string')
      : undefined;

    return this.quotesService.createQuote(
      {
        request: obj.request,
        shopSlug: typeof obj.shopSlug === 'string' ? obj.shopSlug : undefined,
        clarifications,
      },
      user,
    );
  }

  @OptionalAuth()
  @Post('voice')
  createVoiceQuote(
    @Body() body: unknown,
    @OptionalCurrentUser() user: SafeUser | null,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.audioBase64 !== 'string' || !obj.audioBase64.trim()) {
      throw new BadRequestException('audioBase64 is required.');
    }
    if (typeof obj.mimeType !== 'string' || !obj.mimeType.trim()) {
      throw new BadRequestException('mimeType is required.');
    }
    const clarifications = Array.isArray(obj.clarifications)
      ? obj.clarifications.filter((c): c is string => typeof c === 'string')
      : undefined;

    return this.quotesService.createVoiceQuote(
      {
        audioBase64: obj.audioBase64,
        mimeType: obj.mimeType,
        shopSlug: typeof obj.shopSlug === 'string' ? obj.shopSlug : undefined,
        clarifications,
      },
      user,
    );
  }

  @Get('my')
  getMyQuotes(@CurrentUser() user: SafeUser) {
    return this.quotesService.getMyQuotes(user);
  }

  @Public()
  @Get(':id')
  getById(@Param('id') id: string) {
    return this.quotesService.getQuoteById(id);
  }

  @Patch(':id/answer')
  @Roles('SHOP_OWNER', 'ADMIN')
  answerEscalation(
    @CurrentUser() actor: SafeUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.ownerNote !== 'string') {
      throw new BadRequestException('ownerNote must be a string.');
    }
    return this.quotesService.answerEscalation(actor, id, obj.ownerNote);
  }
}
