import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { MailService } from '../mail/mail.service.js';
import {
  parseRegisterInput,
  parseSelfProfileUpdate,
  parseVerifyEmailInput,
} from './dto/user.dto.js';
import { AuthGuard } from './guards/auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { AuthService } from './services/auth.service.js';
import { OtpService } from './services/otp.service.js';
import { PasswordService } from './services/password.service.js';
import { TokenService } from './services/token.service.js';
import { UsersService } from './services/users.service.js';
import type { AuthenticatedRequest, SafeUser } from './users.constants.js';

function makeUser(overrides: Partial<SafeUser> = {}): SafeUser {
  return {
    id: 'user-1',
    email: 'buyer@wagaquote.local',
    name: 'Test Buyer',
    role: 'USER',
    isActive: true,
    isEmailVerified: true,
    mustChangePassword: false,
    shopId: null,
    createdAt: new Date('2026-12-24T00:00:00.000Z'),
    updatedAt: new Date('2026-12-24T00:00:00.000Z'),
    ...overrides,
  };
}

function mockContext(req: AuthenticatedRequest): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes and verifies matching password', async () => {
    const hash = await service.hash('StrongPass123!');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(await service.verify('StrongPass123!', hash)).toBe(true);
    expect(await service.verify('WrongPass!', hash)).toBe(false);
  });

  it('returns false for missing hash (constant-time dummy check)', async () => {
    expect(await service.verify('StrongPass123!', null)).toBe(false);
  });
});

describe('TokenService', () => {
  const service = new TokenService();

  it('signs and verifies a valid access token', () => {
    const { accessToken, expiresIn } = service.signAccessToken('u-1', 'ADMIN');
    expect(expiresIn).toBeGreaterThan(0);

    const payload = service.verifyAccessToken(accessToken);
    expect(payload.sub).toBe('u-1');
    expect(payload.role).toBe('ADMIN');
    expect(payload.typ).toBe('access');
  });

  it('rejects tampered tokens', () => {
    const { accessToken } = service.signAccessToken('u-1', 'USER');
    const tampered = `${accessToken.slice(0, -2)}xx`;
    expect(() => service.verifyAccessToken(tampered)).toThrow(
      UnauthorizedException,
    );
  });
});

