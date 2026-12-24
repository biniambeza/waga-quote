import { API_BASE_URL } from './env';
import { getStoredToken } from './auth';
import type {
  AuthResponse,
  AuthUser,
  CreateOrderRequest,
  CreateQuoteRequest,
  CreateQuoteResponse,
  Order,
  Product,
  PublicShopSummary,
  Quote,
  RegisterPendingResponse,
  ResendOtpResponse,
  Shop,
  ShopDashboardResponse,
} from './types';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.retryable = statusCode === 0 || statusCode === 502 || statusCode === 503 || statusCode === 504;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Cannot reach the server right now. Check that the backend is running and retry.',
      0,
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const rawMsg =
      payload && typeof payload === 'object' && 'message' in payload
        ? (payload as { message?: string | string[] }).message
        : undefined;
    const message = Array.isArray(rawMsg)
      ? rawMsg.join(' ')
      : rawMsg || `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export const api = {
  // Auth
  login: (body: { email: string; password: string }) =>
    requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  registerUser: (body: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) =>
    requestJson<RegisterPendingResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  registerShop: (body: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    shopName: string;
    shopNameAm?: string;
    location: string;
  }) =>
    requestJson<RegisterPendingResponse>('/auth/register-shop', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  verifyEmail: (body: { email: string; otp: string }) =>
    requestJson<AuthResponse>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  resendOtp: (body: { email: string }) =>
    requestJson<ResendOtpResponse>('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  upgradeToShop: (body: {
    shopName: string;
    shopNameAm?: string;
    location: string;
  }) =>
    requestJson<AuthResponse>('/auth/upgrade-to-shop', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getMe: () => requestJson<AuthUser>('/auth/me'),

  // Public shops
  listShops: () => requestJson<PublicShopSummary[]>('/shops'),
  getShopBySlug: (slug: string) => requestJson<Shop>(`/shops/${encodeURIComponent(slug)}`),

  // Quotes (text + voice chatbot)
  createQuote: (body: CreateQuoteRequest) =>
    requestJson<CreateQuoteResponse>('/quotes', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createVoiceQuote: (body: {
    audioBase64: string;
    mimeType: string;
    shopSlug?: string;
    clarifications?: string[];
  }) =>
    requestJson<CreateQuoteResponse>('/quotes/voice', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getMyQuotes: () => requestJson<Quote[]>('/quotes/my'),
  answerEscalation: (quoteId: string, ownerNote: string) =>
    requestJson<Quote>(`/quotes/${encodeURIComponent(quoteId)}/answer`, {
      method: 'PATCH',
      body: JSON.stringify({ ownerNote }),
    }),

  // Orders
  createOrder: (body: CreateOrderRequest) =>
    requestJson<Order>('/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getOrderByReference: (referenceCode: string) =>
    requestJson<Order>(`/orders/${encodeURIComponent(referenceCode.trim().toUpperCase())}`),
  decideOrder: (
    orderId: string,
    body: { action: 'CONFIRM' | 'REJECT'; rejectionReason?: string },
  ) =>
    requestJson<Order>(`/orders/${encodeURIComponent(orderId)}/decision`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // Owner single-shop dashboard
  getMyDashboard: () => requestJson<ShopDashboardResponse>('/shops/me/dashboard'),
  updateMyShop: (body: {
    name?: string;
    nameAm?: string | null;
    location?: string | null;
    deliveryFee?: number | null;
    deliveryNote?: string | null;
  }) =>
    requestJson<PublicShopSummary>('/shops/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  createProduct: (body: {
    nameEn: string;
    nameAm: string;
    aliases?: string[];
    unit: string;
    unitAm?: string | null;
    price: number;
  }) =>
    requestJson<Product>('/shops/me/products', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateProduct: (
    productId: string,
    body: Partial<{
      nameEn: string;
      nameAm: string;
      aliases: string[];
      unit: string;
      unitAm: string | null;
      price: number;
    }>,
  ) =>
    requestJson<Product>(`/shops/me/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteProduct: (productId: string) =>
    requestJson<{ deleted: boolean; id: string }>(
      `/shops/me/products/${encodeURIComponent(productId)}`,
      { method: 'DELETE' },
    ),
};
