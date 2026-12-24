import { BadRequestException } from '@nestjs/common';
import {
  ROLE_VALUES,
  SELF_REGISTER_ROLES,
  type AppRole,
  type SelfRegisterRole,
} from '../users.constants.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_PATTERN = /^\d{6}$/;

export interface VerifyEmailInput {
  email: string;
  otp: string;
}

export interface ResendOtpInput {
  email: string;
}

const PLAN_TIERS = ['STARTER', 'PRO', 'ENTERPRISE'] as const;
export type PlanTierInput = (typeof PLAN_TIERS)[number];

export interface ShopOnboardingFields {
  shopName: string;
  shopNameAm?: string;
  description?: string;
  location: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  logoUrl?: string | null;
  photoUrls?: string[];
  planTier?: PlanTierInput;
}

export interface UpgradeToShopInput extends ShopOnboardingFields {}

export interface RegisterInput {
  email: string;
  name: string;
  password: string;
  role: SelfRegisterRole;
}

export interface RegisterShopInput extends ShopOnboardingFields {
  email: string;
  name: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface CreateUserInput {
  email: string;
  name: string;
  password: string;
  role: AppRole;
  shopId?: string | null;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  shopId?: string | null;
}

export interface UpdateRoleInput {
  role: AppRole;
}

export interface UpdateStatusInput {
  isActive: boolean;
}

export interface ListUsersQuery {
  role?: AppRole;
  shopId?: string;
  isActive?: boolean;
  search?: string;
  page: number;
  limit: number;
}

function asRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new BadRequestException('Request body must be a JSON object.');
  }
  return input as Record<string, unknown>;
}

function requiredString(
  obj: Record<string, unknown>,
  field: string,
  minLength = 1,
  maxLength = 200,
): string {
  const value = obj[field];
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    throw new BadRequestException(
      `${field} must be at least ${minLength} character(s).`,
    );
  }
  if (trimmed.length > maxLength) {
    throw new BadRequestException(
      `${field} must be at most ${maxLength} characters.`,
    );
  }
  return trimmed;
}

function optionalString(
  obj: Record<string, unknown>,
  field: string,
  maxLength = 200,
): string | undefined {
  const value = obj[field];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new BadRequestException(
      `${field} must be at most ${maxLength} characters.`,
    );
  }
  return trimmed || undefined;
}

function normalizeEmail(obj: Record<string, unknown>, field = 'email'): string {
  const email = requiredString(obj, field, 3, 254).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new BadRequestException('Enter a valid email address.');
  }
  return email;
}

