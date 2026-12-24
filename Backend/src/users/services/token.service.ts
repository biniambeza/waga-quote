import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { AppRole } from '../users.constants.js';

export interface AccessTokenPayload {
  sub: string;
  role: AppRole;
  typ: 'access';
  iat: number;
  exp: number;
}

const MIN_SECRET_LENGTH = 32;
const DEFAULT_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

@Injectable()
export class TokenService {
  private readonly secret: string;
  private readonly ttlSeconds: number;

  constructor() {
    const envSecret = process.env.JWT_SECRET;
    if (envSecret) {
      if (envSecret.length < MIN_SECRET_LENGTH) {
        throw new Error(
          `JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters long.`,
        );
      }
      this.secret = envSecret;
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error(
        `JWT_SECRET is required in production (minimum ${MIN_SECRET_LENGTH} characters).`,
      );
    } else {
      // Ephemeral secret for local dev/tests when JWT_SECRET is omitted.
      this.secret = randomBytes(48).toString('base64url');
    }

    const rawTtl = Number(process.env.JWT_EXPIRES_IN_SECONDS ?? DEFAULT_TTL_SECONDS);
    this.ttlSeconds =
      Number.isFinite(rawTtl) && rawTtl >= 60 ? Math.floor(rawTtl) : DEFAULT_TTL_SECONDS;
  }

  signAccessToken(userId: string, role: AppRole): {
    accessToken: string;
    expiresIn: number;
  } {
    const now = Math.floor(Date.now() / 1000);
    const header = { alg: 'HS256', typ: 'JWT' };
    const payload: AccessTokenPayload = {
      sub: userId,
      role,
      typ: 'access',
      iat: now,
      exp: now + this.ttlSeconds,
    };

    const headerPart = base64UrlEncode(JSON.stringify(header));
    const payloadPart = base64UrlEncode(JSON.stringify(payload));
    const signingInput = `${headerPart}.${payloadPart}`;
    const signature = this.computeSignature(signingInput);

    return {
      accessToken: `${signingInput}.${signature}`,
      expiresIn: this.ttlSeconds,
    };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Invalid access token format.');
    }

    const [headerPart, payloadPart, signaturePart] = parts;
    if (!headerPart || !payloadPart || !signaturePart) {
      throw new UnauthorizedException('Invalid access token format.');
    }

    const signingInput = `${headerPart}.${payloadPart}`;
    const expectedSig = this.computeSignature(signingInput);

    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    const actualBuf = Buffer.from(signaturePart, 'utf8');
    if (
      expectedBuf.length !== actualBuf.length ||
      !timingSafeEqual(expectedBuf, actualBuf)
    ) {
      throw new UnauthorizedException('Invalid access token signature.');
    }

    let header: { alg?: string; typ?: string };
    let payload: Partial<AccessTokenPayload>;
    try {
      header = JSON.parse(base64UrlDecode(headerPart)) as {
        alg?: string;
        typ?: string;
      };
      payload = JSON.parse(
        base64UrlDecode(payloadPart),
      ) as Partial<AccessTokenPayload>;
    } catch {
      throw new UnauthorizedException('Malformed access token.');
    }

    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      throw new UnauthorizedException('Unsupported access token algorithm.');
    }

    const now = Math.floor(Date.now() / 1000);
    if (
      payload.typ !== 'access' ||
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      throw new UnauthorizedException('Access token has expired or is invalid.');
    }

    return payload as AccessTokenPayload;
  }

  private computeSignature(signingInput: string): string {
    return createHmac('sha256', this.secret)
      .update(signingInput)
      .digest('base64url');
  }
}
