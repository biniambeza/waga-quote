import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { MailService, type OtpDeliveryMode } from '../../mail/mail.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_EXPIRY_SECONDS = OTP_EXPIRY_MINUTES * 60;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;

@Injectable()
export class OtpService {
  private readonly secret: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {
    this.secret =
      process.env.OTP_SECRET ??
      process.env.JWT_SECRET ??
      randomBytes(32).toString('base64url');
  }

  async issueRegisterOtp(email: string): Promise<{
    deliveryMode: OtpDeliveryMode;
    expiresInSeconds: number;
    cooldownSeconds: number;
  }> {
    const normalizedEmail = email.trim().toLowerCase();

    // Enforce 60-second resend cooldown per email.
    const latest = await this.prisma.emailOtp.findFirst({
      where: { email: normalizedEmail, purpose: 'REGISTER_VERIFY' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });

    if (latest) {
      const elapsedSeconds = Math.floor(
        (Date.now() - latest.createdAt.getTime()) / 1000,
      );
      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
        throw new HttpException(
          `Please wait ${waitSeconds}s before requesting another verification code.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const code = randomInt(100000, 1000000).toString();
    const codeHash = this.hashCode(normalizedEmail, code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_SECONDS * 1000);

    // Invalidate any older unconsumed codes for this email and store the new hash.
    await this.prisma.$transaction([
      this.prisma.emailOtp.updateMany({
        where: {
          email: normalizedEmail,
          purpose: 'REGISTER_VERIFY',
          consumedAt: null,
        },
        data: { consumedAt: new Date() },
      }),
      this.prisma.emailOtp.create({
        data: {
          email: normalizedEmail,
          purpose: 'REGISTER_VERIFY',
          codeHash,
          maxAttempts: OTP_MAX_ATTEMPTS,
          expiresAt,
        },
      }),
    ]);

    const deliveryMode = await this.mailService.sendOtpEmail(
      normalizedEmail,
      code,
      OTP_EXPIRY_MINUTES,
    );

    return {
      deliveryMode,
      expiresInSeconds: OTP_EXPIRY_SECONDS,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    };
  }

  async verifyRegisterOtp(email: string, code: string): Promise<void> {
    const normalizedEmail = email.trim().toLowerCase();
    const record = await this.prisma.emailOtp.findFirst({
      where: {
        email: normalizedEmail,
        purpose: 'REGISTER_VERIFY',
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException(
        'No active verification code found. Please request a new code.',
      );
    }

    if (record.expiresAt.getTime() < Date.now()) {
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });
      throw new BadRequestException(
        'Verification code has expired. Please request a new code.',
      );
    }

    if (record.attempts >= record.maxAttempts) {
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });
      throw new BadRequestException(
        'Too many invalid attempts. Please request a new verification code.',
      );
    }

    const expectedBuf = Buffer.from(record.codeHash, 'hex');
    const actualBuf = Buffer.from(
      this.hashCode(normalizedEmail, code),
      'hex',
    );
    const valid =
      expectedBuf.length === actualBuf.length &&
      timingSafeEqual(expectedBuf, actualBuf);

    if (!valid) {
      const nextAttempts = record.attempts + 1;
      await this.prisma.emailOtp.update({
        where: { id: record.id },
        data: {
          attempts: nextAttempts,
          ...(nextAttempts >= record.maxAttempts
            ? { consumedAt: new Date() }
            : {}),
        },
      });
      const remaining = Math.max(0, record.maxAttempts - nextAttempts);
      throw new BadRequestException(
        remaining > 0
          ? `Invalid verification code. ${remaining} attempt(s) left.`
          : 'Too many invalid attempts. Please request a new verification code.',
      );
    }

    await this.prisma.emailOtp.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });
  }

  private hashCode(email: string, code: string): string {
    return createHmac('sha256', this.secret)
      .update(`${email}:REGISTER_VERIFY:${code}`)
      .digest('hex');
  }
}
