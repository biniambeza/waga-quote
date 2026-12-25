import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, randomInt } from 'node:crypto';
import { MailService, type OtpDeliveryMode } from '../../mail/mail.service.js';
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

function generateShopUsername(slug: string): string {
  const prefix = slug.replace(/[^a-z0-9]/g, '').slice(0, 8) || 'shop';
  const suffix = randomInt(1000, 10000);
  return `${prefix}-${suffix}`;
}

function generateShopPassword(): string {
  const raw = randomBytes(6).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'A');
  return `Wq${raw.slice(0, 6)}9!`;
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
  shopCredentials?: {
    username: string;
    password: string;
  };
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    private readonly otpService: OtpService,
    private readonly mailService: MailService,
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
    const loginUsername = generateShopUsername(baseSlug);
    const loginPasswordPlain = generateShopPassword();
    const loginPasswordHash = await this.passwordService.hash(loginPasswordPlain);

    const existingSlug = await this.prisma.shop.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });
    const slug = existingSlug
      ? `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`
      : baseSlug;

    let shop;
    let userRecord;
    let requiresPayment = false;
    try {
      const txResult = await this.prisma.$transaction(async (tx) => {
        const createdShop = await tx.shop.create({
          data: {
            slug,
            name: input.shopName,
            nameAm: input.shopNameAm ?? null,
            description: input.description ?? null,
            location: input.location,
            address: input.address ?? null,
            latitude: input.latitude ?? null,
            longitude: input.longitude ?? null,
            logoUrl: input.logoUrl ?? null,
            photoUrls: input.photoUrls ?? [],
            loginUsername,
            loginPasswordHash,
            mustChangeShopPassword: true,
            deliveryFee: null,
            deliveryNote:
              'Delivery fee is confirmed by the shop owner based on distance.',
          },
        });

        const selectedTier = input.planTier ?? 'STARTER';
        const plan = await tx.subscriptionPlan.findUnique({
          where: { tier: selectedTier },
        });
        const isPaid = (plan?.priceMonthly ?? 0) > 0;

        if (plan) {
          const now = new Date();
          await tx.shopSubscription.create({
            data: {
              shopId: createdShop.id,
              planId: plan.id,
              status: isPaid ? 'PENDING_PAYMENT' : 'ACTIVE',
              startsAt: isPaid ? null : now,
              endsAt: isPaid
                ? null
                : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
              paymentRef: isPaid
                ? `PENDING-${selectedTier}-${Date.now()}`
                : `STARTER-FREE-${Date.now()}`,
            },
          });
        }

        const createdUser = await tx.user.create({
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

        await tx.shop.update({
          where: { id: createdShop.id },
          data: { ownerId: createdUser.id },
        });

        return { createdShop, createdUser, isPaid };
      });
      shop = txResult.createdShop;
      userRecord = txResult.createdUser;
      requiresPayment = txResult.isPaid;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          'An account or shop with these details already exists.',
        );
      }
      throw error;
    }

    if (requiresPayment) {
      return {
        requiresVerification: true,
        requiresPayment: true,
        userId: userRecord.id,
        planTier: input.planTier ?? 'PRO',
        email: input.email,
        shop,
        shopCredentials: {
          username: loginUsername,
          password: loginPasswordPlain,
        },
        deliveryMode: 'console',
        expiresInSeconds: 600,
        cooldownSeconds: 60,
        message: 'Proceed to Chapa checkout to activate your subscription.',
      } as RegisterPendingResponse;
    }

    const otpMeta = await this.otpService.issueRegisterOtp(input.email);
    return {
      requiresVerification: true,
      email: input.email,
      shop,
      shopCredentials: {
        username: loginUsername,
        password: loginPasswordPlain,
      },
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
    requiresPayment: boolean;
    planTier: string;
    shopCredentials?: {
      username: string;
      password: string;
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

    const existingShopsCount = await this.prisma.shop.count({
      where: {
        OR: [
          { ownerId: userId },
          ...(existing.shopId ? [{ id: existing.shopId }] : []),
        ],
      },
    });
    const isAdditionalShop = existingShopsCount >= 1;

    const selectedTier =
      input.planTier ?? (isAdditionalShop ? 'PRO' : 'STARTER');

    if (isAdditionalShop && selectedTier === 'STARTER') {
      throw new BadRequestException(
        'Additional shops require a paid package (PRO or ENTERPRISE) with Chapa payment. The free Starter plan is limited to 1 shop per account.',
      );
    }

    const baseSlug = slugifyShopName(input.shopName);
    const loginUsername = generateShopUsername(baseSlug);
    const loginPasswordPlain = generateShopPassword();
    const loginPasswordHash = await this.passwordService.hash(loginPasswordPlain);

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
          description: input.description ?? null,
          location: input.location,
          address: input.address ?? null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          logoUrl: input.logoUrl ?? null,
          photoUrls: input.photoUrls ?? [],
          loginUsername,
          loginPasswordHash,
          mustChangeShopPassword: true,
          ownerId: userId,
          deliveryFee: null,
          deliveryNote:
            'Delivery fee is confirmed by the shop owner based on distance.',
        },
      });

      const plan = await tx.subscriptionPlan.findUnique({
        where: { tier: selectedTier },
      });
      if (plan) {
        const now = new Date();
        await tx.shopSubscription.create({
          data: {
            shopId: shop.id,
            planId: plan.id,
            status: plan.priceMonthly === 0 ? 'ACTIVE' : 'PENDING_PAYMENT',
            startsAt: plan.priceMonthly === 0 ? now : null,
            endsAt:
              plan.priceMonthly === 0
                ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
                : null,
            paymentRef:
              plan.priceMonthly === 0
                ? `STARTER-FREE-${Date.now()}`
                : `PENDING-${selectedTier}-${Date.now()}`,
          },
        });
      }

      const user = (await tx.user.update({
        where: { id: userId },
        data: {
          role: existing.role === 'ADMIN' ? 'ADMIN' : 'SHOP_OWNER',
          shopId: existing.shopId ?? shop.id,
        },
        select: SAFE_USER_SELECT,
      })) as SafeUser;

      return { shop, user, requiresPayment: (plan?.priceMonthly ?? 0) > 0 };
    });

    // Always email the newly generated shop login credentials via nodemailer right away.
    const frontendBase = (process.env.FRONTEND_URL ?? 'http://localhost:3000')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    const mode = await this.mailService
      .sendCredentialsEmail({
        toEmail: result.user.email,
        shopName: result.shop.name,
        planName: selectedTier,
        tempPassword: '(Use your existing account password)',
        shopUsername: loginUsername,
        shopTempPassword: loginPasswordPlain,
        loginUrl: `${frontendBase}/dashboard`,
      })
      .catch((error: unknown) => {
        this.logger.error(
          `Failed to email shop credentials to ${result.user.email}: ${error instanceof Error ? error.message : String(error)}`,
        );
        return 'failed' as const;
      });
    this.logger.log(
      `Shop credentials email for "${result.shop.name}" (${result.user.email}) -> mode=${mode}`,
    );

    const tokens = this.tokenService.signAccessToken(
      result.user.id,
      result.user.role,
    );
    return {
      shop: result.shop,
      user: result.user,
      shopCredentials: {
        username: loginUsername,
        password: loginPasswordPlain,
      },
      requiresPayment: result.requiresPayment,
      planTier: selectedTier,
      ...tokens,
    };
  }

  async shopLogin(username: string, password: string, actor: SafeUser) {
    const normalized = username.trim().toLowerCase();
    const shop = await this.prisma.shop.findUnique({
      where: { loginUsername: normalized },
      include: { owner: { select: SAFE_USER_SELECT } },
    });

    const valid = await this.passwordService.verify(
      password,
      shop?.loginPasswordHash,
    );

    if (!shop || !valid) {
      throw new UnauthorizedException('Invalid shop username or password.');
    }

    if (
      actor.role !== 'ADMIN' &&
      shop.ownerId !== actor.id &&
      actor.shopId !== shop.id
    ) {
      throw new ForbiddenException(
        'This shop does not belong to your account. Sign in with the owner account that created it.',
      );
    }

    if (!shop.owner || !shop.owner.isActive) {
      throw new ForbiddenException(
        'The owner account for this shop is inactive.',
      );
    }

    const user = actor;
    const tokens = this.tokenService.signAccessToken(user.id, user.role);

    return {
      user,
      shop: {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        location: shop.location,
        loginUsername: shop.loginUsername,
        mustChangeShopPassword: shop.mustChangeShopPassword,
      },
      ...tokens,
    };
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
      mustChangePassword: found.mustChangePassword,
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
      data: { passwordHash, mustChangePassword: false },
    });

    return { message: 'Password updated successfully.' };
  }
}
