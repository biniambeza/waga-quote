import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SafeUser } from '../users/users.constants.js';

function generateReferenceCode(): string {
  const token = randomBytes(3).toString('hex').toUpperCase();
  return `WQ-${token}`;
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrder(input: {
    quoteId: string;
    deliveryMethod: 'PICKUP' | 'DELIVERY';
    customerNote?: string;
  }) {
    const quote = await this.prisma.quote.findUnique({
      where: { id: input.quoteId },
      include: { shop: true },
    });
    if (!quote) {
      throw new NotFoundException('Quote not found.');
    }

    if (quote.validUntil.getTime() < Date.now()) {
      throw new BadRequestException(
        'This quote has expired. Please request a fresh quote.',
      );
    }

    let referenceCode = generateReferenceCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const exists = await this.prisma.order.findUnique({
        where: { referenceCode },
        select: { id: true },
      });
      if (!exists) break;
      referenceCode = generateReferenceCode();
    }

    return this.prisma.order.create({
      data: {
        shopId: quote.shopId,
        quoteId: quote.id,
        referenceCode,
        deliveryMethod: input.deliveryMethod,
        status: 'PENDING',
        customerNote: input.customerNote?.trim() || null,
      },
      include: {
        quote: true,
        shop: {
          select: { id: true, slug: true, name: true, nameAm: true },
        },
      },
    });
  }

  async getByReferenceCode(referenceCode: string) {
    const order = await this.prisma.order.findUnique({
      where: { referenceCode: referenceCode.trim().toUpperCase() },
      include: {
        quote: true,
        shop: {
          select: { id: true, slug: true, name: true, nameAm: true, location: true },
        },
      },
    });
    if (!order) {
      throw new NotFoundException(
        `No order found with reference code "${referenceCode}".`,
      );
    }
    return order;
  }

  async decideOrder(
    actor: SafeUser,
    orderId: string,
    action: 'CONFIRM' | 'REJECT',
    rejectionReason?: string,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    if (actor.role !== 'ADMIN' && actor.shopId !== order.shopId) {
      throw new ForbiddenException(
        'You can only approve or reject orders for your own shop.',
      );
    }

    if (action === 'REJECT') {
      const reason = rejectionReason?.trim();
      if (!reason) {
        throw new BadRequestException(
          'A rejectionReason is required when rejecting an order.',
        );
      }
      return this.prisma.order.update({
        where: { id: orderId },
        data: { status: 'REJECTED', rejectionReason: reason },
        include: { quote: true },
      });
    }

    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'CONFIRMED', rejectionReason: null },
      include: { quote: true },
    });
  }
}