describe('DTO guards & strong validation', () => {
  it('defaults normal registration to USER and blocks ADMIN/SHOP_OWNER on /auth/register', () => {
    const parsed = parseRegisterInput({
      email: 'buyer@example.com',
      name: 'Buyer One',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    expect(parsed.role).toBe('USER');

    expect(() =>
      parseRegisterInput({
        email: 'bad@example.com',
        name: 'Bad Actor',
        password: 'Password123',
        role: 'ADMIN',
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects weak passwords or mismatched confirmPassword', () => {
    expect(() =>
      parseRegisterInput({
        email: 'buyer@example.com',
        name: 'Buyer One',
        password: 'lowercaseonly',
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      parseRegisterInput({
        email: 'buyer@example.com',
        name: 'Buyer One',
        password: 'Password123',
        confirmPassword: 'Password999',
      }),
    ).toThrow(BadRequestException);
  });

  it('validates exact 6-digit OTP format', () => {
    expect(
      parseVerifyEmailInput({ email: 'a@b.com', otp: '123456' }),
    ).toEqual({ email: 'a@b.com', otp: '123456' });

    expect(() =>
      parseVerifyEmailInput({ email: 'a@b.com', otp: '12ab' }),
    ).toThrow(BadRequestException);
  });

  it('blocks role/status/shopId updates on /auth/me', () => {
    expect(() =>
      parseSelfProfileUpdate({ name: 'Alice', role: 'ADMIN' }),
    ).toThrow(BadRequestException);
  });
});

describe('OtpService', () => {
  it('enforces resend cooldown', async () => {
    const prisma = {
      emailOtp: {
        findFirst: vi.fn().mockResolvedValue({ createdAt: new Date() }),
      },
    } as never;
    const mail = { sendOtpEmail: vi.fn() } as unknown as MailService;
    const otpService = new OtpService(prisma, mail);

    await expect(otpService.issueRegisterOtp('a@b.com')).rejects.toThrow(
      HttpException,
    );
  });

  it('verifies matching HMAC-hashed OTP and increments attempts on mismatch', async () => {
    process.env.OTP_SECRET = 'test-otp-secret-with-at-least-32-chars-ok';
    const expectedHash = createHmac('sha256', process.env.OTP_SECRET)
      .update('user@example.com:REGISTER_VERIFY:482913')
      .digest('hex');

    const update = vi.fn().mockResolvedValue({});
    const prisma = {
      emailOtp: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'otp-1',
          email: 'user@example.com',
          codeHash: expectedHash,
          attempts: 0,
          maxAttempts: 5,
          expiresAt: new Date(Date.now() + 60_000),
          consumedAt: null,
        }),
        update,
      },
    } as never;
    const mail = { sendOtpEmail: vi.fn() } as unknown as MailService;
    const otpService = new OtpService(prisma, mail);

    await expect(
      otpService.verifyRegisterOtp('user@example.com', '000000'),
    ).rejects.toThrow(BadRequestException);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ attempts: 1 }),
      }),
    );

    await expect(
      otpService.verifyRegisterOtp('user@example.com', '482913'),
    ).resolves.toBeUndefined();
  });

  it('rejects expired OTP codes', async () => {
    const prisma = {
      emailOtp: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'otp-exp',
          email: 'user@example.com',
          codeHash: 'aa',
          attempts: 0,
          maxAttempts: 5,
          expiresAt: new Date(Date.now() - 10_000),
          consumedAt: null,
        }),
        update: vi.fn().mockResolvedValue({}),
      },
    } as never;
    const otpService = new OtpService(prisma, { sendOtpEmail: vi.fn() } as never);

    await expect(
      otpService.verifyRegisterOtp('user@example.com', '123456'),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('AuthGuard & RolesGuard', () => {
  it('allows @Public() and @OptionalAuth() routes without a token', async () => {
    const tokenService = new TokenService();
    const prisma = { user: { findUnique: vi.fn() } } as never;

    const pubReflector = {
      getAllAndOverride: vi.fn().mockImplementation((k: string) => k === 'isPublic'),
    } as unknown as Reflector;
    expect(
      await new AuthGuard(pubReflector, tokenService, prisma).canActivate(
        mockContext({ headers: {} }),
      ),
    ).toBe(true);

    const optReflector = {
      getAllAndOverride: vi.fn().mockImplementation((k: string) => k === 'isOptionalAuth'),
    } as unknown as Reflector;
    const req: AuthenticatedRequest = { headers: {} };
    expect(
      await new AuthGuard(optReflector, tokenService, prisma).canActivate(
        mockContext(req),
      ),
    ).toBe(true);
    expect(req.user).toBeUndefined();
  });

  it('denies access when user role is not in @Roles()', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockImplementation((key: string) => {
        if (key === 'isPublic' || key === 'isOptionalAuth') return false;
        if (key === 'roles') return ['ADMIN'];
        return undefined;
      }),
    } as unknown as Reflector;

    const guard = new RolesGuard(reflector);
    expect(() =>
      guard.canActivate(
        mockContext({ headers: {}, user: makeUser({ role: 'SHOP_OWNER' }) }),
      ),
    ).toThrow(ForbiddenException);
  });
});

describe('AuthService', () => {
  it('prevents duplicate registration emails', async () => {
    const prisma = {
      user: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ id: 'existing', isEmailVerified: true }),
      },
    } as never;
    const otpService = { issueRegisterOtp: vi.fn() } as never;
    const service = new AuthService(
      prisma,
      new PasswordService(),
      new TokenService(),
      otpService,
    );

    await expect(
      service.register({
        email: 'dup@example.com',
        name: 'Dup User',
        password: 'Password123',
        role: 'USER',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks login when email is not verified yet', async () => {
    const passwordService = new PasswordService();
    const passwordHash = await passwordService.hash('Password123');
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          ...makeUser({ isEmailVerified: false }),
          passwordHash,
        }),
      },
    } as never;
    const service = new AuthService(
      prisma,
      passwordService,
      new TokenService(),
      {} as OtpService,
    );

    await expect(
      service.login({
        email: 'buyer@wagaquote.local',
        password: 'Password123',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('UsersService RBAC & 1-shop-1-owner invariant', () => {
  it('blocks non-ADMIN from listing or deleting users', async () => {
    const prisma = {
      user: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
    } as never;
    const service = new UsersService(prisma, new PasswordService());
    const owner = makeUser({ role: 'SHOP_OWNER', shopId: 'shop-1' });

    await expect(
      service.list(owner, { page: 1, limit: 20 }),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.remove(owner, 'other-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('prevents removing the last active ADMIN account', async () => {
    const prisma = {
      user: {
        findUnique: vi
          .fn()
          .mockResolvedValue(makeUser({ id: 'admin-2', role: 'ADMIN' })),
        count: vi.fn().mockResolvedValue(1),
        update: vi.fn(),
      },
    } as never;
    const service = new UsersService(prisma, new PasswordService());
    const admin = makeUser({ id: 'admin-1', role: 'ADMIN' });

    await expect(
      service.updateRole(admin, 'admin-2', { role: 'USER' }),
    ).rejects.toThrow(BadRequestException);
  });
});
