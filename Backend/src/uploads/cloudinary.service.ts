import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';

export interface UploadImageResult {
  url: string;
  publicId: string | null;
  provider: 'cloudinary' | 'inline';
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);

  isConfigured(): boolean {
    return Boolean(
      process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
        process.env.CLOUDINARY_API_KEY?.trim() &&
        process.env.CLOUDINARY_API_SECRET?.trim(),
    );
  }

  async uploadImage(
    dataUrlOrUrl: string,
    folder = 'waga-quote',
  ): Promise<UploadImageResult> {
    const trimmed = dataUrlOrUrl.trim();
    const isHttp = trimmed.startsWith('https://') || trimmed.startsWith('http://');
    const isDataImage =
      trimmed.startsWith('data:image/png;base64,') ||
      trimmed.startsWith('data:image/jpeg;base64,') ||
      trimmed.startsWith('data:image/webp;base64,');

    if (!isHttp && !isDataImage) {
      throw new BadRequestException(
        'Provide a valid http(s) URL or PNG/JPEG/WEBP base64 data URL.',
      );
    }

    if (!this.isConfigured()) {
      return {
        url: trimmed,
        publicId: null,
        provider: 'inline',
      };
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
    const timestamp = Math.floor(Date.now() / 1000).toString();

    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = createHash('sha1').update(paramsToSign).digest('hex');

    const form = new FormData();
    form.append('file', trimmed);
    form.append('api_key', apiKey);
    form.append('timestamp', timestamp);
    form.append('folder', folder);
    form.append('signature', signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      {
        method: 'POST',
        body: form,
      },
    );

    const payload = (await response.json().catch(() => null)) as {
      secure_url?: string;
      public_id?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok || !payload?.secure_url) {
      this.logger.error(`Cloudinary upload failed: ${JSON.stringify(payload)}`);
      const rawMessage = payload?.error?.message || '';
      const isPermissionError =
        response.status === 403 || /missing permissions/i.test(rawMessage);
      throw new ServiceUnavailableException(
        isPermissionError
          ? 'Cloudinary API key is missing upload ("create") permission. Enable upload access on your key in Cloudinary Settings -> Access Keys.'
          : rawMessage || 'Cloudinary image upload failed.',
      );
    }

    return {
      url: payload.secure_url,
      publicId: payload.public_id ?? null,
      provider: 'cloudinary',
    };
  }
}
