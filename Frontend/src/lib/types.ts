/**
 * Shared API contract types aligned with Backend/prisma/schema.prisma
 * and the Waga Quote NestJS API.
 */

export type UserRole = 'USER' | 'SHOP_OWNER' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified?: boolean;
  shopId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RegisterPendingResponse {
  requiresVerification: true;
  email: string;
  deliveryMode: 'resend' | 'console';
  expiresInSeconds: number;
  cooldownSeconds: number;
  message: string;
  shop?: PublicShopSummary;
}

export interface ResendOtpResponse {
  sent: true;
  deliveryMode?: 'resend' | 'console';
  expiresInSeconds?: number;
  cooldownSeconds?: number;
  message: string;
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
  expiresIn: number;
  shop?: PublicShopSummary;
}

export interface Product {
  id: string;
  shopId: string;
  nameEn: string;
  nameAm: string;
  aliases: string[];
  unit: string;
  unitAm: string | null;
  price: number;
  priceUpdatedAt: string;
}

export interface PublicShopSummary {
  id: string;
  slug: string;
  name: string;
  nameAm: string | null;
  location: string | null;
  deliveryFee: number | null;
  deliveryNote: string | null;
  createdAt: string;
  productCount?: number;
}

export interface Shop extends PublicShopSummary {
  products: Product[];
}

export type QuoteStatus =
  | 'READY'
  | 'NEEDS_CLARIFICATION'
  | 'NEEDS_OWNER'
  | 'EXPIRED';

export interface QuoteLineItem {
  productId: string;
  nameEn: string;
  nameAm: string;
  unit: string;
  unitAm: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  priceUpdatedAt: string;
}

export interface ClarificationQuestion {
  itemText: string;
  questionEn: string;
  questionAm?: string;
}

export type EscalationReason =
  | 'UNKNOWN_ITEM'
  | 'DISCOUNT_REQUEST'
  | 'UNIT_MISMATCH';

export interface EscalatedItem {
  itemText: string;
  quantity?: number | null;
  unit?: string | null;
  reason: EscalationReason;
  note?: string;
}

export interface Quote {
  id: string;
  shopId: string;
  userId?: string | null;
  rawRequest: string;
  itemsJson: QuoteLineItem[];
  subtotal: number;
  deliveryFee: number | null;
  total: number | null;
  validUntil: string;
  status: QuoteStatus | string;
  notes: string[];
  ownerNote?: string | null;
  createdAt: string;
  shop?: Pick<PublicShopSummary, 'id' | 'slug' | 'name' | 'nameAm'>;
  orders?: Array<{ id: string; referenceCode: string; status: OrderStatus }>;
}

export interface CreateQuoteRequest {
  request: string;
  shopSlug?: string;
  clarifications?: string[];
}

export interface CreateQuoteResponse {
  quote: Quote | null;
  status: QuoteStatus;
  clarifications?: ClarificationQuestion[];
  escalations?: EscalatedItem[];
  message?: string;
  examplePrompt?: string;
  transcript?: string;
  shop?: Pick<
    PublicShopSummary,
    'id' | 'slug' | 'name' | 'nameAm' | 'deliveryFee' | 'deliveryNote'
  >;
}

export type DeliveryMethod = 'PICKUP' | 'DELIVERY';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';

export interface Order {
  id: string;
  shopId: string;
  quoteId: string;
  referenceCode: string;
  deliveryMethod: DeliveryMethod;
  status: OrderStatus;
  rejectionReason: string | null;
  customerNote: string | null;
  createdAt: string;
  updatedAt: string;
  quote?: Quote;
  shop?: Pick<PublicShopSummary, 'id' | 'slug' | 'name' | 'nameAm' | 'location'>;
}

export interface CreateOrderRequest {
  quoteId: string;
  deliveryMethod: DeliveryMethod;
  customerNote?: string;
}

export interface ShopDashboardResponse {
  shop: PublicShopSummary;
  stats: {
    productsCount: number;
    pendingOrdersCount: number;
    confirmedOrdersCount: number;
    escalationsCount: number;
  };
  products: Product[];
  orders: Order[];
  escalations: Quote[];
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}
