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

    const userLat =
      typeof obj.userLat === 'number' && Number.isFinite(obj.userLat)
        ? obj.userLat
        : null;
    const userLng =
      typeof obj.userLng === 'number' && Number.isFinite(obj.userLng)
        ? obj.userLng
        : null;

    return this.quotesService.createQuote(
      {
        request: obj.request,
        shopSlug: typeof obj.shopSlug === 'string' ? obj.shopSlug : undefined,
        clarifications,
        userLat,
        userLng,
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

    const userLat =
      typeof obj.userLat === 'number' && Number.isFinite(obj.userLat)
        ? obj.userLat
        : null;
    const userLng =
      typeof obj.userLng === 'number' && Number.isFinite(obj.userLng)
        ? obj.userLng
        : null;

    return this.quotesService.createVoiceQuote(
      {
        audioBase64: obj.audioBase64,
        mimeType: obj.mimeType,
        shopSlug: typeof obj.shopSlug === 'string' ? obj.shopSlug : undefined,
        clarifications,
        userLat,
        userLng,
      },
      user,
    );
  }

  @OptionalAuth()
  @Post('ask')
  askShopAssistant(@Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.question !== 'string') {
      throw new BadRequestException('question must be a string.');
    }
    const userLat =
      typeof obj.userLat === 'number' && Number.isFinite(obj.userLat)
        ? obj.userLat
        : null;
    const userLng =
      typeof obj.userLng === 'number' && Number.isFinite(obj.userLng)
        ? obj.userLng
        : null;

    const history = Array.isArray(obj.history)
      ? obj.history
          .filter(
            (h): h is { role: 'user' | 'assistant'; text: string } =>
              Boolean(
                h &&
                  typeof h === 'object' &&
                  ((h as Record<string, unknown>).role === 'user' ||
                    (h as Record<string, unknown>).role === 'assistant') &&
                  typeof (h as Record<string, unknown>).text === 'string',
              ),
          )
          .slice(-6)
      : undefined;

    return this.quotesService.askShopAssistant(
      obj.question,
      typeof obj.shopSlug === 'string' && obj.shopSlug.trim()
        ? obj.shopSlug.trim()
        : undefined,
      userLat,
      userLng,
      history,
    );
  }

  @OptionalAuth()
  @Post('ask/voice')
  askShopAssistantVoice(@Body() body: unknown) {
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
    const userLat =
      typeof obj.userLat === 'number' && Number.isFinite(obj.userLat)
        ? obj.userLat
        : null;
    const userLng =
      typeof obj.userLng === 'number' && Number.isFinite(obj.userLng)
        ? obj.userLng
        : null;

    const history = Array.isArray(obj.history)
      ? obj.history
          .filter(
            (h): h is { role: 'user' | 'assistant'; text: string } =>
              Boolean(
                h &&
                  typeof h === 'object' &&
                  ((h as Record<string, unknown>).role === 'user' ||
                    (h as Record<string, unknown>).role === 'assistant') &&
                  typeof (h as Record<string, unknown>).text === 'string',
              ),
          )
          .slice(-6)
      : undefined;

    return this.quotesService.askShopAssistantVoice({
      audioBase64: obj.audioBase64,
      mimeType: obj.mimeType,
      shopSlug:
        typeof obj.shopSlug === 'string' && obj.shopSlug.trim()
          ? obj.shopSlug.trim()
          : undefined,
      userLat,
      userLng,
      history,
    });
  }

  @OptionalAuth()
  @Post('broadcast')
  broadcastQuote(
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
    const userLat =
      typeof obj.userLat === 'number' && Number.isFinite(obj.userLat)
        ? obj.userLat
        : null;
    const userLng =
      typeof obj.userLng === 'number' && Number.isFinite(obj.userLng)
        ? obj.userLng
        : null;
    return this.quotesService.broadcastQuote(
      {
        request: obj.request,
        buyerEmail:
          typeof obj.buyerEmail === 'string' ? obj.buyerEmail : undefined,
        buyerAddress:
          typeof obj.buyerAddress === 'string' ? obj.buyerAddress : undefined,
        userLat,
        userLng,
      },
      user,
    );
  }

  @OptionalAuth()
  @Post('broadcast/voice')
  broadcastQuoteVoice(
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
    return this.quotesService.broadcastQuoteVoice(
      {
        audioBase64: obj.audioBase64,
        mimeType: obj.mimeType,
        buyerEmail:
          typeof obj.buyerEmail === 'string' ? obj.buyerEmail : undefined,
      },
      user,
    );
  }

  @OptionalAuth()
  @Post('from-image')
  extractFromImage(
    @Body() body: unknown,
    @OptionalCurrentUser() user: SafeUser | null,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.imageBase64 !== 'string' || !obj.imageBase64.trim()) {
      throw new BadRequestException('imageBase64 is required.');
    }
    if (typeof obj.mimeType !== 'string' || !obj.mimeType.trim()) {
      throw new BadRequestException('mimeType is required.');
    }
    return this.quotesService.extractFromMaterialImage(
      {
        imageBase64: obj.imageBase64,
        mimeType: obj.mimeType,
        autoBroadcast: Boolean(obj.autoBroadcast),
        buyerEmail:
          typeof obj.buyerEmail === 'string' ? obj.buyerEmail : undefined,
      },
      user,
    );
  }

  @Post(':id/reply-email')
  @Roles('SHOP_OWNER', 'ADMIN')
  replyByEmail(
    @CurrentUser() actor: SafeUser,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.replyMessage !== 'string') {
      throw new BadRequestException('replyMessage must be a string.');
    }
    return this.quotesService.replyToQuoteByEmail(actor, id, obj.replyMessage);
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
