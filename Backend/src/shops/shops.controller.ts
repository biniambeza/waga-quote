import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../users/decorators/current-user.decorator.js';
import { Public } from '../users/decorators/public.decorator.js';
import { Roles } from '../users/decorators/roles.decorator.js';
import type { SafeUser } from '../users/users.constants.js';
import {
  ShopsService,
  type UpdateShopInput,
  type UpsertProductInput,
} from './shops.service.js';

function parseProductInput(
  body: unknown,
  partial = false,
): Partial<UpsertProductInput> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Request body must be a JSON object.');
  }
  const obj = body as Record<string, unknown>;
  const out: Partial<UpsertProductInput> = {};

  if (!partial || obj.nameEn !== undefined) {
    if (typeof obj.nameEn !== 'string' || !obj.nameEn.trim()) {
      throw new BadRequestException('nameEn is required.');
    }
    out.nameEn = obj.nameEn.trim();
  }
  if (!partial || obj.nameAm !== undefined) {
    if (typeof obj.nameAm !== 'string' || !obj.nameAm.trim()) {
      throw new BadRequestException('nameAm is required.');
    }
    out.nameAm = obj.nameAm.trim();
  }
  if (!partial || obj.unit !== undefined) {
    if (typeof obj.unit !== 'string' || !obj.unit.trim()) {
      throw new BadRequestException('unit is required.');
    }
    out.unit = obj.unit.trim();
  }
  if (obj.unitAm !== undefined) {
    out.unitAm =
      obj.unitAm === null
        ? null
        : typeof obj.unitAm === 'string'
          ? obj.unitAm.trim() || null
          : null;
  }
  if (obj.aliases !== undefined) {
    if (Array.isArray(obj.aliases)) {
      out.aliases = obj.aliases
        .filter((a): a is string => typeof a === 'string')
        .map((a) => a.trim())
        .filter(Boolean);
    } else if (typeof obj.aliases === 'string') {
      out.aliases = obj.aliases
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
    }
  }
  if (!partial || obj.price !== undefined) {
    const num = Number(obj.price);
    if (!Number.isFinite(num) || num <= 0) {
      throw new BadRequestException('price must be a positive number.');
    }
    out.price = Math.round(num * 100) / 100;
  }

  return out;
}

function parseUpdateShopInput(body: unknown): UpdateShopInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('Request body must be a JSON object.');
  }
  const obj = body as Record<string, unknown>;
  const out: UpdateShopInput = {};

  if (obj.name !== undefined) {
    if (typeof obj.name !== 'string' || obj.name.trim().length < 2) {
      throw new BadRequestException('name must be at least 2 characters.');
    }
    out.name = obj.name.trim();
  }
  if (obj.nameAm !== undefined) {
    out.nameAm =
      obj.nameAm === null ? null : String(obj.nameAm).trim() || null;
  }
  if (obj.location !== undefined) {
    out.location =
      obj.location === null ? null : String(obj.location).trim() || null;
  }
  if (obj.deliveryFee !== undefined) {
    if (obj.deliveryFee === null || obj.deliveryFee === '') {
      out.deliveryFee = null;
    } else {
      const fee = Number(obj.deliveryFee);
      if (!Number.isFinite(fee) || fee < 0) {
        throw new BadRequestException(
          'deliveryFee must be null (unknown) or a non-negative number.',
        );
      }
      out.deliveryFee = Math.round(fee * 100) / 100;
    }
  }
  if (obj.deliveryNote !== undefined) {
    out.deliveryNote =
      obj.deliveryNote === null
        ? null
        : String(obj.deliveryNote).trim() || null;
  }

  return out;
}

@Controller('shops')
export class ShopsController {
  constructor(private readonly shopsService: ShopsService) {}

  @Public()
  @Get()
  listPublic() {
    return this.shopsService.listPublicShops();
  }

  @Get('me/dashboard')
  @Roles('SHOP_OWNER', 'ADMIN')
  getMyDashboard(@CurrentUser() actor: SafeUser) {
    return this.shopsService.getMyDashboard(actor);
  }

  @Patch('me')
  @Roles('SHOP_OWNER', 'ADMIN')
  updateMyShop(@CurrentUser() actor: SafeUser, @Body() body: unknown) {
    return this.shopsService.updateMyShop(actor, parseUpdateShopInput(body));
  }

  @Post('me/products')
  @Roles('SHOP_OWNER', 'ADMIN')
  createProduct(@CurrentUser() actor: SafeUser, @Body() body: unknown) {
    return this.shopsService.createProduct(
      actor,
      parseProductInput(body, false) as UpsertProductInput,
    );
  }

  @Patch('me/products/:productId')
  @Roles('SHOP_OWNER', 'ADMIN')
  updateProduct(
    @CurrentUser() actor: SafeUser,
    @Param('productId') productId: string,
    @Body() body: unknown,
  ) {
    return this.shopsService.updateProduct(
      actor,
      productId,
      parseProductInput(body, true),
    );
  }

  @Delete('me/products/:productId')
  @Roles('SHOP_OWNER', 'ADMIN')
  deleteProduct(
    @CurrentUser() actor: SafeUser,
    @Param('productId') productId: string,
  ) {
    return this.shopsService.deleteProduct(actor, productId);
  }

  @Public()
  @Get(':slug')
  getBySlug(@Param('slug') slug: string) {
    return this.shopsService.getPublicShopBySlug(slug);
  }
}
