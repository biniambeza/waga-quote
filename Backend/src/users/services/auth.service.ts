import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { OtpDeliveryMode } from '../../mail/mail.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  RegisterShopInput,
  ResendOtpInput,
  UpgradeToShopInput,
  VerifyEmailInput,
} from '../dto/user.dto.js';
import { SAFE_USER_SELECT, type SafeUser } from '../users.constants.js';
import { OtpService } from './otp.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

function slugifyShopName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || 'shop';
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

export interface RegisterPendingResponse {
  requiresVerification: true;
  email: string;
  deliveryMode: OtpDeliveryMode;
  expiresInSeconds: number;
  cooldownSeconds: number;
  message: string;
  shop?: {
    id: string;
    slug: string;
    name: string;
    nameAm: string | null;
    location: string | null;
    deliveryFee: number | null;
    deliveryNote: string | null;
    createdAt: Date;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly otpService: OtpService,
  ) {}

  async register(input: RegisterInput): Promise<RegisterPendingResponse> {
    const existing = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, isEmailVerified: true },
    });
    if (existing) {
      throw new ConflictException(
        existing.isEmailVerified
          ? 'An account with this email already exists.'
          : 'This email is already registered but not verified. Request a new verification code.',
      );
    }

    const passwordHash = await this.passwordService.hash(input.password);

    try {
      await this.prisma.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
          role: input.role,
          isEmailVerified: false,
        },
        select: { id: true },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('An account with this email already exists.');
      }
      throw error;
    }

    const otpMeta = await this.otpService.issueRegisterOtp(input.email);
    return {
      requiresVerification: true,
      email: input.email,
      ...otpMeta,
      message:
        otpMeta.deliveryMode === 'resend'
          ? `We sent a 6-digit verification code to ${input.email}.`
          : `Verification code generated for ${input.email}. Check the backend terminal in local development.`,
    };
  }

  async registerShop(
    input: RegisterShopInput,
  ): Promise<RegisterPendingResponse> {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, isEmailVerified: true },
    });
    if (existingUser) {
      throw new ConflictException(
        existingUser.isEmailVerified
          ? 'An account with this email already exists.'
          : 'This email is already registered but not verified. Request a new verification code.',
      );
    }

    const baseSlug = slugifyShopName(input.shopName);
    const passwordHash = await this.passwordService.hash(input.password);

    const existingSlug = await this.prisma.shop.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });
    const slug = existingSlug
      ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
      : baseSlug;

    let shop;
    try {
      shop = await this.prisma.$transaction(async (tx) => {
        const createdShop = await tx.shop.create({
          data: {
            slug,
            name: input.shopName,
            nameAm: input.shopNameAm ?? null,
            location: input.location,
            deliveryFee: null,
            deliveryNote:
              'Delivery fee is confirmed by the shop owner based on distance.',
          },
        });

        await tx.user.create({
          data: {
            email: input.email,
            name: input.name,
            passwordHash,
            role: 'SHOP_OWNER',
            shopId: createdShop.id,
            isEmailVerified: false,
          },
          select: { id: true },
        });

        return createdShop;
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'An account or shop with these details already exists.',
        );
      }
      throw error;
    }

    const otpMeta = await this.otpService.issueRegisterOtp(input.email);
    return {
      requiresVerification: true,
      email: input.email,
      shop,
      ...otpMeta,
      message:
        otpMeta.deliveryMode === 'resend'
          ? `We sent a 6-digit verification code to ${input.email}.`
          : `Verification code generated for ${input.email}. Check the backend terminal in local development.`,
    };
  }

  async verifyEmail(input: VerifyEmailInput): Promise<{
    user: SafeUser;
    accessToken: string;
    expiresIn: number;
  }> {
    const existing = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: SAFE_USER_SELECT,
    });
    if (!existing) {
      throw new BadRequestException('No pending account found for this email.');
    }
    if (!existing.isActive) {
      throw new ForbiddenException(
        'This account has been deactivated. Contact an administrator.',
      );
    }

    if (!existing.isEmailVerified) {
      await this.otpService.verifyRegisterOtp(input.email, input.otp);
    }

    const user = (await this.prisma.user.update({
      where: { id: existing.id },
      data: { isEmailVerified: true },
      select: SAFE_USER_SELECT,
    })) as SafeUser;

    const tokens = this.tokenService.signAccessToken(user.id, user.role);
    return { user, ...tokens };
  }

  async resendOtp(input: ResendOtpInput): Promise<{
    sent: true;
    deliveryMode?: OtpDeliveryMode;
    expiresInSeconds?: number;
    cooldownSeconds?: number;
    message: string;
  }> {
    const existing = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true, isEmailVerified: true, isActive: true },
    });

    // Generic success when missing or already verified avoids email enumeration.
    if (!existing || !existing.isActive || existing.isEmailVerified) {
      return {
        sent: true,
        message:
          'If an unverified account exists for this email, a new verification code has been sent.',
      };
    }

    const otpMeta = await this.otpService.issueRegisterOtp(input.email);
    return {
      sent: true,
      ...otpMeta,
      message:
        otpMeta.deliveryMode === 'resend'
          ? `A new 6-digit verification code was sent to ${input.email}.`
          : `New verification code generated for ${input.email}. Check the backend terminal.`,
    };
  }

  async upgradeToShop(
    userId: string,
    input: UpgradeToShopInput,
  ): Promise<{
    user: SafeUser;
    shop: {
      id: string;
      slug: string;
      name: string;
      nameAm: string | null;
      location: string | null;
      deliveryFee: number | null;
      deliveryNote: string | null;
      createdAt: Date;
    };
    accessToken: string;
    expiresIn: number;
  }> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, shopId: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found.');
    }
    if (existing.shopId || existing.role === 'SHOP_OWNER') {
      throw new BadRequestException(
        'This account already has a shop dashboard.',
      );
    }

    const baseSlug = slugifyShopName(input.shopName);
    const existingSlug = await this.prisma.shop.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });
    const slug = existingSlug
      ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
      : baseSlug;

    const result = await this.prisma.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          slug,
          name: input.shopName,
          nameAm: input.shopNameAm ?? null,
          location: input.location,
          deliveryFee: null,
          deliveryNote:
            'Delivery fee is confirmed by the shop owner based on distance.',
        },
      });

      const user = (await tx.user.update({
        where: { id: userId },
        data: {
          role: existing.role === 'ADMIN' ? 'ADMIN' : 'SHOP_OWNER',
          shopId: shop.id,
        },
        select: SAFE_USER_SELECT,
      })) as SafeUser;

      return { shop, user };
    });

    const tokens = this.tokenService.signAccessToken(
      result.user.id,
      result.user.role,
    );
    return { ...result, ...tokens };
  }

  async login(input: LoginInput): Promise<{
    user: SafeUser;
    accessToken: string;
    expiresIn: number;
  }> {
    const found = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: {
        ...SAFE_USER_SELECT,
        passwordHash: true,
      },
    });

    // Always run scrypt verification even if the user does not exist,
    // preventing timing-based email enumeration.
    const valid = await this.passwordService.verify(
      input.password,
      found?.passwordHash,
    );

    if (!found || !valid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!found.isActive) {
      throw new ForbiddenException(
        'This account has been deactivated. Contact an administrator.',
      );
    }

    if (!found.isEmailVerified) {
      throw new ForbiddenException(
        'EMAIL_NOT_VERIFIED: Please verify your email with the 6-digit OTP code before signing in.',
      );
    }

    const user: SafeUser = {
      id: found.id,
      email: found.email,
      name: found.name,
      role: found.role,
      isActive: found.isActive,
      isEmailVerified: found.isEmailVerified,
      shopId: found.shopId,
      createdAt: found.createdAt,
      updatedAt: found.updatedAt,
    };

    const tokens = this.tokenService.signAccessToken(user.id, user.role);
    return { user, ...tokens };
  }

  async getMe(userId: string): Promise<SafeUser> {
    const user = (await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    })) as SafeUser | null;

    if (!user) {
      throw new NotFoundException('User not found.');
    }
    return user;
  }

  async updateMe(userId: string, name: string): Promise<SafeUser> {
    return (await this.prisma.user.update({
      where: { id: userId },
      data: { name },
      select: SAFE_USER_SELECT,
    })) as SafeUser;
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
  ): Promise<{ message: string }> {
    const found = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
    if (!found) {
      throw new NotFoundException('User not found.');
    }

    const matches = await this.passwordService.verify(
      input.currentPassword,
      found.passwordHash,
    );
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const passwordHash = await this.passwordService.hash(input.newPassword);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Password updated successfully.' };
  }
}
