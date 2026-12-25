import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import {
  WAGA_DOMAIN_GLOSSARY,
  WAGA_FEW_SHOT_EXAMPLES,
} from './waga-knowledge.js';

export interface CatalogProductSummary {
  id: string;
  nameEn: string;
  nameAm: string;
  aliases: string[];
  unit: string;
  unitAm: string | null;
}

export interface ExtractedQuoteItem {
  productId: string | null;
  itemText: string;
  quantity: number | null;
  unit: string | null;
  ambiguous: boolean;
  clarifyingQuestionEn?: string;
  clarifyingQuestionAm?: string;
}

export interface GeminiExtractionResult {
  items: ExtractedQuoteItem[];
  discountRequested: boolean;
  isNonsense: boolean;
  isGreeting?: boolean;
  summaryMessage?: string;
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

export interface AssistantQueryMeta {
  maxBudgetEtb: number | null;
  budgetInclusive: boolean;
  targetQuantity: number | null;
  preferredArea: string | null;
}

export interface ShopAssistantAnswer {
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
  followUpSuggestions?: string[];
  queryMeta?: AssistantQueryMeta;
  estimateRequests?: Array<{
    productName: string;
    unit: string;
    quantity: number;
    shopSlug?: string;
    shopName?: string;
  }>;
  priceInsight?: PriceInsightSummary | null;
  projectEstimate?: ProjectEstimateSummary | null;
  budgetNotice?: string | null;
}

export interface FullShopSnapshot {
  slug: string;
  name: string;
  nameAm: string | null;
  logoUrl: string | null;
  shopPhotoUrl?: string | null;
  planTier: string | null;
  location: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  distanceKm: number | null;
  description: string | null;
  deliveryFee: number | null;
  products: Array<{
    nameEn: string;
    nameAm: string;
    aliases: string[];
    unit: string;
    unitAm: string | null;
    price: number;
    stockQty: number | null;
    inStock: boolean;
    photoUrl?: string | null;
    priceUpdatedAt: string;
  }>;
}

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function validateExtractionPayload(
  raw: unknown,
  validProductIds: Set<string>,
): GeminiExtractionResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new UnprocessableEntityException(
      'AI returned an unexpected format. Please rephrase your request.',
    );
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) {
    throw new UnprocessableEntityException(
      'AI output did not include an items list. Please rephrase your request.',
    );
  }

  const items: ExtractedQuoteItem[] = obj.items.map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new UnprocessableEntityException(
        'AI returned an invalid item entry. Please rephrase your request.',
      );
    }
    const item = entry as Record<string, unknown>;
    const rawProductId =
      typeof item.productId === 'string' && item.productId.trim().length > 0
        ? item.productId.trim()
        : null;
    // Never trust an invented productId outside the real shop catalog.
    const productId =
      rawProductId && validProductIds.has(rawProductId) ? rawProductId : null;

    const itemText =
      typeof item.itemText === 'string' ? item.itemText.trim() : '';
    if (!itemText) {
      throw new UnprocessableEntityException(
        'AI returned an empty item description. Please rephrase your request.',
      );
    }

    const quantity =
      item.quantity === null || item.quantity === undefined
        ? null
        : typeof item.quantity === 'number' && Number.isFinite(item.quantity)
          ? item.quantity
          : null;

    const unit =
      typeof item.unit === 'string' && item.unit.trim().length > 0
        ? item.unit.trim()
        : null;

    const ambiguous = Boolean(item.ambiguous);

    return {
      productId,
      itemText,
      quantity,
      unit,
      ambiguous,
      clarifyingQuestionEn:
        typeof item.clarifyingQuestionEn === 'string' &&
        item.clarifyingQuestionEn.trim()
          ? item.clarifyingQuestionEn.trim()
          : undefined,
      clarifyingQuestionAm:
        typeof item.clarifyingQuestionAm === 'string' &&
        item.clarifyingQuestionAm.trim()
          ? item.clarifyingQuestionAm.trim()
          : undefined,
    };
  });

  return {
    items,
    discountRequested: Boolean(obj.discountRequested),
    isNonsense: Boolean(obj.isNonsense),
    isGreeting: Boolean(obj.isGreeting),
    summaryMessage:
      typeof obj.summaryMessage === 'string' && obj.summaryMessage.trim()
        ? obj.summaryMessage.trim()
        : undefined,
  };
}

