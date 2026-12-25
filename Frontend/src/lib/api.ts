import { API_BASE_URL } from './env';
import { getStoredToken } from './auth';
import type {
  AuthResponse,
  AuthUser,
  BroadcastQuoteResponse,
  CreateOrderRequest,
  CreateQuoteRequest,
  CreateQuoteResponse,
  Order,
  PaymentSummary,
  PlanTier,
  PricingAdvisorResponse,
  Product,
  PublicShopSummary,
  Quote,
  RegisterPendingResponse,
  ResendOtpResponse,
  Shop,
  ShopAssistantResponse,
  ShopCredentials,
  ShopDashboardResponse,
  ShopOnboardingPayload,
  ShopSubscription,
  SubscriptionPlan,
  SubscriptionUsage,
} from './types';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.retryable =
      statusCode === 0 ||
      statusCode === 502 ||
      statusCode === 503 ||
      statusCode === 504;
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
  shopLogin: (body: { username: string; password: string }) =>
    requestJson<
      AuthResponse & {
        shop: {
          id: string;
          slug: string;
          name: string;
          location: string | null;
          loginUsername: string | null;
          mustChangeShopPassword: boolean;
        };
      }
    >('/auth/shop-login', {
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
  registerShop: (
    body: {
      name: string;
      email: string;
      password: string;
      confirmPassword: string;
    } & ShopOnboardingPayload,
  ) =>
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
  upgradeToShop: (body: ShopOnboardingPayload) =>
    requestJson<
      AuthResponse & {
        requiresPayment?: boolean;
        planTier?: PlanTier;
        shopCredentials?: ShopCredentials;
      }
    >('/auth/upgrade-to-shop', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateShopCredentials: (
    body: { currentPassword?: string; newPassword: string },
    shopId?: string,
  ) =>
    requestJson<{
      loginUsername: string | null;
      mustChangeShopPassword: boolean;
      message: string;
    }>(
      shopId
        ? `/shops/me/credentials?shopId=${encodeURIComponent(shopId)}`
        : '/shops/me/credentials',
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
    ),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    requestJson<{ message: string }>('/auth/change-password', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getMe: () => requestJson<AuthUser>('/auth/me'),

  // Chapa Payments
  initializeChapa: (body: {
    shopId: string;
    planTier: PlanTier;
    email: string;
    userId?: string;
    firstName?: string;
  }) =>
    requestJson<{
      txRef: string;
      amount: number;
      currency: string;
      checkoutUrl: string;
      mode: 'chapa' | 'sandbox';
    }>('/payments/chapa/initialize', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getPaymentSummary: (txRef: string) =>
    requestJson<PaymentSummary>(`/payments/${encodeURIComponent(txRef)}`),
  verifyChapaPayment: (txRef: string) =>
    requestJson<{
      verified: true;
      txRef: string;
      shop: { id: string; slug: string; name: string };
      user: AuthUser | null;
      accessToken: string | null;
      expiresIn: number | null;
      credentialsEmailed: boolean;
      deliveryMode?: 'resend' | 'console';
    }>(`/payments/chapa/verify/${encodeURIComponent(txRef)}`),
  confirmSandboxPayment: (txRef: string) =>
    requestJson<{
      verified: true;
      txRef: string;
      shop: { id: string; slug: string; name: string };
      user: AuthUser | null;
      accessToken: string | null;
      expiresIn: number | null;
      credentialsEmailed: boolean;
      deliveryMode?: 'resend' | 'console';
    }>(`/payments/chapa/confirm-sandbox/${encodeURIComponent(txRef)}`, {
      method: 'POST',
    }),

  // Subscription plans
  listPlans: () => requestJson<SubscriptionPlan[]>('/plans'),
  getMySubscription: () =>
    requestJson<{ subscription: ShopSubscription | null; usage: SubscriptionUsage }>(
      '/subscriptions/me',
    ),
  selectPlan: (planTier: PlanTier, shopId?: string) =>
    requestJson<{
      subscription: ShopSubscription;
      requiresPayment?: boolean;
      message: string;
    }>('/subscriptions/select', {
      method: 'POST',
      body: JSON.stringify({ planTier, shopId }),
    }),

  // Public shops
  listShops: () => requestJson<PublicShopSummary[]>('/shops'),
  getShopBySlug: (slug: string) =>
    requestJson<Shop>(`/shops/${encodeURIComponent(slug)}`),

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
    userLat?: number | null;
    userLng?: number | null;
  }) =>
    requestJson<CreateQuoteResponse>('/quotes/voice', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  askShopAssistant: (body: {
    question: string;
    shopSlug?: string;
    userLat?: number | null;
    userLng?: number | null;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  }) =>
    requestJson<ShopAssistantResponse>('/quotes/ask', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  askShopAssistantVoice: (body: {
    audioBase64: string;
    mimeType: string;
    shopSlug?: string;
    userLat?: number | null;
    userLng?: number | null;
    history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  }) =>
    requestJson<ShopAssistantResponse>('/quotes/ask/voice', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getMyQuotes: () => requestJson<Quote[]>('/quotes/my'),
  broadcastQuote: (body: {
    request: string;
    buyerEmail?: string;
    buyerAddress?: string;
    userLat?: number | null;
    userLng?: number | null;
  }) =>
    requestJson<BroadcastQuoteResponse>('/quotes/broadcast', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  broadcastQuoteVoice: (body: {
    audioBase64: string;
    mimeType: string;
    buyerEmail?: string;
  }) =>
    requestJson<BroadcastQuoteResponse & { transcript: string }>(
      '/quotes/broadcast/voice',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),
  extractFromMaterialImage: (body: {
    imageBase64: string;
    mimeType: string;
    autoBroadcast?: boolean;
    buyerEmail?: string;
  }) =>
    requestJson<{
      extractedText: string;
      broadcast: BroadcastQuoteResponse | null;
    }>('/quotes/from-image', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getPricingAdvisor: (shopId?: string) =>
    requestJson<PricingAdvisorResponse>(
      shopId
        ? `/shops/me/pricing-advisor?shopId=${encodeURIComponent(shopId)}`
        : '/shops/me/pricing-advisor',
    ),
  replyQuoteByEmail: (quoteId: string, replyMessage: string) =>
    requestJson<{
      quote: Quote;
      sentTo: string;
      deliveryMode: 'resend' | 'console';
    }>(`/quotes/${encodeURIComponent(quoteId)}/reply-email`, {
      method: 'POST',
      body: JSON.stringify({ replyMessage }),
    }),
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
    requestJson<Order>(
      `/orders/${encodeURIComponent(referenceCode.trim().toUpperCase())}`,
    ),
  decideOrder: (
    orderId: string,
    body: { action: 'CONFIRM' | 'REJECT'; rejectionReason?: string },
  ) =>
    requestJson<Order>(`/orders/${encodeURIComponent(orderId)}/decision`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // Owner single-shop dashboard
  getMyDashboard: (shopId?: string) =>
    requestJson<ShopDashboardResponse>(
      shopId
        ? `/shops/me/dashboard?shopId=${encodeURIComponent(shopId)}`
        : '/shops/me/dashboard',
    ),
  updateMyShop: (body: {
    name?: string;
    nameAm?: string | null;
    description?: string | null;
    location?: string | null;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    logoUrl?: string | null;
    photoUrls?: string[];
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
    sku?: string | null;
    aliases?: string[];
    unit: string;
    unitAm?: string | null;
    price: number;
    stockQty?: number | null;
    inStock?: boolean;
    photoUrl?: string | null;
    photoUrls?: string[];
  }) =>
    requestJson<Product>('/shops/me/products', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  bulkCreateProducts: (
    products: Array<{
      nameEn: string;
      nameAm: string;
      sku?: string | null;
      aliases?: string[];
      unit: string;
      unitAm?: string | null;
      price: number;
      stockQty?: number | null;
      inStock?: boolean;
      photoUrls?: string[];
    }>,
  ) =>
    requestJson<{ importedCount: number; products: Product[] }>(
      '/shops/me/products/bulk',
      {
        method: 'POST',
        body: JSON.stringify({ products }),
      },
    ),
  updateProduct: (
    productId: string,
    body: Partial<{
      nameEn: string;
      nameAm: string;
      sku: string | null;
      aliases: string[];
      unit: string;
      unitAm: string | null;
      price: number;
      stockQty: number | null;
      inStock: boolean;
      photoUrl: string | null;
      photoUrls: string[];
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
