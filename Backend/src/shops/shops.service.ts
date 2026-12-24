import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SafeUser } from '../users/users.constants.js';

export interface UpsertProductInput {
  nameEn: string;
  nameAm: string;
  aliases?: string[];
  unit: string;
  unitAm?: string | null;
  price: number;
}

export interface UpdateShopInput {
  name?: string;
  nameAm?: string | null;
  location?: string | null;
  deliveryFee?: number | null;
  deliveryNote?: string | null;
}

@Injectable()
export class ShopsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublicShops() {
    const shops = await this.prisma.shop.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        nameAm: true,
        location: true,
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

  async getMyDashboard(actor: SafeUser) {
    const shopId = await this.resolveOwnerShopId(actor);
    const shop = await this.prisma.shop.findUnique({
      where: { id: shopId },
      include: {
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
    });

    if (!shop) {
      throw new NotFoundException('Shop not found.');
    }

    const pendingOrders = shop.orders.filter((o) => o.status === 'PENDING').length;
    const confirmedOrders = shop.orders.filter((o) => o.status === 'CONFIRMED').length;
    const escalations = shop.quotes.filter((q) => q.status === 'NEEDS_OWNER');

    return {
      shop: {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        nameAm: shop.nameAm,
        location: shop.location,
        deliveryFee: shop.deliveryFee,
        deliveryNote: shop.deliveryNote,
        createdAt: shop.createdAt,
      },
      stats: {
        productsCount: shop.products.length,
        pendingOrdersCount: pendingOrders,
        confirmedOrdersCount: confirmedOrders,
        escalationsCount: escalations.length,
      },
      products: shop.products,
      orders: shop.orders,
      escalations,
    };
  }

  async updateMyShop(actor: SafeUser, input: UpdateShopInput) {
    const shopId = await this.resolveOwnerShopId(actor);
    const data: Record<string, unknown> = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.nameAm !== undefined) data.nameAm = input.nameAm;
    if (input.location !== undefined) data.location = input.location;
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
    return this.prisma.product.create({
      data: {
        shopId,
        nameEn: input.nameEn,
        nameAm: input.nameAm,
        aliases: input.aliases ?? [],
        unit: input.unit,
        unitAm: input.unitAm ?? null,
        price: input.price,
        priceUpdatedAt: new Date(),
      },
    });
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
    if (input.aliases !== undefined) data.aliases = input.aliases;
    if (input.unit !== undefined) data.unit = input.unit;
    if (input.unitAm !== undefined) data.unitAm = input.unitAm;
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

  async resolveOwnerShopId(actor: SafeUser): Promise<string> {
    if (actor.shopId) {
      return actor.shopId;
    }
    if (actor.role === 'ADMIN') {
      const firstShop = await this.prisma.shop.findFirst({
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      if (!firstShop) {
        throw new NotFoundException('No shops exist yet.');
      }
      return firstShop.id;
    }
    throw new ForbiddenException(
      'You have not registered a shop yet. Register a shop to access a dashboard.',
    );
  }
}