export interface BroadcastExtractedItem {
  itemText: string;
  quantity: number | null;
  unit: string | null;
}

export interface QuoteBroadcastParseResult {
  correctedRequest: string;
  locationFilter: string | null;
  isValidQuote: boolean;
  discountRequested?: boolean;
  reason?: string;
  items: BroadcastExtractedItem[];
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  async parseAndCorrectQuoteBroadcast(
    rawMessage: string,
    knownLocations: string[],
  ): Promise<QuoteBroadcastParseResult> {
    const apiKey = this.getApiKey();
    const prompt = `You are WagaQuote AI's spell-checker, location detector, and item extractor.
A buyer wants to broadcast a construction material quote request to suppliers.
STRICT RULES:
1. Fix ALL spelling errors, typos, abbreviations, and messy grammar in English or Amharic (e.g. "dangot simnto" -> "Dangote OPC Cement", "drba" -> "Derba PPC Cement", "rebr 12mm" -> "Rebar 12mm", "blkt" -> "Hollow Concrete Block", "ashw" -> "Washed River Sand", "ttr" -> "Crushed Aggregate (Gravel 02)", "kality" -> "Kality", "20 jonya" -> "20 bags (50 kg)"). Keep the exact meaning, brands, units, and quantities. NEVER invent items or prices.
2. Extract "locationFilter" ONLY if the buyer explicitly mentions a place/area/neighborhood (compare with known locations: ${JSON.stringify(knownLocations)}). Use the clean neighborhood name (e.g. "Kality", "Bole", "Merkato", "Megenagna"). Otherwise set "locationFilter": null.
3. Extract each requested item into "items" with clean English name ("itemText"), numeric "quantity" (or null if unspecified), and strict "unit" (e.g. "50 kg bag", "quintal (100 kg)", "12 m bar", "piece", "m³", "sheet", "kg", "gallon (20L)"). Remember: "ጆንያ" (jonya) and "ከረጢት" mean "50 kg bag", strictly NOT "quintal (100 kg)".
4. Set "discountRequested": true if the buyer asks for a discount, lower price, wholesale deal, "ቅናሽ", "ቀንስልኝ", etc. NEVER apply or promise any discount inside "correctedRequest" or "items".
5. Set "isValidQuote": false ONLY if the message is a greeting ("hi", "selam"), random gibberish, or unrelated to construction materials.
6. Return STRICT JSON ONLY:
{
  "correctedRequest": string,
  "locationFilter": string | null,
  "isValidQuote": boolean,
  "discountRequested": boolean,
  "reason": string,
  "items": [{ "itemText": string, "quantity": number | null, "unit": string | null }]
}

BUYER MESSAGE:
${rawMessage}`;

    try {
      let text: string | undefined;
      if (this.isOpenRouterKey(apiKey)) {
        text = await this.callOpenRouterChat(apiKey, prompt, true);
      } else {
        text = await this.callGeminiWithRetry(prompt);
      }

      const parsed = JSON.parse(extractJsonText(text ?? '{}')) as Record<
        string,
        unknown
      >;
      const correctedRequest =
        typeof parsed.correctedRequest === 'string' &&
        parsed.correctedRequest.trim()
          ? parsed.correctedRequest.trim()
          : rawMessage.trim();
      const locationFilter =
        typeof parsed.locationFilter === 'string' &&
        parsed.locationFilter.trim() &&
        parsed.locationFilter.trim().toLowerCase() !== 'null'
          ? parsed.locationFilter.trim()
          : null;
      const items: BroadcastExtractedItem[] = Array.isArray(parsed.items)
        ? parsed.items
            .filter(
              (entry): entry is Record<string, unknown> =>
                Boolean(entry && typeof entry === 'object'),
            )
            .map((entry) => ({
              itemText: String(entry.itemText ?? '').trim(),
              quantity:
                typeof entry.quantity === 'number' &&
                Number.isFinite(entry.quantity) &&
                entry.quantity > 0
                  ? entry.quantity
                  : null,
              unit:
                typeof entry.unit === 'string' && entry.unit.trim()
                  ? entry.unit.trim()
                  : null,
            }))
            .filter((entry) => entry.itemText.length > 0)
        : [];
      return {
        correctedRequest,
        locationFilter,
        isValidQuote: parsed.isValidQuote !== false,
        discountRequested: Boolean(parsed.discountRequested),
        reason:
          typeof parsed.reason === 'string' && parsed.reason.trim()
            ? parsed.reason.trim()
            : undefined,
        items,
      };
    } catch (error) {
      this.logger.warn(
        `parseAndCorrectQuoteBroadcast fallback: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        correctedRequest: rawMessage.trim(),
        locationFilter: null,
        isValidQuote: rawMessage.trim().length >= 3,
        discountRequested: false,
        items: [],
      };
    }
  }

  async extractTextFromMaterialImage(
    imageBase64: string,
    mimeType: string,
  ): Promise<string> {
    const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
    if (!cleanMime.startsWith('image/')) {
      throw new BadRequestException(
        `Unsupported image mimeType "${mimeType}". Upload a PNG, JPEG, or WEBP photo.`,
      );
    }

    const base64Body = imageBase64.includes(',')
      ? imageBase64.split(',')[1].trim()
      : imageBase64.trim();

    if (!base64Body) {
      throw new BadRequestException('Image data is empty.');
    }

    const ai = this.getClient();
    try {
      const response = await ai.models.generateContent({
        model: this.getModel(),
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Read this photo of a handwritten or printed construction material list / BOQ (may be in English, Amharic, or mixed). Extract EVERY material item, brand, size, unit, and quantity cleanly on one concise comma-separated line (e.g. "20 bags Dangote OPC cement (50 kg), 10 pcs rebar 12mm, 5 m3 river sand"). Fix obvious spelling errors. Preserve any mentioned location (e.g. Kality, Bole). NEVER invent prices or items not visible in the image. Return ONLY the clean text list, or EMPTY if no materials are visible.',
              },
              {
                inlineData: {
                  mimeType: cleanMime,
                  data: base64Body,
                },
              },
            ],
          },
        ],
        config: { temperature: 0 },
      });

      const extracted = (response.text ?? '').trim();
      if (!extracted || extracted.toUpperCase() === 'EMPTY') {
        throw new UnprocessableEntityException(
          'Could not read any construction materials from that photo. Please upload a clearer image or type your list.',
        );
      }
      return extracted;
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof UnprocessableEntityException ||
        error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`extractTextFromMaterialImage failed: ${msg}`);
      throw new ServiceUnavailableException(
        'Image reader service is temporarily unavailable. Please retry or type your list.',
      );
    }
  }

  private getApiKey(): string {
    const apiKey =
      process.env.OPENROUTER_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'your_gemini_api_key') {
      throw new ServiceUnavailableException(
        'AI service is not configured right now. Please add a valid GEMINI_API_KEY or OPENROUTER_API_KEY and retry.',
      );
    }
    return apiKey;
  }

  private async callGeminiWithRetry(prompt: string): Promise<string | undefined> {
    const ai = this.getClient();
    const model = this.getModel();
    const maxAttempts = 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          config: {
            temperature: 0,
            responseMimeType: 'application/json',
          },
        });
        return response.text;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        const isTransient =
          /429|503|500|504|overloaded|UNAVAILABLE|RESOURCE_EXHAUSTED|fetch failed|ETIMEDOUT|ECONNRESET/i.test(
            msg,
          );
        if (attempt < maxAttempts && isTransient) {
          this.logger.warn(
            `Gemini transient error on attempt ${attempt} (${model}): ${msg}. Retrying...`,
          );
          await new Promise((r) => setTimeout(r, 800 * attempt));
          continue;
        }
        throw error;
      }
    }
    return undefined;
  }

  private isOpenRouterKey(apiKey: string): boolean {
    return apiKey.startsWith('sk-or-');
  }

  private getClient(): GoogleGenAI {
    return new GoogleGenAI({ apiKey: this.getApiKey() });
  }

  private getModel(): string {
    return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  }

  private async callOpenRouterChat(
    apiKey: string,
    prompt: string,
    _jsonMode: boolean,
  ): Promise<string> {
    const configured = process.env.GEMINI_MODEL?.trim();
    const candidates = configured
      ? [configured.includes('/') ? configured : `google/${configured}`]
      : [
          'google/gemma-4-31b-it:free',
          'google/gemma-4-26b-a4b-it:free',
          'openrouter/free',
        ];

    let lastStatus = 503;
    for (const model of candidates) {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.FRONTEND_URL ?? 'http://localhost:3000',
          'X-Title': 'Waga Quote',
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        return data.choices?.[0]?.message?.content ?? '';
      }

      lastStatus = res.status;
      if (res.status !== 429 && res.status !== 404 && res.status !== 503) {
        break;
      }
    }

    throw new ServiceUnavailableException(
      `AI service returned HTTP ${lastStatus}. Please retry in a moment.`,
    );
  }

  async extractItems(
    userMessage: string,
    products: CatalogProductSummary[],
    clarifications?: string[],
  ): Promise<GeminiExtractionResult> {
    const apiKey = this.getApiKey();
    const validProductIds = new Set(products.map((p) => p.id));

    const catalogJson = JSON.stringify(
      products.map((p) => ({
        id: p.id,
        nameEn: p.nameEn,
        nameAm: p.nameAm,
        aliases: p.aliases,
        unit: p.unit,
        unitAm: p.unitAm,
      })),
    );

    const extraContext =
      clarifications && clarifications.length > 0
        ? `\nCustomer follow-up clarifications:\n${clarifications.map((c, i) => `${i + 1}. ${c}`).join('\n')}`
        : '';

    const systemPrompt = `You extract construction material quote requests in Amharic, English, or mixed Amharic/English.
STRICT RULES:
0. If the user is asking to find, list, rank, compare, or recommend suppliers/shops (e.g. top N, cheapest, best price, near a place/area/around me, what is in stock, or general shop questions) rather than requesting a priced quote for specific item quantities, set items=[], isGreeting=false, isNonsense=true so the app routes it to the live shop search & comparison engine.
1. NEVER output prices, totals, discounts, or stock promises.
2. Only set productId to an exact "id" from the provided catalog. If an item is unknown or has no confident match, set productId to null.
3. Units must match STRICTLY. In Ethiopia, "ጆንያ" (jonya) and "ከረጢት" both mean "bag" (a "50 kg bag"), whereas "ኩንታል" means "quintal (100 kg)". A "50 kg bag" (ጆንያ / ከረጢት) is NOT a "quintal (100 kg)" (ኩንታል). If the customer specifies a different unit or leaves it ambiguous (e.g. just says "cement" when Dangote, Derba, and Bulk Quintal exist, or "rebar" without diameter, or "block" without 15cm/20cm), set ambiguous=true and include clarifyingQuestionEn and clarifyingQuestionAm.
4. If quantity is missing, set quantity=null and ambiguous=true.
5. Set discountRequested=true if the user asks for a discount, lower price, wholesale deal, "ቅናሽ", "ቀንስልኝ", etc.
6. If the message is any greeting or polite opener (in any language, script, phonetic spelling, or typo), set isGreeting=true, isNonsense=false, items=[], and reply warmly in the user's language inside summaryMessage inviting them to ask for a construction material quote by text or voice.
7. Set isNonsense=true ONLY if the message is neither a greeting nor a construction material request (e.g. random characters, unrelated chat, jokes).
8. Return STRICT JSON ONLY matching:
{
  "items": [
    {
      "productId": string | null,
      "itemText": string,
      "quantity": number | null,
      "unit": string | null,
      "ambiguous": boolean,
      "clarifyingQuestionEn": string,
      "clarifyingQuestionAm": string
    }
  ],
  "discountRequested": boolean,
  "isNonsense": boolean,
  "isGreeting": boolean,
  "summaryMessage": string
}`;

    const prompt = `${systemPrompt}\n\nShop catalog:\n${catalogJson}\n\nCustomer request:\n${userMessage}${extraContext}`;

    try {
      let text: string | undefined;
      if (this.isOpenRouterKey(apiKey)) {
        text = await this.callOpenRouterChat(apiKey, prompt, true);
      } else {
        text = await this.callGeminiWithRetry(prompt);
      }
      if (!text) {
        throw new UnprocessableEntityException(
          'AI returned an empty response. Please rephrase your request.',
        );
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(extractJsonText(text));
      } catch {
        throw new UnprocessableEntityException(
          'AI returned invalid JSON output. Please rephrase your request.',
        );
      }

      return validateExtractionPayload(parsed, validProductIds);
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof UnprocessableEntityException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'AI service is temporarily unavailable. Please retry in a moment.',
      );
    }
  }

  async answerShopQuestion(
    userMessage: string,
    shops: FullShopSnapshot[],
    history?: ConversationTurn[],
  ): Promise<ShopAssistantAnswer> {
    const apiKey = this.getApiKey();

    const conversationContext =
      history && history.length > 0
        ? `\nRECENT CONVERSATION CONTEXT (use this to resolve follow-ups like "which one", "cheapest of those", "estimate 50 bags of that", "compare #1 and #2"):\n${history
            .slice(-6)
            .map(
              (t, i) =>
                `${i + 1}. ${t.role === 'user' ? 'Buyer' : 'Assistant'}: ${t.text.slice(0, 400)}`,
            )
            .join('\n')}\n`
        : '';
    const dbSnapshotJson = JSON.stringify(
      shops.map((s) => ({
        shop: s.name,
        shopSlug: s.slug,
        shopAm: s.nameAm,
        planTier: s.planTier ?? 'STARTER',
        location: s.location,
        address: s.address,
        distanceKm: s.distanceKm,
        description: s.description,
        deliveryFee: s.deliveryFee === null ? 'UNKNOWN (owner confirms)' : `${s.deliveryFee} ETB`,
        products: s.products.map((p) => ({
          nameEn: p.nameEn,
          nameAm: p.nameAm,
          aliases: p.aliases,
          unit: p.unit,
          priceEtb: p.price,
          inStock: p.inStock,
          stockQty: p.stockQty,
          priceUpdated: p.priceUpdatedAt.slice(0, 10),
        })),
      })),
    );

    const prompt = `You are WagaQuote AI, the official construction-materials supplier assistant.

STRICT GUARDRAILS:
1. GREETINGS ARE ALLOWED AND WELCOMED: If the user says any greeting in English, Amharic, phonetic Latin Amharic, or with typos (e.g. "hi", "hii", "helo", "hello", "hey", "selam", "salam", "slam", "ሰላም", "እንዴት ነህ", "endiet neh", "good morning"), set "onTopic": true, "mode": "SHOP_INFO", "comparison": [], and respond warmly in the SAME language introducing yourself as WagaQuote AI and inviting them to ask about construction materials, prices, stock, shop comparisons, or a quote (by text or voice).
2. ONLY answer questions related to greetings, the shops, construction materials, prices, stock availability, product comparisons, cost analysis, delivery rules, shop locations, or quoting using the DATABASE SNAPSHOT below.
3. If the user asks ANYTHING unrelated (general trivia, coding, politics, sports, jokes, weather, recipes, personal chat, math homework, etc.), set "onTopic": false, "mode": "OFF_TOPIC", "comparison": [], and set "answer" to:
   "I can only answer questions about construction material shops, products, prices, stock, comparisons, and quotes on WagaQuote. Please ask about a shop or building material."
4. NEVER invent prices, shops, discounts, or stock quantities. Cite ONLY exact numbers from the snapshot. If deliveryFee is UNKNOWN, state clearly that it is unknown (never 0).
5. Tolerate misspellings, typos, abbreviations, phonetic Latin Amharic, and mixed Amharic/English (e.g., "simnto"/"sminto"/"cimint" = cement/ሲሚንቶ, "dangot" = Dangote, "drba" = Derba, "rebr"/"fero" = rebar/ብረት, "blkt"/"bloket" = hollow concrete block/ብሎኬት, "ashw"/"ashewa" = sand/አሸዋ, "ttr"/"teter" = gravel/ጠጠር, "jonya"/"keretit" = 50 kg bag, "kuntal" = quintal 100 kg — strictly separate from 50 kg bag!).
6. Match the user's language (English or Amharic/mixed).
7. When asked for "top 10", "best suppliers", "around me", "near <place>", or "best price", rank up to 10 real matching rows from the snapshot prioritizing: (a) location match or closest distanceKm, (b) in-stock status, (c) planTier priority (ENTERPRISE > PRO > STARTER), and (d) lowest priceEtb. Set "mode": "TOP_SUPPLIERS" and populate "comparison". Mention clearly if fewer than 10 shops currently exist in the database.
8. BUDGET RULE: If the user states a maximum budget or price cap (e.g. "less than 1200", "under 1500", "below 2000"), STRICTLY include ONLY matching products whose priceEtb is within that budget in "comparison" — NEVER list over-budget items.
9. PROJECT COST / MULTI-ITEM ESTIMATE: If the user asks how much a bundle or quantity list costs (e.g. "estimate 50 bags cement and 20 rebar 12mm", "cost for 100 blocks + 2 m3 sand"), set "mode": "PROJECT_ESTIMATE" and populate "estimateRequests" with exact productName, unit, quantity, and preferred shopSlug (from the cheapest in-stock match or the shop the user named). NEVER calculate totals in your head — code will compute exact ETB subtotals and delivery from the real database.
10. MULTI-INTENT SCATTERED MESSAGES: If a user sends a messy, half-formed, or multi-part message (e.g. greeting + location + budget + delivery fee + stock + estimate all in one paragraph), DECOMPOSE every sub-question and answer ALL of them clearly in one well-organized response instead of ignoring part of the message. Never say "I could not understand" when even one construction keyword or shop name is present.
11. SMART FOLLOW-UPS: Always return 3 short, practical "followUpSuggestions" tailored to the user's question and language (English or Amharic), e.g. ["Compare cheapest delivery fees", "Show only in-stock Dangote bags", "Estimate cost for 50 bags"].
12. Return STRICT JSON ONLY matching:
{
  "onTopic": boolean,
  "mode": "COMPARE" | "ANALYZE" | "SHOP_INFO" | "TOP_SUPPLIERS" | "PROJECT_ESTIMATE" | "OFF_TOPIC",
  "answer": string,
  "comparison": [
    {
      "shopName": string,
      "shopSlug": string,
      "productName": string,
      "unit": string,
      "priceEtb": number,
      "inStock": boolean,
      "stockQty": number | null,
      "location": string | null
    }
  ],
  "estimateRequests": [
    {
      "productName": string,
      "unit": string,
      "quantity": number,
      "shopSlug": string,
      "shopName": string
    }
  ],
  "followUpSuggestions": [string, string, string],
  "queryMeta": {
    "maxBudgetEtb": number | null,
    "budgetInclusive": boolean,
    "targetQuantity": number | null,
    "preferredArea": string | null
  }
}

${WAGA_DOMAIN_GLOSSARY}

${WAGA_FEW_SHOT_EXAMPLES}

DATABASE SNAPSHOT (REAL SHOPS & PRODUCTS):
${dbSnapshotJson}
${conversationContext}
BUYER QUESTION:
${userMessage}`;

    try {
      let text: string | undefined;
      if (this.isOpenRouterKey(apiKey)) {
        text = await this.callOpenRouterChat(apiKey, prompt, true);
      } else {
        text = await this.callGeminiWithRetry(prompt);
      }

      if (!text) {
        throw new UnprocessableEntityException(
          'AI returned an empty response. Please rephrase your question.',
        );
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(extractJsonText(text)) as Record<string, unknown>;
      } catch {
        throw new UnprocessableEntityException(
          'AI returned an invalid format. Please rephrase your shop question.',
        );
      }

      const onTopic = parsed.onTopic !== false;
      const rawComparison = Array.isArray(parsed.comparison)
        ? parsed.comparison
        : [];
      const comparison: ShopComparisonRow[] = rawComparison
        .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
        .map((r) => ({
          shopName: String(r.shopName ?? ''),
          shopSlug: typeof r.shopSlug === 'string' ? r.shopSlug : undefined,
          productName: String(r.productName ?? ''),
          unit: String(r.unit ?? ''),
          priceEtb: Number(r.priceEtb ?? 0),
          inStock: Boolean(r.inStock ?? true),
          stockQty:
            r.stockQty === null || r.stockQty === undefined
              ? null
              : Number(r.stockQty),
          location: typeof r.location === 'string' ? r.location : null,
        }))
        .filter((r) => r.shopName && r.productName && Number.isFinite(r.priceEtb))
        .slice(0, 10);

      const rawMode = String(parsed.mode ?? (onTopic ? 'SHOP_INFO' : 'OFF_TOPIC'));
      const mode: ShopAssistantAnswer['mode'] =
        !onTopic
          ? 'OFF_TOPIC'
          : rawMode === 'COMPARE' ||
              rawMode === 'ANALYZE' ||
              rawMode === 'SHOP_INFO' ||
              rawMode === 'TOP_SUPPLIERS' ||
              rawMode === 'PROJECT_ESTIMATE'
            ? rawMode
            : 'SHOP_INFO';

      const estimateRequests = Array.isArray(parsed.estimateRequests)
        ? parsed.estimateRequests
            .filter(
              (r): r is Record<string, unknown> =>
                Boolean(r && typeof r === 'object'),
            )
            .map((r) => ({
              productName: String(r.productName ?? '').trim(),
              unit: String(r.unit ?? '').trim(),
              quantity: Number(r.quantity ?? 0),
              shopSlug:
                typeof r.shopSlug === 'string' && r.shopSlug.trim()
                  ? r.shopSlug.trim()
                  : undefined,
              shopName:
                typeof r.shopName === 'string' && r.shopName.trim()
                  ? r.shopName.trim()
                  : undefined,
            }))
            .filter(
              (r) =>
                r.productName &&
                Number.isFinite(r.quantity) &&
                r.quantity > 0,
            )
        : [];

      const followUpSuggestions = Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
            .slice(0, 3)
        : [];

      const answer =
        typeof parsed.answer === 'string' && parsed.answer.trim()
          ? parsed.answer.trim()
          : !onTopic
            ? 'I can only answer questions about construction material shops, products, prices, comparisons, and quotes on WagaQuote.'
            : 'Please rephrase your question about a shop or construction material.';

      const rawMeta =
        parsed.queryMeta && typeof parsed.queryMeta === 'object'
          ? (parsed.queryMeta as Record<string, unknown>)
          : null;
      const queryMeta: AssistantQueryMeta = {
        maxBudgetEtb:
          rawMeta &&
          typeof rawMeta.maxBudgetEtb === 'number' &&
          Number.isFinite(rawMeta.maxBudgetEtb) &&
          rawMeta.maxBudgetEtb > 0
            ? rawMeta.maxBudgetEtb
            : null,
        budgetInclusive: Boolean(rawMeta?.budgetInclusive),
        targetQuantity:
          rawMeta &&
          typeof rawMeta.targetQuantity === 'number' &&
          Number.isFinite(rawMeta.targetQuantity) &&
          rawMeta.targetQuantity > 0
            ? Math.round(rawMeta.targetQuantity)
            : null,
        preferredArea:
          rawMeta &&
          typeof rawMeta.preferredArea === 'string' &&
          rawMeta.preferredArea.trim() &&
          rawMeta.preferredArea.trim().toLowerCase() !== 'null'
            ? rawMeta.preferredArea.trim()
            : null,
      };

      return {
        onTopic,
        mode,
        answer,
        comparison,
        estimateRequests,
        followUpSuggestions,
        queryMeta,
      };
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof UnprocessableEntityException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`answerShopQuestion failed: ${msg}`);
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        throw new ServiceUnavailableException(
          'AI rate limit reached right now. Please wait a few seconds and retry.',
        );
      }
      throw new ServiceUnavailableException(
        'AI assistant is temporarily unavailable. Please retry in a moment.',
      );
    }
  }

  async transcribeAudio(
    audioBase64: string,
    mimeType: string,
  ): Promise<string> {
    const cleanMime = mimeType.split(';')[0].trim().toLowerCase();
    if (!cleanMime.startsWith('audio/') && cleanMime !== 'video/webm') {
      throw new BadRequestException(
        `Unsupported audio mimeType "${mimeType}". Send audio/webm, audio/ogg, audio/mp4, audio/mpeg, or audio/wav.`,
      );
    }

    const base64Body = audioBase64.includes(',')
      ? audioBase64.split(',')[1].trim()
      : audioBase64.trim();

    if (!base64Body) {
      throw new BadRequestException('Audio data is empty.');
    }

    const approxBytes = Math.floor((base64Body.length * 3) / 4);
    if (approxBytes > MAX_AUDIO_BYTES) {
      throw new BadRequestException(
        'Audio recording is too large (max 10 MB). Please send a shorter voice message.',
      );
    }

    const ai = this.getClient();

    try {
      const response = await ai.models.generateContent({
        model: this.getModel(),
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Transcribe this customer voice message verbatim. It may be in Amharic (use Ge’ez script), English, or mixed Amharic and English about construction materials (cement, rebar, blocks, sand, gravel, nails, binding wire, units like bags/quintal/pieces/m³). Preserve all numbers, brands, sizes, and units accurately. Return ONLY the transcript text, with no quotes or commentary. If the audio is silent or unintelligible, return EMPTY.',
              },
              {
                inlineData: {
                  mimeType: cleanMime === 'video/webm' ? 'audio/webm' : cleanMime,
                  data: base64Body,
                },
              },
            ],
          },
        ],
        config: {
          temperature: 0,
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript || transcript.toUpperCase() === 'EMPTY') {
        throw new UnprocessableEntityException(
          'Could not hear a clear request in the voice message. Please try speaking again or type your request.',
        );
      }
      return transcript;
    } catch (error) {
      if (
        error instanceof ServiceUnavailableException ||
        error instanceof UnprocessableEntityException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'Voice transcription service is temporarily unavailable. Please retry or type your request.',
      );
    }
  }
}
