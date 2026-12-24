import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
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

function parseImageUrl(value: unknown, field: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string.`);
  }
  const trimmed = value.trim();
  const allowed =
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,');
  if (!allowed) {
    throw new BadRequestException(`${field} must be a valid image URL or base64 image.`);
  }
  if (trimmed.length > 3_500_000) {
    throw new BadRequestException(`${field} image is too large (max ~2.5 MB).`);
  }
  return trimmed;
}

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
  if (obj.sku !== undefined) {
    out.sku =
      obj.sku === null ? null : String(obj.sku).trim() || null;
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
  if (obj.stockQty !== undefined) {
    if (obj.stockQty === null || obj.stockQty === '') {
      out.stockQty = null;
    } else {
      const qty = Math.floor(Number(obj.stockQty));
      if (!Number.isFinite(qty) || qty < 0) {
        throw new BadRequestException('stockQty must be null or a non-negative integer.');
      }
      out.stockQty = qty;
    }
  }
  if (obj.inStock !== undefined) {
    if (typeof obj.inStock !== 'boolean') {
      throw new BadRequestException('inStock must be a boolean.');
    }
    out.inStock = obj.inStock;
  }
  if (obj.photoUrl !== undefined) {
    out.photoUrl = parseImageUrl(obj.photoUrl, 'photoUrl');
  }
  if (obj.photoUrls !== undefined) {
    if (!Array.isArray(obj.photoUrls) || obj.photoUrls.length > 5) {
      throw new BadRequestException(
        'photoUrls must be an array of at most 5 product images.',
      );
    }
    out.photoUrls = obj.photoUrls
      .map((item, idx) => parseImageUrl(item, `photoUrls[${idx}]`))
      .filter((u): u is string => typeof u === 'string' && u.length > 0);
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
  if (obj.description !== undefined) {
    out.description =
      obj.description === null ? null : String(obj.description).trim() || null;
  }
  if (obj.location !== undefined) {
    out.location =
      obj.location === null ? null : String(obj.location).trim() || null;
  }
  if (obj.address !== undefined) {
    out.address =
      obj.address === null ? null : String(obj.address).trim() || null;
  }
  if (obj.latitude !== undefined) {
    if (obj.latitude === null || obj.latitude === '') {
      out.latitude = null;
    } else {
      const lat = Number(obj.latitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        throw new BadRequestException('latitude must be between -90 and 90.');
      }
      out.latitude = lat;
    }
  }
  if (obj.longitude !== undefined) {
    if (obj.longitude === null || obj.longitude === '') {
      out.longitude = null;
    } else {
      const lng = Number(obj.longitude);
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new BadRequestException('longitude must be between -180 and 180.');
      }
      out.longitude = lng;
    }
  }
  if (obj.logoUrl !== undefined) {
    out.logoUrl = parseImageUrl(obj.logoUrl, 'logoUrl');
  }
  if (obj.photoUrls !== undefined) {
    if (!Array.isArray(obj.photoUrls) || obj.photoUrls.length > 5) {
      throw new BadRequestException('photoUrls must be an array of at most 5 images.');
    }
    out.photoUrls = obj.photoUrls
      .map((item, idx) => parseImageUrl(item, `photoUrls[${idx}]`))
      .filter((u): u is string => typeof u === 'string' && u.length > 0);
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
  getMyDashboard(
    @CurrentUser() actor: SafeUser,
    @Query('shopId') shopId?: string,
  ) {
    return this.shopsService.getMyDashboard(actor, shopId);
  }

  @Get('me/pricing-advisor')
  @Roles('SHOP_OWNER', 'ADMIN')
  getPricingAdvisor(
    @CurrentUser() actor: SafeUser,
    @Query('shopId') shopId?: string,
  ) {
    return this.shopsService.getPricingAdvisor(actor, shopId);
  }

  @Patch('me/credentials')
  @Roles('SHOP_OWNER', 'ADMIN')
  updateShopCredentials(
    @CurrentUser() actor: SafeUser,
    @Query('shopId') shopId: string | undefined,
    @Body() body: unknown,
  ) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.newPassword !== 'string') {
      throw new BadRequestException('newPassword is required.');
    }
    return this.shopsService.updateShopCredentials(actor, shopId, {
      currentPassword:
        typeof obj.currentPassword === 'string'
          ? obj.currentPassword
          : undefined,
      newPassword: obj.newPassword,
    });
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

  @Post('me/products/bulk')
  @Roles('SHOP_OWNER', 'ADMIN')
  bulkCreateProducts(@CurrentUser() actor: SafeUser, @Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (!Array.isArray(obj.products)) {
      throw new BadRequestException('products must be an array.');
    }
    const parsed = obj.products.map((row, idx) => {
      try {
        return parseProductInput(row, false) as UpsertProductInput;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid row.';
        throw new BadRequestException(`Row ${idx + 1}: ${msg}`);
      }
    });
    return this.shopsService.bulkCreateProducts(actor, parsed);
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
