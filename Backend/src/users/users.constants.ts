export const IS_PUBLIC_KEY = 'isPublic';
export const IS_OPTIONAL_AUTH_KEY = 'isOptionalAuth';
export const ROLES_KEY = 'roles';

export const ROLE_VALUES = ['USER', 'SHOP_OWNER', 'ADMIN'] as const;
export type AppRole = (typeof ROLE_VALUES)[number];

export const SELF_REGISTER_ROLES = ['USER'] as const;
export type SelfRegisterRole = (typeof SELF_REGISTER_ROLES)[number];

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  isEmailVerified: true,
  mustChangePassword: true,
  shopId: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: AppRole;
  isActive: boolean;
  isEmailVerified: boolean;
  mustChangePassword: boolean;
  shopId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthenticatedRequest {
  headers: Record<string, string | string[] | undefined>;
  user?: SafeUser;
}
