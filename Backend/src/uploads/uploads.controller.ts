import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { Roles } from '../users/decorators/roles.decorator.js';
import { CloudinaryService } from './cloudinary.service.js';

@Controller('uploads')
export class UploadsController {
  constructor(private readonly cloudinary: CloudinaryService) {}

  @Post('image')
  @Roles('SHOP_OWNER', 'ADMIN')
  uploadImage(@Body() body: unknown) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new BadRequestException('Request body must be a JSON object.');
    }
    const obj = body as Record<string, unknown>;
    if (typeof obj.image !== 'string' || !obj.image.trim()) {
      throw new BadRequestException('image is required.');
    }
    const folder =
      typeof obj.folder === 'string' && obj.folder.trim()
        ? obj.folder.trim().replace(/[^a-zA-Z0-9/_-]/g, '')
        : 'waga-quote';

    return this.cloudinary.uploadImage(obj.image, folder);
  }
}
