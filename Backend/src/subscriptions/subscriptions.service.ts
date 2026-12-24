import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SafeUser } from '../users/users.constants.js';

export const PLAN_TIERS = ['STARTER', 'PRO', 'ENTERPRISE'] as const;
export type AppPlanTier = (typeof PLAN_TIERS)[number];

const PAID_DAYS = 30;

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPlans() {
    const [plans, totalShops, activeSubs] = await Promise.all([
      this.prisma.subscriptionPlan.findMany({
        orderBy: { priceMonthly: 'asc' },
      }),
      this.prisma.shop.count(),
      this.prisma.shopSubscription.findMany({
        where: { status: 'ACTIVE' },
        select: { plan: { select: { tier: true } } },
      }),
    ]);

    const countByTier: Record<string, number> = {
      STARTER: 0,
      PRO: 0,
      ENTERPRISE: 0,
    };
    for (const sub of activeSubs) {
      countByTier[sub.plan.tier] = (countByTier[sub.plan.tier] ?? 0) + 1;
    }

    const effectiveTotal = Math.max(1, totalShops);

    return plans.map((plan) => {
      const aheadCount =
        plan.tier === 'ENTERPRISE'
          ? 0
          : plan.tier === 'PRO'
            ? countByTier.ENTERPRISE
            : countByTier.ENTERPRISE + countByTier.PRO;
      const estimatedPosition = aheadCount + 1;
      const topPercent = Math.min(
        100,
        Math.max(
          plan.searchRankPct,
          Math.ceil((estimatedPosition / (effectiveTotal + 1)) * 100),
        ),
      );

      return {
        ...plan,
        isUnlimitedProducts: plan.maxProducts < 0,
        isUnlimitedQuotes: plan.maxQuotesMo < 0,
        marketStats: {
          totalShops,
          shopsOnThisPlan: countByTier[plan.tier] ?? 0,
          estimatedPosition,
          displayTopPct: plan.tier === 'STARTER' ? 100 : plan.searchRankPct,
          computedTopPct: topPercent,
          visibilityLabel:
            plan.tier === 'ENTERPRISE'
              ? `Top ${plan.searchRankPct}% · #${estimatedPosition} priority zone`
              : plan.tier === 'PRO'
                ? `Top ${plan.searchRankPct}% · Boosted above Starter shops`
                : 'Standard search listing',
        },
      };
    });
  }

  async getMySubscription(actor: SafeUser, shopId?: string) {
    const resolvedShopId = shopId || actor.shopId;
    if (!resolvedShopId) {
      throw new ForbiddenException(
        'Register a shop first to view your subscription plan.',
      );
    }

    const [subscription, productsCount, quotesThisMonth] = await Promise.all([
      this.prisma.shopSubscription.findUnique({
        where: { shopId: resolvedShopId },
        include: { plan: true },
      }),
      this.prisma.product.count({ where: { shopId: resolvedShopId } }),
      this.prisma.quote.count({
        where: {
          shopId: resolvedShopId,
          createdAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
    ]);

    return {
      subscription,
      usage: {
        productsCount,
        maxProducts: subscription?.plan.maxProducts ?? 25,
        quotesThisMonth,
        maxQuotesMo: subscription?.plan.maxQuotesMo ?? 100,
      },
    };
  }

  async selectPlan(actor: SafeUser, rawTier: string, shopId?: string) {
    const resolvedShopId = shopId || actor.shopId;
    if (!resolvedShopId) {
      throw new ForbiddenException(
        'Register a shop first before selecting a subscription package.',
      );
    }

    const shop = await this.prisma.shop.findUnique({
      where: { id: resolvedShopId },
      select: { id: true, ownerId: true },
    });
    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }
    if (
      actor.role !== 'ADMIN' &&
      shop.ownerId !== actor.id &&
      actor.shopId !== shop.id
    ) {
      throw new ForbiddenException('You do not own this shop.');
    }

    if (!PLAN_TIERS.includes(rawTier as AppPlanTier)) {
      throw new BadRequestException(
        `planTier must be one of: ${PLAN_TIERS.join(', ')}.`,
      );
    }
    const tier = rawTier as AppPlanTier;

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { tier },
    });
    if (!plan) {
      throw new NotFoundException(`Subscription plan "${tier}" not found.`);
    }

    const now = new Date();
    const endsAt = new Date(now.getTime() + PAID_DAYS * 24 * 60 * 60 * 1000);
    const paymentRef =
      plan.priceMonthly === 0
        ? `STARTER-FREE-${Date.now()}`
        : `UPGRADE-${tier}-${Date.now()}`;

    const subscription = await this.prisma.shopSubscription.upsert({
      where: { shopId: resolvedShopId },
      update: {
        planId: plan.id,
        status: plan.priceMonthly === 0 ? 'ACTIVE' : 'PENDING_PAYMENT',
        startsAt: now,
        endsAt,
        paymentRef,
      },
      create: {
        shopId: resolvedShopId,
        planId: plan.id,
        status: plan.priceMonthly === 0 ? 'ACTIVE' : 'PENDING_PAYMENT',
        startsAt: now,
        endsAt,
        paymentRef,
      },
      include: { plan: true },
    });

    return {
      subscription,
      requiresPayment: plan.priceMonthly > 0,
      message:
        plan.priceMonthly === 0
          ? `Switched to ${plan.name} (free forever).`
          : `Proceed to Chapa checkout to activate ${plan.name}.`,
    };
  }
}
