import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac, randomBytes } from 'node:crypto';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordService } from '../users/services/password.service.js';
import { TokenService } from '../users/services/token.service.js';
import { SAFE_USER_SELECT, type SafeUser } from '../users/users.constants.js';

function generateTempPassword(): string {
  // Meets strong password rules: uppercase + lowercase + digit + symbol
  const raw = randomBytes(6).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'A');
  return `Wg${raw.slice(0, 6)}9!`;
}

function generateTxRef(): string {
  // <= 20 characters to satisfy Chapa API v2 merchant_reference max length
  return `WQ-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  private isChapaV2Key(key: string): boolean {
    return /^CHAPA_(TEST|LIVE)_PRIV_/i.test(key);
  }

  private isChapaTestKey(key: string): boolean {
    return (
      key.startsWith('CHASECK_TEST-') ||
      key.toUpperCase().startsWith('CHAPA_TEST_')
    );
  }

  async getPaymentSummary(txRef: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { txRef },
      include: {
        shop: {
          select: {
            id: true,
            slug: true,
            name: true,
            location: true,
            logoUrl: true,
          },
        },
        plan: true,
        user: { select: { id: true, email: true, name: true } },
      },
    });
    if (!payment) {
      throw new NotFoundException(`Payment reference "${txRef}" not found.`);
    }

    const chapaKey = process.env.CHAPA_SECRET_KEY?.trim();
    const mode = chapaKey ? 'chapa' : 'sandbox';
    const isTestMode = Boolean(chapaKey && this.isChapaTestKey(chapaKey));
    return {
      txRef: payment.txRef,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      provider: payment.provider,
      mode,
      isTestMode,
      checkoutUrl: payment.checkoutUrl,
      shop: payment.shop,
      plan: payment.plan,
      customer: payment.user,
      createdAt: payment.createdAt,
    };
  }

  async initializeChapaPayment(params: {
    shopId: string;
    planTier: string;
    email: string;
    userId?: string | null;
    firstName?: string;
    lastName?: string;
  }) {
    const [shop, plan] = await Promise.all([
      this.prisma.shop.findUnique({ where: { id: params.shopId } }),
      this.prisma.subscriptionPlan.findUnique({
        where: { tier: params.planTier as 'STARTER' | 'PRO' | 'ENTERPRISE' },
      }),
    ]);

    if (!shop) throw new NotFoundException('Shop not found.');
    if (!plan) throw new NotFoundException('Subscription plan not found.');
    if (plan.priceMonthly <= 0) {
      throw new BadRequestException('Free Starter plan does not require Chapa checkout.');
    }

    const txRef = generateTxRef();
    const frontendBase = (process.env.FRONTEND_URL ?? 'http://localhost:3000')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    const returnUrl = `${frontendBase}/checkout?txRef=${encodeURIComponent(txRef)}&verify=1`;
    const chapaKey = process.env.CHAPA_SECRET_KEY?.trim();

    let checkoutUrl = `${frontendBase}/checkout?txRef=${encodeURIComponent(txRef)}`;
    let mode: 'chapa' | 'sandbox' = 'sandbox';

    if (chapaKey) {
      const nameParts = (params.firstName ?? 'Shop Owner').trim().split(/\s+/);
      const firstName = nameParts[0] || 'Shop';
      const lastName = params.lastName || nameParts.slice(1).join(' ') || 'Owner';

      const safeDesc = `Monthly subscription for ${shop.name}`
        .replace(/[^a-zA-Z0-9 ._-]/g, '')
        .slice(0, 100);
      const backendPublicUrl = process.env.BACKEND_PUBLIC_URL?.trim().replace(
        /\/+$/,
        '',
      );

      const response = this.isChapaV2Key(chapaKey)
        ? await fetch('https://api.chapa.global/v2/payments/hosted', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${chapaKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: Math.round(plan.priceMonthly * 100),
              currency: 'ETB',
              merchant_reference: txRef,
              return_url: returnUrl,
              customer: {
                first_name: firstName,
                last_name: lastName,
                email: params.email,
              },
            }),
          })
        : await fetch('https://api.chapa.co/v1/transaction/initialize', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${chapaKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              amount: String(plan.priceMonthly),
              currency: 'ETB',
              email: params.email,
              first_name: firstName,
              last_name: lastName,
              tx_ref: txRef,
              return_url: returnUrl,
              ...(backendPublicUrl
                ? { callback_url: `${backendPublicUrl}/payments/chapa/webhook` }
                : {}),
              customization: {
                title: 'WagaQuote Plan',
                description: safeDesc,
              },
            }),
          });

      const data = (await response.json().catch(() => null)) as {
        status?: string;
        message?: string;
        data?: { checkout_url?: string };
      } | null;

      if (!response.ok || data?.status !== 'success' || !data?.data?.checkout_url) {
        this.logger.error(`Chapa initialize failed: ${JSON.stringify(data)}`);
        throw new ServiceUnavailableException(
          data?.message || 'Chapa payment initialization failed. Please try again.',
        );
      }

      checkoutUrl = data.data.checkout_url;
      mode = 'chapa';
    }

    const payment = await this.prisma.payment.create({
      data: {
        txRef,
        shopId: shop.id,
        planId: plan.id,
        userId: params.userId ?? null,
        amount: plan.priceMonthly,
        currency: 'ETB',
        provider: 'CHAPA',
        status: 'PENDING',
        checkoutUrl,
      },
    });

    return {
      txRef: payment.txRef,
      amount: payment.amount,
      currency: payment.currency,
      checkoutUrl,
      mode,
    };
  }

  async verifyAndActivatePayment(
    txRef: string,
    allowSandboxConfirm = false,
  ): Promise<{
    verified: true;
    txRef: string;
    shop: { id: string; slug: string; name: string };
    user: SafeUser | null;
    accessToken: string | null;
    expiresIn: number | null;
    credentialsEmailed: boolean;
    deliveryMode?: 'resend' | 'console';
  }> {
    const payment = await this.prisma.payment.findUnique({
      where: { txRef },
      include: { shop: true, plan: true, user: true },
    });
    if (!payment) {
      throw new NotFoundException(`Payment "${txRef}" not found.`);
    }

    let chapaRef = payment.chapaRef ?? `SANDBOX-${txRef}`;

    if (payment.status !== 'SUCCESS') {
      const chapaKey = process.env.CHAPA_SECRET_KEY?.trim();

      if (chapaKey && allowSandboxConfirm) {
        throw new BadRequestException(
          'Sandbox bypass is disabled while CHAPA_SECRET_KEY is configured. Complete payment through Chapa checkout.',
        );
      }

      if (chapaKey && !allowSandboxConfirm) {
        const isV2 = this.isChapaV2Key(chapaKey);
        const verifyUrl = isV2
          ? `https://api.chapa.global/v2/payments/${encodeURIComponent(txRef)}/verify`
          : `https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`;
        const res = await fetch(verifyUrl, {
          method: 'GET',
          headers: { Authorization: `Bearer ${chapaKey}` },
        });
        const body = (await res.json().catch(() => null)) as {
          status?: string;
          data?: { status?: string; reference?: string; id?: string; merchant_reference?: string };
        } | null;

        const txStatus = String(body?.data?.status ?? '').toUpperCase();
        const refOk =
          !isV2 ||
          !body?.data?.merchant_reference ||
          body.data.merchant_reference === txRef;

        if (!res.ok || body?.status !== 'success' || txStatus !== 'SUCCESS' || !refOk) {
          await this.prisma.payment.update({
            where: { id: payment.id },
            data: { status: 'FAILED' },
          });
          throw new BadRequestException(
            'Chapa payment verification failed or payment is still pending.',
          );
        }
        chapaRef = body.data?.reference ?? body.data?.id ?? chapaRef;
      } else if (
        process.env.NODE_ENV === 'production' &&
        !chapaKey &&
        process.env.ALLOW_SANDBOX_PAYMENTS !== 'true'
      ) {
        throw new ServiceUnavailableException(
          'CHAPA_SECRET_KEY is required in production (or set ALLOW_SANDBOX_PAYMENTS=true for demo checkout).',
        );
      }

      const now = new Date();
      const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      await this.prisma.$transaction([
        this.prisma.payment.update({
          where: { id: payment.id },
          data: { status: 'SUCCESS', chapaRef },
        }),
        this.prisma.shopSubscription.upsert({
          where: { shopId: payment.shopId },
          update: {
            planId: payment.planId,
            status: 'ACTIVE',
            startsAt: now,
            endsAt,
            paymentRef: txRef,
          },
          create: {
            shopId: payment.shopId,
            planId: payment.planId,
            status: 'ACTIVE',
            startsAt: now,
            endsAt,
            paymentRef: txRef,
          },
        }),
      ]);
    }

    let safeUser: SafeUser | null = null;
    let accessToken: string | null = null;
    let expiresIn: number | null = null;
    let credentialsEmailed = payment.credentialsSent;
    let deliveryMode: 'resend' | 'console' | undefined;

    if (payment.userId && payment.user) {
      let tempPassword: string | null = null;
      if (!payment.credentialsSent) {
        tempPassword = generateTempPassword();
        const passwordHash = await this.passwordService.hash(tempPassword);

        // Only generate a shop unlock password if this shop does not already have one,
        // so we never silently invalidate credentials emailed during shop creation.
        let shopUsername = payment.shop.loginUsername ?? undefined;
        let shopTempPassword: string | undefined;
        if (!payment.shop.loginUsername || !payment.shop.loginPasswordHash) {
          shopTempPassword = generateTempPassword();
          shopUsername =
            payment.shop.loginUsername ||
            `${payment.shop.slug.replace(/[^a-z0-9]/g, '').slice(0, 12)}-${randomBytes(2).toString('hex')}`;
          const shopPasswordHash =
            await this.passwordService.hash(shopTempPassword);
          await this.prisma.shop.update({
            where: { id: payment.shopId },
            data: {
              loginUsername: shopUsername,
              loginPasswordHash: shopPasswordHash,
              mustChangeShopPassword: true,
            },
          });
        }

        safeUser = (await this.prisma.user.update({
          where: { id: payment.userId },
          data: {
            isEmailVerified: true,
            mustChangePassword: true,
            role: payment.user.role === 'ADMIN' ? 'ADMIN' : 'SHOP_OWNER',
            shopId: payment.shopId,
            passwordHash,
          },
          select: SAFE_USER_SELECT,
        })) as SafeUser;

        const frontendBase = (process.env.FRONTEND_URL ?? 'http://localhost:3000')
          .split(',')[0]
          .trim()
          .replace(/\/+$/, '');

        deliveryMode = await this.mailService.sendCredentialsEmail({
          toEmail: safeUser.email,
          shopName: payment.shop.name,
          planName: payment.plan.name,
          tempPassword,
          shopUsername,
          shopTempPassword,
          loginUrl: `${frontendBase}/login`,
        });

        await this.prisma.payment.update({
          where: { id: payment.id },
          data: { credentialsSent: true },
        });
        credentialsEmailed = true;
      } else {
        safeUser = (await this.prisma.user.findUnique({
          where: { id: payment.userId },
          select: SAFE_USER_SELECT,
        })) as SafeUser | null;
      }

      if (safeUser) {
        const tokens = this.tokenService.signAccessToken(safeUser.id, safeUser.role);
        accessToken = tokens.accessToken;
        expiresIn = tokens.expiresIn;
      }
    }

    return {
      verified: true,
      txRef,
      shop: {
        id: payment.shop.id,
        slug: payment.shop.slug,
        name: payment.shop.name,
      },
      user: safeUser,
      accessToken,
      expiresIn,
      credentialsEmailed,
      deliveryMode,
    };
  }

  async handleChapaWebhook(
    payload: Record<string, unknown>,
    signature?: string,
  ) {
    const webhookSecret = process.env.CHAPA_WEBHOOK_SECRET?.trim();
    if (webhookSecret && signature) {
      const expected = createHmac('sha256', webhookSecret)
        .update(JSON.stringify(payload))
        .digest('hex');
      if (signature !== expected) {
        this.logger.warn('Rejected Chapa webhook with invalid signature.');
        throw new BadRequestException('Invalid Chapa webhook signature.');
      }
    }

    const nestedData =
      payload.data && typeof payload.data === 'object'
        ? (payload.data as Record<string, unknown>)
        : null;
    const txRef =
      typeof payload.tx_ref === 'string'
        ? payload.tx_ref.trim()
        : typeof payload.trx_ref === 'string'
          ? payload.trx_ref.trim()
          : typeof payload.merchant_reference === 'string'
            ? payload.merchant_reference.trim()
            : typeof nestedData?.merchant_reference === 'string'
              ? nestedData.merchant_reference.trim()
              : '';
    if (!txRef) {
      return { ok: true, ignored: true };
    }

    try {
      await this.verifyAndActivatePayment(txRef, false);
      return { ok: true, txRef };
    } catch (error) {
      this.logger.warn(
        `Chapa webhook verification skipped for ${txRef}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { ok: false, txRef };
    }
  }
}
