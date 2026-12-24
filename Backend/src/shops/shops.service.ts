import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordService } from '../users/services/password.service.js';
import type { SafeUser } from '../users/users.constants.js';

export interface UpsertProductInput {
  nameEn: string;
  nameAm: string;
  sku?: string | null;
  aliases?: string[];
  unit: string;
  unitAm?: string | null;
  price: number;
  stockQty?: number | null;
  inStock?: boolean;
  photoUrl?: string | null;
  photoUrls?: string[];
}

export interface UpdateShopInput {
  name?: string;
  nameAm?: string | null;
  description?: string | null;
  location?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  logoUrl?: string | null;
  photoUrls?: string[];
  deliveryFee?: number | null;
  deliveryNote?: string | null;
}

@Injectable()
export class ShopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async listPublicShops() {
    const shops = await this.prisma.shop.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        nameAm: true,
        description: true,
        location: true,
        address: true,
        latitude: true,
        longitude: true,
        logoUrl: true,
        photoUrls: true,
        deliveryFee: true,
        deliveryNote: true,
        createdAt: true,
        _count: { select: { products: true } },
      },
    });
    return shops.map(({ _count, ...rest }) => ({
      ...rest,
      productCount: _count.products,
    }));
  }

  async getPublicShopBySlug(slug: string) {
    const shop = await this.prisma.shop.findUnique({
      where: { slug },
      include: {
        products: {
          orderBy: { nameEn: 'asc' },
        },
      },
    });
    if (!shop) {
      throw new NotFoundException(`Shop "${slug}" not found.`);
    }
    return shop;
  }

  async getMyDashboard(actor: SafeUser, requestedShopId?: string) {
    const ownedShops =
      actor.role === 'ADMIN'
        ? await this.prisma.shop.findMany({
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              slug: true,
              name: true,
              location: true,
              logoUrl: true,
              subscription: { select: { status: true, plan: { select: { name: true, tier: true } } } },
            },
          })
        : await this.prisma.shop.findMany({
            where: {
              OR: [
                { ownerId: actor.id },
                ...(actor.shopId ? [{ id: actor.shopId }] : []),
              ],
            },
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              slug: true,
              name: true,
              location: true,
              logoUrl: true,
              subscription: { select: { status: true, plan: { select: { name: true, tier: true } } } },
            },
          });

    const shopId = await this.resolveOwnerShopId(actor, requestedShopId);
    const startOfMonth = new Date(
      new Date().getFullYear(),
      new Date().getMonth(),
      1,
    );

    const [shop, quotesThisMonth] = await Promise.all([
      this.prisma.shop.findUnique({
        where: { id: shopId },
        include: {
          subscription: { include: { plan: true } },
          products: { orderBy: { nameEn: 'asc' } },
          orders: {
            include: { quote: true },
            orderBy: { createdAt: 'desc' },
            take: 50,
          },
          quotes: {
            orderBy: { createdAt: 'desc' },
            take: 50,
          },
        },
      }),
      this.prisma.quote.count({
        where: { shopId, createdAt: { gte: startOfMonth } },
      }),
    ]);

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    const pendingOrders = shop.orders.filter((o) => o.status === 'PENDING').length;
    const confirmedOrders = shop.orders.filter((o) => o.status === 'CONFIRMED').length;
    const escalations = shop.quotes.filter((q) => q.status === 'NEEDS_OWNER');
    const outOfStockCount = shop.products.filter(
      (p) => !p.inStock || (p.stockQty !== null && p.stockQty <= 0),
    ).length;

    return {
      shop: {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        nameAm: shop.nameAm,
        description: shop.description,
        location: shop.location,
        address: shop.address,
        latitude: shop.latitude,
        longitude: shop.longitude,
        logoUrl: shop.logoUrl,
        photoUrls: shop.photoUrls,
        deliveryFee: shop.deliveryFee,
        deliveryNote: shop.deliveryNote,
        loginUsername: shop.loginUsername,
        mustChangeShopPassword: shop.mustChangeShopPassword,
        createdAt: shop.createdAt,
      },
      shops: ownedShops,
      subscription: shop.subscription,
      usage: {
        productsCount: shop.products.length,
        maxProducts: shop.subscription?.plan.maxProducts ?? 25,
        quotesThisMonth,
        maxQuotesMo: shop.subscription?.plan.maxQuotesMo ?? 100,
      },
      stats: {
        productsCount: shop.products.length,
        outOfStockCount,
        pendingOrdersCount: pendingOrders,
        confirmedOrdersCount: confirmedOrders,
        quotesCount: shop.quotes.length,
        escalationsCount: escalations.length,
      },
      products: shop.products,
      orders: shop.orders,
      quotes: shop.quotes,
      escalations,
    };
  }

  async updateMyShop(actor: SafeUser, input: UpdateShopInput) {
    const shopId = await this.resolveOwnerShopId(actor);
    const data: Record<string, unknown> = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.nameAm !== undefined) data.nameAm = input.nameAm;
    if (input.description !== undefined) data.description = input.description;
    if (input.location !== undefined) data.location = input.location;
    if (input.address !== undefined) data.address = input.address;
    if (input.latitude !== undefined) data.latitude = input.latitude;
    if (input.longitude !== undefined) data.longitude = input.longitude;
    if (input.logoUrl !== undefined) data.logoUrl = input.logoUrl;
    if (input.photoUrls !== undefined) data.photoUrls = input.photoUrls;
    if (input.deliveryFee !== undefined) {
      if (
        input.deliveryFee !== null &&
        (!Number.isFinite(input.deliveryFee) || input.deliveryFee < 0)
      ) {
        throw new BadRequestException(
          'deliveryFee must be null (unknown) or a non-negative number.',
        );
      }
      data.deliveryFee = input.deliveryFee;
    }
    if (input.deliveryNote !== undefined) data.deliveryNote = input.deliveryNote;

    return this.prisma.shop.update({
      where: { id: shopId },
      data,
    });
  }

  async createProduct(actor: SafeUser, input: UpsertProductInput) {
    const shopId = await this.resolveOwnerShopId(actor);

    const [subscription, currentCount] = await Promise.all([
      this.prisma.shopSubscription.findUnique({
        where: { shopId },
        include: { plan: true },
      }),
      this.prisma.product.count({ where: { shopId } }),
    ]);

    const maxProducts = subscription?.plan.maxProducts ?? 25;
    if (maxProducts > 0 && currentCount >= maxProducts) {
      throw new ForbiddenException(
        `Product limit reached (${currentCount}/${maxProducts}) for your current package. Upgrade your subscription plan to add more products.`,
      );
    }

    const stockQty =
      input.stockQty === undefined ? null : input.stockQty;
    const inStock =
      input.inStock !== undefined
        ? input.inStock
        : stockQty === null
          ? true
          : stockQty > 0;

    const photoUrls = input.photoUrls ?? (input.photoUrl ? [input.photoUrl] : []);
    const primaryPhoto = input.photoUrl ?? photoUrls[0] ?? null;

    return this.prisma.product.create({
      data: {
        shopId,
        nameEn: input.nameEn,
        nameAm: input.nameAm,
        sku: input.sku ?? null,
        aliases: input.aliases ?? [],
        unit: input.unit,
        unitAm: input.unitAm ?? null,
        price: input.price,
        stockQty,
        inStock,
        photoUrl: primaryPhoto,
        photoUrls,
        priceUpdatedAt: new Date(),
      },
    });
  }

  async bulkCreateProducts(actor: SafeUser, items: UpsertProductInput[]) {
    const shopId = await this.resolveOwnerShopId(actor);
    if (!items.length) {
      throw new BadRequestException('Provide at least one product row to import.');
    }
    if (items.length > 500) {
      throw new BadRequestException('Maximum 500 products per bulk import.');
    }

    const [subscription, currentCount] = await Promise.all([
      this.prisma.shopSubscription.findUnique({
        where: { shopId },
        include: { plan: true },
      }),
      this.prisma.product.count({ where: { shopId } }),
    ]);

    const maxProducts = subscription?.plan.maxProducts ?? 25;
    if (maxProducts > 0 && currentCount + items.length > maxProducts) {
      const remaining = Math.max(0, maxProducts - currentCount);
      throw new ForbiddenException(
        `Import exceeds your plan limit (${currentCount}/${maxProducts} used, ${remaining} slot(s) remaining). Upgrade your package or import fewer rows.`,
      );
    }

    const now = new Date();
    const created = await this.prisma.$transaction(
      items.map((input) => {
        const stockQty = input.stockQty === undefined ? null : input.stockQty;
        const inStock =
          input.inStock !== undefined
            ? input.inStock
            : stockQty === null
              ? true
              : stockQty > 0;
        const photoUrls = input.photoUrls ?? (input.photoUrl ? [input.photoUrl] : []);
        const primaryPhoto = input.photoUrl ?? photoUrls[0] ?? null;

        return this.prisma.product.create({
          data: {
            shopId,
            nameEn: input.nameEn,
            nameAm: input.nameAm,
            sku: input.sku ?? null,
            aliases: input.aliases ?? [],
            unit: input.unit,
            unitAm: input.unitAm ?? null,
            price: input.price,
            stockQty,
            inStock,
            photoUrl: primaryPhoto,
            photoUrls,
            priceUpdatedAt: now,
          },
        });
      }),
    );

    return {
      importedCount: created.length,
      products: created,
    };
  }

  async updateProduct(
    actor: SafeUser,
    productId: string,
    input: Partial<UpsertProductInput>,
  ) {
    const shopId = await this.resolveOwnerShopId(actor);
    const existing = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!existing || existing.shopId !== shopId) {
      throw new NotFoundException('Product not found in your shop.');
    }

    const data: Record<string, unknown> = {};
    if (input.nameEn !== undefined) data.nameEn = input.nameEn;
    if (input.nameAm !== undefined) data.nameAm = input.nameAm;
    if (input.sku !== undefined) data.sku = input.sku;
    if (input.aliases !== undefined) data.aliases = input.aliases;
    if (input.unit !== undefined) data.unit = input.unit;
    if (input.unitAm !== undefined) data.unitAm = input.unitAm;
    if (input.stockQty !== undefined) {
      data.stockQty = input.stockQty;
      if (input.inStock === undefined && input.stockQty !== null) {
        data.inStock = input.stockQty > 0;
      }
    }
    if (input.inStock !== undefined) data.inStock = input.inStock;
    if (input.photoUrls !== undefined) {
      data.photoUrls = input.photoUrls;
      data.photoUrl = input.photoUrls[0] ?? null;
    } else if (input.photoUrl !== undefined) {
      data.photoUrl = input.photoUrl;
    }
    if (input.price !== undefined) {
      data.price = input.price;
      data.priceUpdatedAt = new Date();
    }

    return this.prisma.product.update({
      where: { id: productId },
      data,
    });
  }

  async deleteProduct(actor: SafeUser, productId: string) {
    const shopId = await this.resolveOwnerShopId(actor);
    const existing = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, shopId: true },
    });
    if (!existing || existing.shopId !== shopId) {
      throw new NotFoundException('Product not found in your shop.');
    }

    await this.prisma.product.delete({ where: { id: productId } });
    return { deleted: true, id: productId };
  }

  async updateShopCredentials(
    actor: SafeUser,
    shopId: string | undefined,
    input: { currentPassword?: string; newPassword: string },
  ) {
    const resolvedShopId = await this.resolveOwnerShopId(actor, shopId);
    const shop = await this.prisma.shop.findUnique({
      where: { id: resolvedShopId },
      select: { id: true, loginUsername: true, loginPasswordHash: true },
    });
    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    if (input.newPassword.length < 8) {
      throw new BadRequestException(
        'New shop password must be at least 8 characters.',
      );
    }

    if (shop.loginPasswordHash && input.currentPassword) {
      const valid = await this.passwordService.verify(
        input.currentPassword,
        shop.loginPasswordHash,
      );
      if (!valid) {
        throw new UnauthorizedException('Current shop password is incorrect.');
      }
    }

    const nextHash = await this.passwordService.hash(input.newPassword);
    await this.prisma.shop.update({
      where: { id: resolvedShopId },
      data: {
        loginPasswordHash: nextHash,
        mustChangeShopPassword: false,
      },
    });

    return {
      loginUsername: shop.loginUsername,
      mustChangeShopPassword: false,
      message: 'Shop login password updated successfully.',
    };
  }

  async resolveOwnerShopId(
    actor: SafeUser,
    requestedShopId?: string,
  ): Promise<string> {
    if (requestedShopId) {
      const target = await this.prisma.shop.findUnique({
        where: { id: requestedShopId },
        select: { id: true, ownerId: true },
      });
      if (!target) {
        throw new NotFoundException('Shop not found.');
      }
      if (
        actor.role === 'ADMIN' ||
        target.ownerId === actor.id ||
        actor.shopId === target.id
      ) {
        return target.id;
      }
      throw new ForbiddenException('You do not have access to this shop.');
    }

    if (actor.shopId) {
      return actor.shopId;
    }

    const firstOwned = await this.prisma.shop.findFirst({
      where: actor.role === 'ADMIN' ? {} : { ownerId: actor.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (firstOwned) {
      return firstOwned.id;
    }

    throw new ForbiddenException(
      'You have not registered a shop yet. Register a shop to access a dashboard.',
    );
  }

  async getPricingAdvisor(actor: SafeUser, requestedShopId?: string) {
    const shopId = await this.resolveOwnerShopId(actor, requestedShopId);

    const [shopProducts, marketProducts] = await Promise.all([
      this.prisma.product.findMany({
        where: { shopId },
        orderBy: { nameEn: 'asc' },
      }),
      this.prisma.product.findMany({
        where: { shopId: { not: shopId }, inStock: true },
        select: { nameEn: true, unit: true, price: true },
      }),
    ]);

    const marketByKey = new Map<string, number[]>();
    for (const mp of marketProducts) {
      const key = `${mp.nameEn.toLowerCase()}::${mp.unit.toLowerCase()}`;
      const list = marketByKey.get(key) ?? [];
      list.push(mp.price);
      marketByKey.set(key, list);
    }

    const recommendations = shopProducts.map((p) => {
      const key = `${p.nameEn.toLowerCase()}::${p.unit.toLowerCase()}`;
      const peerPrices = marketByKey.get(key) ?? [];
      const marketAvg =
        peerPrices.length > 0
          ? Math.round(peerPrices.reduce((a, b) => a + b, 0) / peerPrices.length)
          : null;
      const marketMin = peerPrices.length > 0 ? Math.min(...peerPrices) : null;
      const diffVsAvgPct =
        marketAvg && marketAvg > 0
          ? Math.round(((p.price - marketAvg) / marketAvg) * 100)
          : null;

      let status: 'RESTOCK_URGENT' | 'OVERPRICED' | 'LOWEST' | 'COMPETITIVE' =
        'COMPETITIVE';
      let advice = 'Priced competitively against market listings.';

      if (!p.inStock || p.stockQty === 0) {
        status = 'RESTOCK_URGENT';
        advice = 'Out of stock — restock soon to appear in buyer comparisons.';
      } else if (typeof p.stockQty === 'number' && p.stockQty <= 25) {
        status = 'RESTOCK_URGENT';
        advice = `Low stock (${p.stockQty} left) — restock before running out.`;
      } else if (diffVsAvgPct !== null && diffVsAvgPct > 4) {
        status = 'OVERPRICED';
        advice = `${diffVsAvgPct}% above market average (${marketAvg?.toLocaleString('en-US')} ETB). Consider lowering toward ${marketAvg?.toLocaleString('en-US')} ETB to win more quotes.`;
      } else if (marketMin !== null && p.price <= marketMin) {
        status = 'LOWEST';
        advice = 'You offer the lowest in-stock price on WagaQuote for this item.';
      }

      return {
        productId: p.id,
        nameEn: p.nameEn,
        unit: p.unit,
        yourPrice: p.price,
        stockQty: p.stockQty,
        inStock: p.inStock,
        photoUrl: p.photoUrl,
        marketAvg,
        marketMin,
        diffVsAvgPct,
        competitorCount: peerPrices.length,
        status,
        advice,
      };
    });

    return {
      shopId,
      totalChecked: recommendations.length,
      overpricedCount: recommendations.filter((r) => r.status === 'OVERPRICED').length,
      restockCount: recommendations.filter((r) => r.status === 'RESTOCK_URGENT').length,
      lowestCount: recommendations.filter((r) => r.status === 'LOWEST').length,
      recommendations,
    };
  }
}
