/**
 * Shared API contract types aligned with Backend/prisma/schema.prisma
 * and the Waga Quote NestJS API.
 */

export type UserRole = 'USER' | 'SHOP_OWNER' | 'ADMIN';
export type PlanTier = 'STARTER' | 'PRO' | 'ENTERPRISE';
export type SubscriptionStatus =
  | 'PENDING_PAYMENT'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'CANCELLED';

export interface SubscriptionPlan {
  id: string;
  tier: PlanTier;
  name: string;
  tagline: string;
  priceMonthly: number;
  maxProducts: number;
  maxQuotesMo: number;
  searchRankPct?: number;
  isUnlimitedProducts?: boolean;
  isUnlimitedQuotes?: boolean;
  marketStats?: {
    totalShops: number;
    shopsOnThisPlan: number;
    estimatedPosition: number;
    displayTopPct: number;
    computedTopPct: number;
    visibilityLabel: string;
  };
  features: string[];
  isPopular: boolean;
}

export interface ShopSubscription {
  id: string;
  shopId: string;
  planId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  startsAt: string | null;
  endsAt: string | null;
  paymentRef: string | null;
}

export interface SubscriptionUsage {
  productsCount: number;
  maxProducts: number;
  quotesThisMonth: number;
  maxQuotesMo: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified?: boolean;
  mustChangePassword?: boolean;
  shopId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShopCredentials {
  username: string;
  password: string;
}

export interface RegisterPendingResponse {
  requiresVerification: true;
  requiresPayment?: boolean;
  userId?: string;
  planTier?: PlanTier;
  email: string;
  deliveryMode: 'resend' | 'console';
  expiresInSeconds: number;
  cooldownSeconds: number;
  message: string;
  shop?: PublicShopSummary;
  shopCredentials?: ShopCredentials;
}

export interface PaymentSummary {
  txRef: string;
  amount: number;
  currency: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  provider: string;
  mode: 'chapa' | 'sandbox';
  isTestMode?: boolean;
  checkoutUrl: string | null;
  shop: Pick<PublicShopSummary, 'id' | 'slug' | 'name' | 'location' | 'logoUrl'>;
  plan: SubscriptionPlan;
  customer: { id: string; email: string; name: string } | null;
  createdAt: string;
}

export interface OwnedShopItem {
  id: string;
  slug: string;
  name: string;
  location: string | null;
  logoUrl: string | null;
  subscription: {
    status: SubscriptionStatus;
    plan: { name: string; tier: PlanTier };
  } | null;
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
  sku?: string | null;
  aliases: string[];
  unit: string;
  unitAm: string | null;
  price: number;
  stockQty?: number | null;
  inStock: boolean;
  photoUrl?: string | null;
  photoUrls?: string[];
  priceUpdatedAt: string;
}

export interface PublicShopSummary {
  id: string;
  slug: string;
  name: string;
  nameAm: string | null;
  description?: string | null;
  location: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  logoUrl?: string | null;
  photoUrls?: string[];
  deliveryFee: number | null;
  deliveryNote: string | null;
  loginUsername?: string | null;
  mustChangeShopPassword?: boolean;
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
  correctedRequest?: string | null;
  buyerEmail?: string | null;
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
  userLat?: number | null;
  userLng?: number | null;
}

export interface CreateQuoteResponse {
  quote: Quote | null;
  status: QuoteStatus;
  clarifications?: ClarificationQuestion[];
  escalations?: EscalatedItem[];
  message?: string;
  examplePrompt?: string;
  transcript?: string;
  assistantResponse?: ShopAssistantResponse;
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
  shops?: OwnedShopItem[];
  subscription: ShopSubscription | null;
  usage: SubscriptionUsage;
  stats: {
    productsCount: number;
    outOfStockCount: number;
    pendingOrdersCount: number;
    confirmedOrdersCount: number;
    quotesCount: number;
    escalationsCount: number;
  };
  products: Product[];
  orders: Order[];
  quotes: Quote[];
  escalations: Quote[];
}

export interface ShopOnboardingPayload {
  shopName: string;
  shopNameAm?: string;
  description?: string;
  location: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  logoUrl?: string | null;
  photoUrls?: string[];
  planTier?: PlanTier;
}

export interface ConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface PriceInsightSummary {
  lowestPriceEtb: number;
  highestPriceEtb: number;
  averagePriceEtb: number;
  potentialSavingsEtb: number;
  inStockCount: number;
  totalMatches: number;
  bestValueShop: string | null;
  bestValueProduct: string | null;
  lowestDeliveryEtb: number | null;
  lowestDeliveryShop: string | null;
}

export interface ProjectEstimateLine {
  productName: string;
  unit: string;
  quantity: number;
  unitPriceEtb: number;
  lineTotalEtb: number;
  shopName: string;
  shopSlug: string;
  inStock: boolean;
  stockQty: number | null;
  productImageUrl?: string | null;
}

export interface ProjectEstimateSummary {
  lines: ProjectEstimateLine[];
  subtotalEtb: number;
  deliveryFeeEtb: number | null;
  deliveryFeeLabel: string;
  totalEtb: number | null;
  currency: 'ETB';
  note: string;
}

export interface ShopComparisonRow {
  shopName: string;
  shopSlug?: string;
  logoUrl?: string | null;
  shopPhotoUrl?: string | null;
  productImageUrl?: string | null;
  planTier?: string | null;
  productName: string;
  unit: string;
  priceEtb: number;
  inStock: boolean;
  stockQty: number | null;
  location: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  deliveryFeeEtb?: number | null;
  deliveryFeeLabel?: string;
  distanceKm?: number | null;
  deltaFromLowestEtb?: number;
  isCheapest?: boolean;
  estimatedDeliveredTotalEtb?: number | null;
  isBestDelivered?: boolean;
}

export interface ComparisonWinnerSummary {
  bestPriceShop: string | null;
  bestPriceEtb: number | null;
  bestDeliveryShop: string | null;
  bestDeliveryEtb: number | null;
  closestShop: string | null;
  closestDistanceKm: number | null;
  bestDeliveredShop: string | null;
  bestDeliveredTotalEtb: number | null;
  estimatedQuantity: number | null;
}

export interface ShopAssistantResponse {
  onTopic: boolean;
  mode:
    | 'COMPARE'
    | 'ANALYZE'
    | 'SHOP_INFO'
    | 'TOP_SUPPLIERS'
    | 'PROJECT_ESTIMATE'
    | 'OFF_TOPIC';
  answer: string;
  comparison: ShopComparisonRow[];
  priceInsight?: PriceInsightSummary | null;
  comparisonWinner?: ComparisonWinnerSummary | null;
  projectEstimate?: ProjectEstimateSummary | null;
  budgetNotice?: string | null;
  followUpSuggestions?: string[];
  buyerLocationUsed?: boolean;
  transcript?: string;
}

export interface BroadcastShopItem {
  id: string;
  slug: string;
  name: string;
  location: string | null;
  address: string | null;
  logoUrl: string | null;
  contactEmail: string | null;
  latitude: number | null;
  longitude: number | null;
  planTier: string;
  quoteId: string;
  matchedItemCount?: number;
  subtotal?: number;
  deliveryFee?: number | null;
  deliveryFeeLabel?: string;
  total?: number | null;
  distanceKm?: number | null;
}

export interface BroadcastWarning {
  code: 'DISCOUNT_REQUESTED' | 'UNIT_MISMATCH' | 'NO_CATALOG_MATCH';
  message: string;
}

export interface BroadcastQuoteResponse {
  sentCount: number;
  locationFilter: string | null;
  originalRequest: string;
  correctedRequest: string;
  buyerEmail: string | null;
  buyerAddress?: string | null;
  discountRequested?: boolean;
  unitMismatchItems?: string[];
  warnings?: BroadcastWarning[];
  message: string;
  shops: BroadcastShopItem[];
  assistantResponse?: ShopAssistantResponse;
}

export interface PricingAdvisorItem {
  productId: string;
  nameEn: string;
  unit: string;
  yourPrice: number;
  stockQty: number | null;
  inStock: boolean;
  photoUrl: string | null;
  marketAvg: number | null;
  marketMin: number | null;
  diffVsAvgPct: number | null;
  competitorCount: number;
  status: 'RESTOCK_URGENT' | 'OVERPRICED' | 'LOWEST' | 'COMPETITIVE';
  advice: string;
}

export interface PricingAdvisorResponse {
  shopId: string;
  totalChecked: number;
  overpricedCount: number;
  restockCount: number;
  lowestCount: number;
  recommendations: PricingAdvisorItem[];
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}
