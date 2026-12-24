import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { GeminiService } from '../gemini/gemini.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SafeUser } from '../users/users.constants.js';
import { calculateQuote } from './quote-calculator.js';

const DEFAULT_SHOP_SLUG = 'addis-build-supply';
const QUOTE_VALIDITY_HOURS = 48;
const EXAMPLE_PROMPT =
  'Example: "20 bags Dangote cement, 10 pcs rebar 12mm" or "20 ከረጢት ዳንጎቴ ሲሚንቶ እና 10 ባለ 12 ብረት"';

export interface CreateQuoteInput {
  request: string;
  shopSlug?: string;
  clarifications?: string[];
}

export interface CreateVoiceQuoteInput {
  audioBase64: string;
  mimeType: string;
  shopSlug?: string;
  clarifications?: string[];
}

@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geminiService: GeminiService,
  ) {}

  async createQuote(input: CreateQuoteInput, user: SafeUser | null) {
    const slug = input.shopSlug?.trim() || DEFAULT_SHOP_SLUG;
    const shop = await this.prisma.shop.findUnique({
      where: { slug },
      include: { products: { orderBy: { nameEn: 'asc' } } },
    });

    if (!shop) {
      throw new NotFoundException(`Shop "${slug}" not found.`);
    }

    const trimmed = input.request.trim();
    if (trimmed.length < 2) {
      return {
        quote: null,
        status: 'NEEDS_CLARIFICATION' as const,
        message: 'Please tell us which construction materials and quantities you need.',
        examplePrompt: EXAMPLE_PROMPT,
      };
    }

    const extracted = await this.geminiService.extractItems(
      trimmed,
      shop.products,
      input.clarifications,
    );

    if (extracted.isNonsense || extracted.items.length === 0) {
      if (extracted.discountRequested) {
        const calc = calculateQuote([], true, shop.products, shop.deliveryFee);
        const validUntil = new Date(
          Date.now() + QUOTE_VALIDITY_HOURS * 60 * 60 * 1000,
        );
        const quote = await this.prisma.quote.create({
          data: {
            shopId: shop.id,
            userId: user?.id ?? null,
            rawRequest: trimmed,
            itemsJson: calc.items as unknown as Prisma.InputJsonValue,
            subtotal: calc.subtotal,
            deliveryFee: calc.deliveryFee,
            total: calc.total,
            validUntil,
            status: 'NEEDS_OWNER',
            notes: calc.notes,
          },
        });
        return {
          quote,
          status: 'NEEDS_OWNER' as const,
          escalations: calc.escalations,
          message:
            'Discount requests cannot be approved automatically. Sent to the shop owner.',
        };
      }

      return {
        quote: null,
        status: 'NEEDS_CLARIFICATION' as const,
        message:
          'I could not find any construction materials in that message. Please try again with item names and quantities.',
        examplePrompt: EXAMPLE_PROMPT,
      };
    }

    const calc = calculateQuote(
      extracted.items,
      extracted.discountRequested,
      shop.products,
      shop.deliveryFee,
    );

    const validUntil = new Date(
      Date.now() + QUOTE_VALIDITY_HOURS * 60 * 60 * 1000,
    );

    const quote = await this.prisma.quote.create({
      data: {
        shopId: shop.id,
        userId: user?.id ?? null,
        rawRequest:
          input.clarifications && input.clarifications.length > 0
            ? `${trimmed}\n[Clarification] ${input.clarifications.join(' | ')}`
            : trimmed,
        itemsJson: calc.items as unknown as Prisma.InputJsonValue,
        subtotal: calc.subtotal,
        deliveryFee: calc.deliveryFee,
        total: calc.total,
        validUntil,
        status: calc.status,
        notes: [
          ...calc.notes,
          ...(shop.deliveryFee === null
            ? ['Delivery fee is unknown and must be confirmed by the shop owner.']
            : []),
        ],
      },
    });

    const message =
      calc.status === 'NEEDS_CLARIFICATION'
        ? 'I need a quick clarification before finalizing your quote.'
        : calc.status === 'NEEDS_OWNER'
          ? 'Some items or discount requests need the shop owner’s answer. Verified items are calculated below.'
          : 'Your quote is ready from the shop’s live price list.';

    return {
      quote,
      status: calc.status,
      clarifications: calc.clarifications,
      escalations: calc.escalations,
      message,
      shop: {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        nameAm: shop.nameAm,
        deliveryFee: shop.deliveryFee,
        deliveryNote: shop.deliveryNote,
      },
    };
  }

  async createVoiceQuote(input: CreateVoiceQuoteInput, user: SafeUser | null) {
    const transcript = await this.geminiService.transcribeAudio(
      input.audioBase64,
      input.mimeType,
    );
    const result = await this.createQuote(
      {
        request: transcript,
        shopSlug: input.shopSlug,
        clarifications: input.clarifications,
      },
      user,
    );
    return {
      transcript,
      ...result,
    };
  }

  async getMyQuotes(user: SafeUser) {
    return this.prisma.quote.findMany({
      where: { userId: user.id },
      include: {
        shop: { select: { id: true, slug: true, name: true, nameAm: true } },
        orders: {
          select: { id: true, referenceCode: true, status: true },
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async getQuoteById(id: string) {
    const quote = await this.prisma.quote.findUnique({
      where: { id },
      include: {
        shop: {
          select: {
            id: true,
            slug: true,
            name: true,
            nameAm: true,
            deliveryFee: true,
            deliveryNote: true,
          },
        },
      },
    });
    if (!quote) {
      throw new NotFoundException('Quote not found.');
    }
    return quote;
  }

  async answerEscalation(
    actor: SafeUser,
    quoteId: string,
    ownerNote: string,
  ) {
    if (!ownerNote.trim()) {
      throw new BadRequestException('ownerNote is required.');
    }
    const quote = await this.prisma.quote.findUnique({
      where: { id: quoteId },
      select: { id: true, shopId: true, notes: true },
    });
    if (!quote) {
      throw new NotFoundException('Quote not found.');
    }
    if (actor.role !== 'ADMIN' && actor.shopId !== quote.shopId) {
      throw new ForbiddenException(
        'You can only answer escalated quotes for your own shop.',
      );
    }

    return this.prisma.quote.update({
      where: { id: quoteId },
      data: {
        ownerNote: ownerNote.trim(),
        status: 'READY',
        notes: [...quote.notes, `Owner reply: ${ownerNote.trim()}`],
      },
    });
  }
}