function validatePassword(
  obj: Record<string, unknown>,
  field = 'password',
  minLength = 8,
): string {
  const value = obj[field];
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string.`);
  }
  if (value.length < minLength) {
    throw new BadRequestException(
      `${field} must be at least ${minLength} characters.`,
    );
  }
  if (value.length > 128) {
    throw new BadRequestException(`${field} must be at most 128 characters.`);
  }
  return value;
}

export function validateRole(value: unknown): AppRole {
  if (
    typeof value !== 'string' ||
    !ROLE_VALUES.includes(value as AppRole)
  ) {
    throw new BadRequestException(
      `role must be one of: ${ROLE_VALUES.join(', ')}.`,
    );
  }
  return value as AppRole;
}

function validateStrongPassword(
  obj: Record<string, unknown>,
  field = 'password',
): string {
  const value = validatePassword(obj, field, 8);
  const errors: string[] = [];
  if (!/[A-Z]/.test(value)) errors.push('an uppercase letter');
  if (!/[a-z]/.test(value)) errors.push('a lowercase letter');
  if (!/\d/.test(value)) errors.push('a number');
  if (errors.length > 0) {
    throw new BadRequestException(
      `Password must include ${errors.join(', ')}.`,
    );
  }
  if (
    obj.confirmPassword !== undefined &&
    obj.confirmPassword !== value
  ) {
    throw new BadRequestException('Passwords do not match.');
  }
  return value;
}

export function parseRegisterInput(body: unknown): RegisterInput {
  const obj = asRecord(body);
  const rawRole = obj.role ?? 'USER';
  if (
    typeof rawRole !== 'string' ||
    !SELF_REGISTER_ROLES.includes(rawRole as SelfRegisterRole)
  ) {
    throw new BadRequestException(
      'Normal registration creates a USER account. Use /auth/register-shop to register a shop owner account.',
    );
  }

  return {
    email: normalizeEmail(obj),
    name: requiredString(obj, 'name', 2, 120),
    password: validateStrongPassword(obj, 'password'),
    role: rawRole as SelfRegisterRole,
  };
}

function parseImageUrl(value: unknown, field: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new BadRequestException(`${field} must be a string.`);
  }
  const trimmed = value.trim();
  const isAllowed =
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,');
  if (!isAllowed) {
    throw new BadRequestException(
      `${field} must be a valid http(s) URL or PNG/JPEG/WEBP image.`,
    );
  }
  if (trimmed.length > 3_500_000) {
    throw new BadRequestException(`${field} image is too large (max ~2.5 MB).`);
  }
  return trimmed;
}

function parseCoordinate(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new BadRequestException(`${field} must be between ${min} and ${max}.`);
  }
  return num;
}

function parseShopOnboardingFields(obj: Record<string, unknown>): ShopOnboardingFields {
  let photoUrls: string[] | undefined;
  if (obj.photoUrls !== undefined) {
    if (!Array.isArray(obj.photoUrls)) {
      throw new BadRequestException('photoUrls must be an array.');
    }
    if (obj.photoUrls.length > 5) {
      throw new BadRequestException('You can upload up to 5 shop photos.');
    }
    photoUrls = obj.photoUrls
      .map((item, idx) => parseImageUrl(item, `photoUrls[${idx}]`))
      .filter((u): u is string => typeof u === 'string' && u.length > 0);
  }

  let planTier: PlanTierInput | undefined;
  if (obj.planTier !== undefined) {
    if (
      typeof obj.planTier !== 'string' ||
      !PLAN_TIERS.includes(obj.planTier.trim().toUpperCase() as PlanTierInput)
    ) {
      throw new BadRequestException(
        `planTier must be one of: ${PLAN_TIERS.join(', ')}.`,
      );
    }
    planTier = obj.planTier.trim().toUpperCase() as PlanTierInput;
  }

  return {
    shopName: requiredString(obj, 'shopName', 2, 120),
    shopNameAm: optionalString(obj, 'shopNameAm', 120),
    description: optionalString(obj, 'description', 600),
    location: requiredString(obj, 'location', 2, 180),
    address: optionalString(obj, 'address', 240),
    latitude: parseCoordinate(obj.latitude, 'latitude', -90, 90),
    longitude: parseCoordinate(obj.longitude, 'longitude', -180, 180),
    logoUrl: parseImageUrl(obj.logoUrl, 'logoUrl'),
    photoUrls,
    planTier,
  };
}

export function parseUpgradeToShopInput(body: unknown): UpgradeToShopInput {
  const obj = asRecord(body);
  return parseShopOnboardingFields(obj);
}

export function parseRegisterShopInput(body: unknown): RegisterShopInput {
  const obj = asRecord(body);
  return {
    email: normalizeEmail(obj),
    name: requiredString(obj, 'name', 2, 120),
    password: validateStrongPassword(obj, 'password'),
    ...parseShopOnboardingFields(obj),
  };
}

export function parseVerifyEmailInput(body: unknown): VerifyEmailInput {
  const obj = asRecord(body);
  const email = normalizeEmail(obj);
  const rawOtp = obj.otp;
  if (typeof rawOtp !== 'string' || !OTP_PATTERN.test(rawOtp.trim())) {
    throw new BadRequestException('OTP must be a 6-digit numeric code.');
  }
  return { email, otp: rawOtp.trim() };
}

export function parseResendOtpInput(body: unknown): ResendOtpInput {
  const obj = asRecord(body);
  return { email: normalizeEmail(obj) };
}

export function parseLoginInput(body: unknown): LoginInput {
  const obj = asRecord(body);
  return {
    email: normalizeEmail(obj),
    password: validatePassword(obj, 'password', 1),
  };
}

export function parseChangePasswordInput(body: unknown): ChangePasswordInput {
  const obj = asRecord(body);
  return {
    currentPassword: validatePassword(obj, 'currentPassword', 1),
    newPassword: validatePassword(obj, 'newPassword', 8),
  };
}

export function parseCreateUserInput(body: unknown): CreateUserInput {
  const obj = asRecord(body);
  let shopId: string | null | undefined;
  if (obj.shopId === null) {
    shopId = null;
  } else if (obj.shopId !== undefined) {
    shopId = requiredString(obj, 'shopId', 1, 100);
  }

  return {
    email: normalizeEmail(obj),
    name: requiredString(obj, 'name', 2, 120),
    password: validatePassword(obj, 'password', 8),
    role: validateRole(obj.role),
    shopId,
  };
}

export function parseUpdateUserInput(body: unknown): UpdateUserInput {
  const obj = asRecord(body);
  const result: UpdateUserInput = {};

  if (obj.name !== undefined) {
    result.name = requiredString(obj, 'name', 2, 120);
  }
  if (obj.email !== undefined) {
    result.email = normalizeEmail(obj, 'email');
  }
  if (obj.shopId === null) {
    result.shopId = null;
  } else if (obj.shopId !== undefined) {
    result.shopId = requiredString(obj, 'shopId', 1, 100);
  }

  if (Object.keys(result).length === 0) {
    throw new BadRequestException(
      'Provide at least one field to update (name, email, or shopId).',
    );
  }

  return result;
}

export function parseUpdateRoleInput(body: unknown): UpdateRoleInput {
  const obj = asRecord(body);
  return { role: validateRole(obj.role) };
}

export function parseUpdateStatusInput(body: unknown): UpdateStatusInput {
  const obj = asRecord(body);
  if (typeof obj.isActive !== 'boolean') {
    throw new BadRequestException('isActive must be a boolean.');
  }
  return { isActive: obj.isActive };
}

export function parseListUsersQuery(
  query: Record<string, unknown>,
): ListUsersQuery {
  const pageRaw = Number(query.page ?? 1);
  const limitRaw = Number(query.limit ?? 20);
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const limit =
    Number.isInteger(limitRaw) && limitRaw >= 1
      ? Math.min(limitRaw, 100)
      : 20;

  let role: AppRole | undefined;
  if (typeof query.role === 'string' && query.role.trim().length > 0) {
    role = validateRole(query.role.trim());
  }

  let isActive: boolean | undefined;
  if (query.isActive === 'true') isActive = true;
  else if (query.isActive === 'false') isActive = false;
  else if (query.isActive !== undefined && query.isActive !== '') {
    throw new BadRequestException('isActive query must be "true" or "false".');
  }

  const shopId =
    typeof query.shopId === 'string' && query.shopId.trim().length > 0
      ? query.shopId.trim()
      : undefined;
  const search =
    typeof query.search === 'string' && query.search.trim().length > 0
      ? query.search.trim()
      : undefined;

  return { role, shopId, isActive, search, page, limit };
}

export function parseSelfProfileUpdate(body: unknown): { name: string } {
  const obj = asRecord(body);
  if (
    obj.role !== undefined ||
    obj.isActive !== undefined ||
    obj.shopId !== undefined
  ) {
    throw new BadRequestException(
      'You cannot change role, status, or shop assignment from /auth/me.',
    );
  }
  return { name: requiredString(obj, 'name', 2, 120) };
}
