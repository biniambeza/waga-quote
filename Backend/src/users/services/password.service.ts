import { Injectable } from '@nestjs/common';
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

// Pre-computed format-compatible dummy hash used when an email is not found,
// so unknown-email logins spend comparable time to wrong-password logins.
const DUMMY_SALT = '00000000000000000000000000000000';
const DUMMY_HASH =
  '00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000';

@Injectable()
export class PasswordService {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES).toString('hex');
    const derived = (await scrypt(password, salt, KEY_LENGTH)) as Buffer;
    return `scrypt:${salt}:${derived.toString('hex')}`;
  }

  async verify(password: string, storedHash?: string | null): Promise<boolean> {
    if (!storedHash) {
      await scrypt(password, DUMMY_SALT, KEY_LENGTH);
      timingSafeEqual(
        Buffer.from(DUMMY_HASH, 'hex'),
        Buffer.from(DUMMY_HASH, 'hex'),
      );
      return false;
    }

    const parts = storedHash.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      return false;
    }

    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) {
      return false;
    }

    const expected = Buffer.from(expectedHex, 'hex');
    const derived = (await scrypt(password, salt, expected.length)) as Buffer;

    if (expected.length !== derived.length) {
      return false;
    }

    return timingSafeEqual(expected, derived);
  }
}
