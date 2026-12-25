import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import {
  GeminiService,
  type ConversationTurn,
  type PriceInsightSummary,
  type ProjectEstimateLine,
  type ProjectEstimateSummary,
} from '../gemini/gemini.service.js';
import { resolveNeighborhoodAliases } from '../gemini/waga-knowledge.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SafeUser } from '../users/users.constants.js';
import { calculateEngineeringBom } from './bom-calculator.js';
import { calculateQuote } from './quote-calculator.js';

const DEFAULT_SHOP_SLUG = 'addis-build-supply';
const QUOTE_VALIDITY_HOURS = 48;
const EXAMPLE_PROMPT =
  'Example: "20 bags Dangote cement, 10 pcs rebar 12mm" or "20 ከረጢት ዳንጎቴ ሲሚንቶ እና 10 ባለ 12 ብረት"';

export interface CreateQuoteInput {
  request: string;
  shopSlug?: string;
  clarifications?: string[];
  userLat?: number | null;
  userLng?: number | null;
}

export interface CreateVoiceQuoteInput {
  audioBase64: string;
  mimeType: string;
  shopSlug?: string;
  clarifications?: string[];
  userLat?: number | null;
  userLng?: number | null;
}

@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geminiService: GeminiService,
    private readonly mailService: MailService,
  ) {}

  async createQuote(input: CreateQuoteInput, user: SafeUser | null) {
    const slug = input.shopSlug?.trim() || DEFAULT_SHOP_SLUG;
    const shop = await this.prisma.shop.findUnique({
      where: { slug },
      include: { products: { orderBy: { nameEn: 'asc' } } },
    });

    if (!shop) {
      throw new NotFoundException(`Shop "${slug}" not found.`);
    }

    const trimmed = input.request.trim();
    if (trimmed.length < 2) {
      return {
        quote: null,
        status: 'NEEDS_CLARIFICATION' as const,
        message: 'Please tell us which construction materials and quantities you need.',
        examplePrompt: EXAMPLE_PROMPT,
      };
    }

    const extracted = await this.geminiService.extractItems(
      trimmed,
      shop.products,
      input.clarifications,
    );

    if (extracted.isGreeting && extracted.items.length === 0) {
      return {
        quote: null,
        status: 'NEEDS_CLARIFICATION' as const,
        message:
          extracted.summaryMessage ||
          'Hello! 👋 Welcome to WagaQuote AI. Type or speak the construction materials and quantities you need (in English or አማርኛ) and I will calculate your quote!',
        examplePrompt: EXAMPLE_PROMPT,
      };
    }

    if (extracted.isNonsense || extracted.items.length === 0) {
      if (extracted.discountRequested) {
        const calc = calculateQuote([], true, shop.products, shop.deliveryFee);
        const validUntil = new Date(
          Date.now() + QUOTE_VALIDITY_HOURS * 60 * 60 * 1000,
        );
        const quote = await this.prisma.quote.create({
          data: {
            shopId: shop.id,
            userId: user?.id ?? null,
            rawRequest: trimmed,
            itemsJson: calc.items as unknown as Prisma.InputJsonValue,
            subtotal: calc.subtotal,
            deliveryFee: calc.deliveryFee,
            total: calc.total,
            validUntil,
            status: 'NEEDS_OWNER',
            notes: calc.notes,
          },
        });
        return {
          quote,
          status: 'NEEDS_OWNER' as const,
          escalations: calc.escalations,
          message:
            'Discount requests cannot be approved automatically. Sent to the shop owner.',
        };
      }

      // Smart auto-route: if the user asked a supplier search, top-10, comparison,
      // or general shop question while in Build Quote mode, answer it seamlessly
      // from the live database instead of failing with "no materials found".
      const assistantResponse = await this.askShopAssistant(
        trimmed,
        undefined,
        input.userLat,
        input.userLng,
      );
      return {
        quote: null,
        status: 'READY' as const,
        message: assistantResponse.answer,
        assistantResponse,
      };
    }

    const calc = calculateQuote(
      extracted.items,
      extracted.discountRequested,
      shop.products,
      shop.deliveryFee,
    );

    const validUntil = new Date(
      Date.now() + QUOTE_VALIDITY_HOURS * 60 * 60 * 1000,
    );

    const quote = await this.prisma.quote.create({
      data: {
        shopId: shop.id,
        userId: user?.id ?? null,
        rawRequest:
          input.clarifications && input.clarifications.length > 0
            ? `${trimmed}\n[Clarification] ${input.clarifications.join(' | ')}`
            : trimmed,
        itemsJson: calc.items as unknown as Prisma.InputJsonValue,
        subtotal: calc.subtotal,
        deliveryFee: calc.deliveryFee,
        total: calc.total,
        validUntil,
        status: calc.status,
        notes: [
          ...calc.notes,
          ...(shop.deliveryFee === null
            ? ['Delivery fee is unknown and must be confirmed by the shop owner.']
            : []),
        ],
      },
    });

    const message =
      calc.status === 'NEEDS_CLARIFICATION'
        ? 'I need a quick clarification before finalizing your quote.'
        : calc.status === 'NEEDS_OWNER'
          ? 'Some items or discount requests need the shop owner’s answer. Verified items are calculated below.'
          : 'Your quote is ready from the shop’s live price list.';

    return {
      quote,
      status: calc.status,
      clarifications: calc.clarifications,
      escalations: calc.escalations,
      message,
      shop: {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        nameAm: shop.nameAm,
        deliveryFee: shop.deliveryFee,
        deliveryNote: shop.deliveryNote,
      },
    };
  }

  async createVoiceQuote(input: CreateVoiceQuoteInput, user: SafeUser | null) {
    const transcript = await this.geminiService.transcribeAudio(
      input.audioBase64,
      input.mimeType,
    );
    const result = await this.createQuote(
      {
        request: transcript,
        shopSlug: input.shopSlug,
        clarifications: input.clarifications,
        userLat: input.userLat,
        userLng: input.userLng,
      },
      user,
    );
    return {
      transcript,
      ...result,
    };
  }

  async askShopAssistant(
    question: string,
    shopSlug?: string,
    userLat?: number | null,
    userLng?: number | null,
    history?: ConversationTurn[],
  ) {
    const trimmed = question.trim();
    if (trimmed.length < 2) {
      return {
        onTopic: false,
        mode: 'OFF_TOPIC' as const,
        answer:
          'Ask me about any construction material shop, product price, stock status, top suppliers near you, or comparison on WagaQuote (English or አማርኛ).',
        comparison: [],
      };
    }

    const hasUserCoords =
      typeof userLat === 'number' &&
      Number.isFinite(userLat) &&
      typeof userLng === 'number' &&
      Number.isFinite(userLng);

    const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return Math.round(R * c * 10) / 10;
    };

    const shops = await this.prisma.shop.findMany({
      where: shopSlug ? { slug: shopSlug } : undefined,
      include: {
        products: { orderBy: { price: 'asc' } },
        subscription: { include: { plan: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    const snapshots = shops.map((s) => {
      const distanceKm =
        hasUserCoords &&
        typeof s.latitude === 'number' &&
        typeof s.longitude === 'number'
          ? haversineKm(userLat!, userLng!, s.latitude, s.longitude)
          : null;

      return {
        slug: s.slug,
        name: s.name,
        nameAm: s.nameAm,
        logoUrl: s.logoUrl,
        shopPhotoUrl: s.photoUrls?.[0] ?? null,
        planTier: s.subscription?.plan.tier ?? 'STARTER',
        location: s.location,
        address: s.address,
        latitude: s.latitude,
        longitude: s.longitude,
        distanceKm,
        description: s.description,
        deliveryFee: s.deliveryFee,
        products: s.products.map((p) => ({
          nameEn: p.nameEn,
          nameAm: p.nameAm,
          aliases: p.aliases,
          unit: p.unit,
          unitAm: p.unitAm,
          price: p.price,
          stockQty: p.stockQty,
          inStock: p.inStock,
          photoUrl: p.photoUrl ?? p.photoUrls?.[0] ?? null,
          priceUpdatedAt: p.priceUpdatedAt.toISOString(),
        })),
      };
    });

    // Smart pre-filtering: resolve neighborhood names & local aliases (e.g. "akaki" -> Kality,
    // "ayat" -> CMC, "lebu" -> Jemo) so prompts stay compact, fast, and accurate.
    const queryLower = trimmed.toLowerCase();
    const aliasAreas = resolveNeighborhoodAliases(trimmed);
    const knownAreas = Array.from(
      new Set(
        snapshots
          .map((s) => (s.location ?? '').split(',')[0].trim())
          .filter((a) => a.length >= 3),
      ),
    );
    const mentionedAreas = Array.from(
      new Set([
        ...aliasAreas,
        ...knownAreas.filter((area) => queryLower.includes(area.toLowerCase())),
      ]),
    );
    const areaSnapshots =
      mentionedAreas.length > 0
        ? snapshots.filter((s) => {
            const hay = `${s.location ?? ''} ${s.address ?? ''} ${s.name}`.toLowerCase();
            return mentionedAreas.some((area) => hay.includes(area.toLowerCase()));
          })
        : snapshots;
    const promptSnapshots = areaSnapshots.length > 0 ? areaSnapshots : snapshots;

    // Deterministic engineering BOM short-circuit: when dimensions match a known job
    // (concrete slab, block wall, plastering), never let the LLM override quantities or append refusals.
    const bom = calculateEngineeringBom(trimmed);
    if (bom) {
      const searchShops = areaSnapshots.length > 0 ? areaSnapshots : snapshots;
      const lines: ProjectEstimateLine[] = [];

      // Prefer a single shop that stocks ALL BOM items at lowest total; otherwise fall back per item.
      const completeCandidates = searchShops
        .map((s) => {
          const matched: Array<{
            req: (typeof bom.items)[number];
            prod: (typeof s.products)[number];
          }> = [];
          for (const req of bom.items) {
            const p =
              s.products.find(
                (prod) =>
                  prod.nameEn.toLowerCase() === req.productName.toLowerCase() &&
                  (!req.unit || prod.unit.toLowerCase() === req.unit.toLowerCase()),
              ) ??
              s.products.find(
                (prod) =>
                  prod.nameEn.toLowerCase().includes(req.productName.toLowerCase()) ||
                  req.productName.toLowerCase().includes(prod.nameEn.toLowerCase()),
              );
            if (!p) return null;
            matched.push({ req, prod: p });
          }
          const subtotal = matched.reduce(
            (sum, m) => sum + m.prod.price * Math.max(1, Math.round(m.req.quantity)),
            0,
          );
          const allInStock = matched.every((m) => m.prod.inStock);
          return { shop: s, matched, subtotal, allInStock };
        })
        .filter((c): c is NonNullable<typeof c> => Boolean(c))
        .sort((a, b) => {
          if (a.allInStock !== b.allInStock) return a.allInStock ? -1 : 1;
          return a.subtotal - b.subtotal;
        });

      if (completeCandidates.length > 0) {
        const best = completeCandidates[0];
        for (const m of best.matched) {
          const qty = Math.max(1, Math.round(m.req.quantity));
          lines.push({
            productName: m.prod.nameEn,
            unit: m.prod.unit,
            quantity: qty,
            unitPriceEtb: m.prod.price,
            lineTotalEtb: m.prod.price * qty,
            shopName: best.shop.name,
            shopSlug: best.shop.slug,
            inStock: m.prod.inStock,
            stockQty: m.prod.stockQty,
            productImageUrl: m.prod.photoUrl ?? best.shop.shopPhotoUrl ?? null,
          });
        }
      } else {
        for (const req of bom.items) {
          let bestShop: (typeof snapshots)[number] | null = null;
          let bestProd: (typeof snapshots)[number]['products'][number] | null = null;
          for (const s of searchShops) {
            const p =
              s.products.find(
                (prod) =>
                  prod.nameEn.toLowerCase() === req.productName.toLowerCase() &&
                  (!req.unit || prod.unit.toLowerCase() === req.unit.toLowerCase()),
              ) ??
              s.products.find(
                (prod) =>
                  prod.nameEn.toLowerCase().includes(req.productName.toLowerCase()) ||
                  req.productName.toLowerCase().includes(prod.nameEn.toLowerCase()),
              );
            if (!p) continue;
            if (!bestProd || (p.inStock && !bestProd.inStock) || (p.inStock === bestProd.inStock && p.price < bestProd.price)) {
              bestShop = s;
              bestProd = p;
            }
          }
          if (bestShop && bestProd) {
            const qty = Math.max(1, Math.round(req.quantity));
            lines.push({
              productName: bestProd.nameEn,
              unit: bestProd.unit,
              quantity: qty,
              unitPriceEtb: bestProd.price,
              lineTotalEtb: bestProd.price * qty,
              shopName: bestShop.name,
              shopSlug: bestShop.slug,
              inStock: bestProd.inStock,
              stockQty: bestProd.stockQty,
              productImageUrl: bestProd.photoUrl ?? bestShop.shopPhotoUrl ?? null,
            });
          }
        }
      }

      let projectEstimate: ProjectEstimateSummary | null = null;
      if (lines.length > 0) {
        const subtotalEtb = lines.reduce((sum, l) => sum + l.lineTotalEtb, 0);
        const uniqueSlugs = Array.from(new Set(lines.map((l) => l.shopSlug)));
        const singleShop =
          uniqueSlugs.length === 1
            ? snapshots.find((s) => s.slug === uniqueSlugs[0]) ?? null
            : null;
        const deliveryFeeEtb = singleShop ? singleShop.deliveryFee : null;
        const deliveryFeeLabel =
          uniqueSlugs.length > 1
            ? 'Multiple shops (confirmed per shop)'
            : deliveryFeeEtb === null
              ? 'Unknown (Owner confirms)'
              : `${deliveryFeeEtb.toLocaleString('en-US')} ETB`;
        const totalEtb =
          deliveryFeeEtb !== null ? subtotalEtb + deliveryFeeEtb : null;

        projectEstimate = {
          lines,
          subtotalEtb,
          deliveryFeeEtb,
          deliveryFeeLabel,
          totalEtb,
          currency: 'ETB',
          note:
            totalEtb === null
              ? 'Calculated strictly from live database unit prices. Delivery fee is confirmed by the shop owner.'
              : 'Calculated strictly from live database unit prices including flat delivery fee.',
        };
      }

      return {
        onTopic: true,
        mode: 'PROJECT_ESTIMATE' as const,
        answer: `${bom.summary}\n\nEstimate below is calculated strictly by backend code from live shop catalogs (no AI math).`,
        comparison: [],
        priceInsight: null,
        comparisonWinner: null,
        projectEstimate,
        budgetNotice: null,
        followUpSuggestions: [
          'Show cheapest supplier for each item in this list',
          'Compare Dangote vs Derba cement prices',
          'Top 10 suppliers near me',
        ],
        buyerLocationUsed: hasUserCoords,
      };
    }

    const aiResult = await this.geminiService.answerShopQuestion(
      trimmed,
      promptSnapshots,
      history,
    );

    // Prefer structured queryMeta budget cap from Gemini, fallback to regex only if absent.
    const budgetMatch = trimmed.match(
      /(?:less\s+than|under|below|max|maximum|<=|<)\s*(\d[\d,]*(?:\.\d+)?)/i,
    );
    const maxBudget =
      aiResult.queryMeta?.maxBudgetEtb ??
      (budgetMatch ? Number(budgetMatch[1].replace(/,/g, '')) : null);
    const isInclusiveBudget =
      aiResult.queryMeta?.maxBudgetEtb != null
        ? Boolean(aiResult.queryMeta.budgetInclusive)
        : Boolean(budgetMatch && /<=|max|maximum/i.test(budgetMatch[0]));

    const buildComparisonRow = (
      shop: (typeof snapshots)[number],
      prod: (typeof snapshots)[number]['products'][number],
    ) => ({
      shopName: shop.name,
      shopSlug: shop.slug,
      logoUrl: shop.logoUrl,
      shopPhotoUrl: shop.shopPhotoUrl ?? null,
      productImageUrl: prod.photoUrl ?? shop.shopPhotoUrl ?? null,
      planTier: shop.planTier,
      productName: prod.nameEn,
      unit: prod.unit,
      priceEtb: prod.price,
      inStock: prod.inStock,
      stockQty: prod.stockQty,
      location: shop.location,
      address: shop.address,
      latitude: shop.latitude,
      longitude: shop.longitude,
      deliveryFeeEtb: shop.deliveryFee,
      deliveryFeeLabel:
        shop.deliveryFee === null
          ? 'Unknown (Owner confirms)'
          : `${shop.deliveryFee.toLocaleString('en-US')} ETB`,
      distanceKm: shop.distanceKm,
    });

    // Enrich AI comparison rows with exact verified DB fields and deduplicate (shop, product, unit).
    const seenRowKeys = new Set<string>();
    const enrichedDeduped = aiResult.comparison
      .map((row) => {
        const shop =
          snapshots.find((s) => row.shopSlug && s.slug === row.shopSlug) ??
          snapshots.find(
            (s) => s.name.toLowerCase() === row.shopName.toLowerCase(),
          );
        if (!shop) return row;

        const matchedProduct =
          shop.products.find(
            (p) =>
              p.nameEn.toLowerCase() === row.productName.toLowerCase() &&
              p.unit.toLowerCase() === row.unit.toLowerCase(),
          ) ??
          shop.products.find(
            (p) => p.nameEn.toLowerCase() === row.productName.toLowerCase(),
          ) ??
          shop.products.find((p) =>
            row.productName.toLowerCase().includes(p.nameEn.toLowerCase()),
          );

        return matchedProduct
          ? buildComparisonRow(shop, matchedProduct)
          : {
              ...row,
              shopSlug: shop.slug,
              logoUrl: shop.logoUrl,
              shopPhotoUrl: shop.shopPhotoUrl ?? null,
              productImageUrl: shop.shopPhotoUrl ?? null,
              planTier: shop.planTier,
              location: shop.location,
              address: shop.address,
              latitude: shop.latitude,
              longitude: shop.longitude,
              deliveryFeeEtb: shop.deliveryFee,
              deliveryFeeLabel:
                shop.deliveryFee === null
                  ? 'Unknown (Owner confirms)'
                  : `${shop.deliveryFee.toLocaleString('en-US')} ETB`,
              distanceKm: shop.distanceKm,
            };
      })
      .filter((row) => {
        const k = `${(row.shopSlug || row.shopName).toLowerCase()}|${row.productName.toLowerCase()}|${row.unit.toLowerCase()}`;
        if (seenRowKeys.has(k)) return false;
        seenRowKeys.add(k);
        return true;
      })
      .filter((row) =>
        maxBudget !== null && Number.isFinite(maxBudget)
          ? isInclusiveBudget
            ? row.priceEtb <= maxBudget
            : row.priceEtb < maxBudget
          : true,
      );

    // Balance multi-material queries (e.g. "blkt 20cm and ashw") so every requested material appears.
    const multiMaterialMatchers: Array<{
      queryRe: RegExp;
      prodRe: RegExp;
    }> = [
      { queryRe: /\b(?:block|blkt|bloket)\s*20|20\s*cm|ብሎኬት\s*20/i, prodRe: /block.*20|hcb.*20/i },
      { queryRe: /\b(?:block|blkt|bloket)\s*15|15\s*cm|ብሎኬት\s*15/i, prodRe: /block.*15|hcb.*15/i },
      { queryRe: /\b(?:sand|ashw|ashewa)\b|አሸዋ/i, prodRe: /\bsand\b/i },
      { queryRe: /\b(?:gravel|aggregate|ttr|teter)\b|ጠጠር/i, prodRe: /aggregate|gravel/i },
      { queryRe: /\b(?:rebar|rebr|fero)\s*12|12\s*mm|ባለ\s*12/i, prodRe: /rebar.*12/i },
      { queryRe: /\b(?:rebar|rebr|fero)\s*10|10\s*mm|ባለ\s*10/i, prodRe: /rebar.*10/i },
      { queryRe: /\b(?:dangote|dangot)\b|ዳንጎቴ/i, prodRe: /dangote/i },
      { queryRe: /\b(?:derba|drba)\b|ደርባ/i, prodRe: /derba/i },
    ];
    const matchedGroups = multiMaterialMatchers.filter((m) => m.queryRe.test(trimmed));
    let enrichedRaw = enrichedDeduped.slice(0, 10);

    if (aiResult.onTopic && matchedGroups.length >= 2) {
      const missingGroups = matchedGroups.filter(
        (g) => !enrichedDeduped.some((r) => g.prodRe.test(r.productName)),
      );
      if (missingGroups.length > 0) {
        const perGroup = Math.max(2, Math.floor(10 / matchedGroups.length));
        const balanced: typeof enrichedDeduped = [];
        const usedKeys = new Set<string>();
        const pushUnique = (row: (typeof enrichedDeduped)[number]) => {
          const k = `${(row.shopSlug || row.shopName).toLowerCase()}|${row.productName.toLowerCase()}|${row.unit.toLowerCase()}`;
          if (usedKeys.has(k) || balanced.length >= 10) return;
          usedKeys.add(k);
          balanced.push(row);
        };

        for (const g of matchedGroups) {
          const existing = enrichedDeduped.filter((r) => g.prodRe.test(r.productName));
          if (existing.length > 0) {
            for (const r of existing.slice(0, perGroup)) pushUnique(r);
          } else {
            const dbRows: typeof enrichedDeduped = [];
            for (const s of promptSnapshots) {
              const p = s.products.find((prod) => g.prodRe.test(prod.nameEn));
              if (!p) continue;
              if (
                maxBudget !== null &&
                Number.isFinite(maxBudget) &&
                !(isInclusiveBudget ? p.price <= maxBudget : p.price < maxBudget)
              ) {
                continue;
              }
              dbRows.push(buildComparisonRow(s, p));
            }
            dbRows.sort((a, b) => {
              if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
              return a.priceEtb - b.priceEtb;
            });
            for (const r of dbRows.slice(0, perGroup)) pushUnique(r);
          }
        }
        if (balanced.length > 0) {
          enrichedRaw = balanced;
        }
      }
    }

    let budgetNotice: string | null = null;
    if (
      maxBudget !== null &&
      Number.isFinite(maxBudget) &&
      aiResult.comparison.length > 0 &&
      enrichedRaw.length === 0
    ) {
      budgetNotice = `No items in the database matched your budget cap (${isInclusiveBudget ? '<=' : '<'} ${maxBudget.toLocaleString('en-US')} ETB). Try increasing your budget or asking for the cheapest available option.`;
    }

    // Deterministic price insight calculations (AI never does math).
    const prices = enrichedRaw.map((r) => r.priceEtb).filter((n) => Number.isFinite(n) && n > 0);
    const lowestPriceEtb = prices.length > 0 ? Math.min(...prices) : 0;
    const highestPriceEtb = prices.length > 0 ? Math.max(...prices) : 0;

    const enrichedComparison = enrichedRaw.map((row) => ({
      ...row,
      deltaFromLowestEtb:
        lowestPriceEtb > 0 ? Math.max(0, Math.round(row.priceEtb - lowestPriceEtb)) : 0,
      isCheapest: lowestPriceEtb > 0 && row.priceEtb === lowestPriceEtb,
    }));

    let priceInsight: PriceInsightSummary | null = null;
    if (enrichedComparison.length >= 2 && lowestPriceEtb > 0) {
      const avg = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
      const bestRow =
        enrichedComparison.find((r) => r.inStock && r.priceEtb === lowestPriceEtb) ??
        enrichedComparison.find((r) => r.priceEtb === lowestPriceEtb) ??
        null;
      const withDelivery = enrichedComparison.filter(
        (r) => typeof r.deliveryFeeEtb === 'number',
      );
      const cheapestDelivery =
        withDelivery.length > 0
          ? [...withDelivery].sort((a, b) => a.deliveryFeeEtb! - b.deliveryFeeEtb!)[0]
          : null;

      priceInsight = {
        lowestPriceEtb,
        highestPriceEtb,
        averagePriceEtb: avg,
        potentialSavingsEtb: Math.max(0, highestPriceEtb - lowestPriceEtb),
        inStockCount: enrichedComparison.filter((r) => r.inStock).length,
        totalMatches: enrichedComparison.length,
        bestValueShop: bestRow?.shopName ?? null,
        bestValueProduct: bestRow?.productName ?? null,
        lowestDeliveryEtb: cheapestDelivery?.deliveryFeeEtb ?? null,
        lowestDeliveryShop: cheapestDelivery?.shopName ?? null,
      };
    }

    // Deterministic project estimate calculation (zero AI math).
    // (Engineering BOM queries are already handled deterministically above.)
    const effectiveEstimateRequests = aiResult.estimateRequests ?? [];

    let projectEstimate: ProjectEstimateSummary | null = null;
    if (effectiveEstimateRequests.length > 0) {
      const lines: ProjectEstimateLine[] = [];
      for (const req of effectiveEstimateRequests) {
        const reqShop =
          'shopSlug' in req && typeof req.shopSlug === 'string'
            ? req.shopSlug
            : undefined;
        const reqShopName =
          'shopName' in req && typeof req.shopName === 'string'
            ? req.shopName
            : undefined;
        const preferredShop =
          (reqShop
            ? snapshots.find((s) => s.slug === reqShop)
            : undefined) ??
          (reqShopName
            ? snapshots.find(
                (s) => s.name.toLowerCase() === reqShopName.toLowerCase(),
              )
            : undefined);

        const searchShops = preferredShop ? [preferredShop, ...snapshots.filter((s) => s.slug !== preferredShop.slug)] : snapshots;
        let matchedShop: (typeof snapshots)[number] | null = null;
        let matchedProd: (typeof snapshots)[number]['products'][number] | null = null;

        for (const s of searchShops) {
          const p =
            s.products.find(
              (prod) =>
                prod.nameEn.toLowerCase() === req.productName.toLowerCase() &&
                (!req.unit || prod.unit.toLowerCase() === req.unit.toLowerCase()),
            ) ??
            s.products.find(
              (prod) =>
                prod.nameEn.toLowerCase().includes(req.productName.toLowerCase()) ||
                req.productName.toLowerCase().includes(prod.nameEn.toLowerCase()),
            );
          if (p) {
            matchedShop = s;
            matchedProd = p;
            break;
          }
        }

        if (matchedShop && matchedProd) {
          const qty = Math.max(1, Math.round(req.quantity));
          lines.push({
            productName: matchedProd.nameEn,
            unit: matchedProd.unit,
            quantity: qty,
            unitPriceEtb: matchedProd.price,
            lineTotalEtb: matchedProd.price * qty,
            shopName: matchedShop.name,
            shopSlug: matchedShop.slug,
            inStock: matchedProd.inStock,
            stockQty: matchedProd.stockQty,
            productImageUrl: matchedProd.photoUrl ?? matchedShop.shopPhotoUrl ?? null,
          });
        }
      }

      if (lines.length > 0) {
        const subtotalEtb = lines.reduce((sum, l) => sum + l.lineTotalEtb, 0);
        const uniqueSlugs = Array.from(new Set(lines.map((l) => l.shopSlug)));
        const singleShop =
          uniqueSlugs.length === 1
            ? snapshots.find((s) => s.slug === uniqueSlugs[0]) ?? null
            : null;
        const deliveryFeeEtb = singleShop ? singleShop.deliveryFee : null;
        const deliveryFeeLabel =
          uniqueSlugs.length > 1
            ? 'Multiple shops (confirmed per shop)'
            : deliveryFeeEtb === null
              ? 'Unknown (Owner confirms)'
              : `${deliveryFeeEtb.toLocaleString('en-US')} ETB`;
        const totalEtb =
          deliveryFeeEtb !== null ? subtotalEtb + deliveryFeeEtb : null;

        projectEstimate = {
          lines,
          subtotalEtb,
          deliveryFeeEtb,
          deliveryFeeLabel,
          totalEtb,
          currency: 'ETB',
          note:
            totalEtb === null
              ? 'Calculated strictly from live database unit prices. Delivery fee is confirmed by the shop owner.'
              : 'Calculated strictly from live database unit prices including flat delivery fee.',
        };
      }
    }

    const followUpSuggestions =
      aiResult.followUpSuggestions && aiResult.followUpSuggestions.length > 0
        ? aiResult.followUpSuggestions
        : enrichedComparison.length > 0
          ? [
              'Which of those has the lowest delivery fee?',
              'Estimate cost for 50 bags of the cheapest option',
              'Show only in-stock suppliers near me',
            ]
          : [
              'Top 10 cement suppliers near me',
              'Compare rebar 12mm prices across shops',
              'Cheapest Dangote OPC cement 50 kg bag',
            ];

      const deliveredTotals = enrichedComparison
        .map((r) => {
          const qtyMatch = trimmed.match(
            /\b(\d{1,5})\s*(?:bags?|pcs?|pieces?|bars?|sheets?|quintals?|kuntals?|m3|m³|gallons?|kg|ከረጢት|ጆንያ|ኩንታል|ፍሬ)\b/i,
          );
          const qty =
            aiResult.queryMeta?.targetQuantity ??
            (qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1);
          const total =
            typeof r.deliveryFeeEtb === 'number'
              ? Math.round(r.priceEtb * qty + r.deliveryFeeEtb)
              : null;
          return { qty, total };
        });

      const validDelivered = deliveredTotals
        .map((d, idx) => ({ idx, total: d.total, qty: d.qty }))
        .filter((d): d is { idx: number; total: number; qty: number } => d.total !== null);
      const bestDelivered =
        validDelivered.length > 0
          ? [...validDelivered].sort((a, b) => a.total - b.total)[0]
          : null;

      const withDistance = enrichedComparison.filter(
        (r) => typeof r.distanceKm === 'number',
      );
      const closestRow =
        withDistance.length > 0
          ? [...withDistance].sort((a, b) => a.distanceKm! - b.distanceKm!)[0]
          : null;

      const finalComparison = enrichedComparison.map((row, idx) => ({
        ...row,
        estimatedDeliveredTotalEtb: deliveredTotals[idx]?.total ?? null,
        isBestDelivered: Boolean(bestDelivered && bestDelivered.idx === idx),
      }));

      const uniqueShopNames = new Set(finalComparison.map((r) => r.shopName));
      const comparisonWinner =
        uniqueShopNames.size >= 2
          ? {
              bestPriceShop: priceInsight?.bestValueShop ?? null,
              bestPriceEtb: priceInsight?.lowestPriceEtb ?? null,
              bestDeliveryShop: priceInsight?.lowestDeliveryShop ?? null,
              bestDeliveryEtb: priceInsight?.lowestDeliveryEtb ?? null,
              closestShop: closestRow?.shopName ?? null,
              closestDistanceKm: closestRow?.distanceKm ?? null,
              bestDeliveredShop: bestDelivered
                ? finalComparison[bestDelivered.idx]?.shopName ?? null
                : null,
              bestDeliveredTotalEtb: bestDelivered?.total ?? null,
              estimatedQuantity: deliveredTotals[0]?.qty ?? null,
            }
          : null;

      return {
        ...aiResult,
        comparison: finalComparison,
        priceInsight,
        comparisonWinner,
        projectEstimate,
        budgetNotice,
        followUpSuggestions,
        buyerLocationUsed: hasUserCoords,
      };
  }

  async broadcastQuoteVoice(
    input: { audioBase64: string; mimeType: string; buyerEmail?: string },
    user: SafeUser | null,
  ) {
    const transcript = await this.geminiService.transcribeAudio(
      input.audioBase64,
      input.mimeType,
    );
    const broadcast = await this.broadcastQuote(
      { request: transcript, buyerEmail: input.buyerEmail },
      user,
    );
    return { transcript, ...broadcast };
  }

  async extractFromMaterialImage(
    input: {
      imageBase64: string;
      mimeType: string;
      autoBroadcast?: boolean;
      buyerEmail?: string;
    },
    user: SafeUser | null,
  ) {
    const extractedText = await this.geminiService.extractTextFromMaterialImage(
      input.imageBase64,
      input.mimeType,
    );
    if (input.autoBroadcast) {
      const broadcast = await this.broadcastQuote(
        { request: extractedText, buyerEmail: input.buyerEmail },
        user,
      );
      return { extractedText, broadcast };
    }
    return { extractedText, broadcast: null };
  }

  async askShopAssistantVoice(input: {
    audioBase64: string;
    mimeType: string;
    shopSlug?: string;
    userLat?: number | null;
    userLng?: number | null;
    history?: ConversationTurn[];
  }) {
    const transcript = await this.geminiService.transcribeAudio(
      input.audioBase64,
      input.mimeType,
    );
    const result = await this.askShopAssistant(
      transcript,
      input.shopSlug,
      input.userLat,
      input.userLng,
      input.history,
    );
    return { transcript, ...result };
  }

  async getMyQuotes(user: SafeUser) {
    return this.prisma.quote.findMany({
      where: { userId: user.id },
      include: {
        shop: { select: { id: true, slug: true, name: true, nameAm: true } },
        orders: {
          select: { id: true, referenceCode: true, status: true },
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async getQuoteById(id: string) {
    const quote = await this.prisma.quote.findUnique({
      where: { id },
      include: {
        shop: {
          select: {
            id: true,
            slug: true,
            name: true,
            nameAm: true,
            deliveryFee: true,
            deliveryNote: true,
          },
        },
      },
    });
    if (!quote) {
      throw new NotFoundException('Quote not found.');
    }
    return quote;
  }

  async answerEscalation(
    actor: SafeUser,
    quoteId: string,
    ownerNote: string,
  ) {
    if (!ownerNote.trim()) {
      throw new BadRequestException('ownerNote is required.');
    }
    const quote = await this.prisma.quote.findUnique({
      where: { id: quoteId },
      select: { id: true, shopId: true, notes: true },
    });
    if (!quote) {
      throw new NotFoundException('Quote not found.');
    }
    if (actor.role !== 'ADMIN' && actor.shopId !== quote.shopId) {
      throw new ForbiddenException(
        'You can only answer escalated quotes for your own shop.',
      );
    }

    return this.prisma.quote.update({
      where: { id: quoteId },
      data: {
        ownerNote: ownerNote.trim(),
        status: 'READY',
        notes: [...quote.notes, `Owner reply: ${ownerNote.trim()}`],
      },
    });
  }

  async broadcastQuote(
    input: {
      request: string;
      buyerEmail?: string;
      buyerAddress?: string;
      userLat?: number | null;
      userLng?: number | null;
    },
    user: SafeUser | null,
  ) {
    const rawRequest = input.request.trim();
    if (!rawRequest) {
      throw new BadRequestException(
        'Please describe the construction materials you want quoted.',
      );
    }

    // Handle short greetings warmly instead of throwing a length validation error.
    if (
      /^(hi+|hii+|hey+|hello+|helo+|selam|salam|slam|ሰላም|good\s+(morning|afternoon|evening))[\s!?.]*$/i.test(
        rawRequest,
      )
    ) {
      return {
        sentCount: 0,
        locationFilter: null,
        originalRequest: rawRequest,
        correctedRequest: rawRequest,
        buyerEmail: null,
        message:
          'Selam! I am WagaQuote AI. List the construction materials and quantities you need (e.g. "20 bags Dangote cement, 10 pcs rebar 12mm in Kality") and I will fix any typos, check real supplier prices, and send your quote directly to registered shops.',
        shops: [],
      };
    }

    const emailCandidate = (input.buyerEmail?.trim() || user?.email || '').toLowerCase();
    const buyerEmail =
      emailCandidate && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailCandidate)
        ? emailCandidate
        : null;

    const allShops = await this.prisma.shop.findMany({
      include: {
        owner: { select: { email: true, name: true } },
        products: true,
        subscription: { include: { plan: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (allShops.length === 0) {
      throw new NotFoundException('No registered shops are available yet.');
    }

    const knownLocations = Array.from(
      new Set(
        allShops
          .map((s) => (s.location ?? '').split(',')[0].trim())
          .filter(Boolean),
      ),
    );

    const parsed = await this.geminiService.parseAndCorrectQuoteBroadcast(
      rawRequest,
      knownLocations,
    );

    if (!parsed.isValidQuote) {
      // Auto-route advice, comparison, and general construction questions to the AI assistant
      // instead of rejecting them when the user stays in Build Quote mode.
      const assistant = await this.askShopAssistant(
        rawRequest,
        undefined,
        input.userLat ?? null,
        input.userLng ?? null,
      );
      return {
        sentCount: 0,
        locationFilter: null,
        originalRequest: rawRequest,
        correctedRequest: rawRequest,
        buyerEmail,
        message: assistant.answer,
        shops: [],
        assistantResponse: assistant,
      };
    }

    const filterLower = parsed.locationFilter?.toLowerCase() ?? null;
    const targetShops = filterLower
      ? allShops.filter((s) => {
          const hay = `${s.location ?? ''} ${s.address ?? ''} ${s.name}`.toLowerCase();
          return hay.includes(filterLower);
        })
      : allShops;

    if (targetShops.length === 0) {
      return {
        sentCount: 0,
        locationFilter: parsed.locationFilter,
        originalRequest: rawRequest,
        correctedRequest: parsed.correctedRequest,
        buyerEmail,
        message: `No registered shops were found in "${parsed.locationFilter}". Try removing the area name to send to all ${allShops.length} shops.`,
        shops: [],
      };
    }

    const validUntil = new Date(
      Date.now() + QUOTE_VALIDITY_HOURS * 60 * 60 * 1000,
    );

    const hasCoords =
      typeof input.userLat === 'number' &&
      Number.isFinite(input.userLat) &&
      typeof input.userLng === 'number' &&
      Number.isFinite(input.userLng);

    const calcDistanceKm = (lat2: number, lon2: number) => {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const R = 6371;
      const dLat = toRad(lat2 - input.userLat!);
      const dLon = toRad(lon2 - input.userLng!);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(input.userLat!)) *
          Math.cos(toRad(lat2)) *
          Math.sin(dLon / 2) ** 2;
      return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
    };

    const buyerAddress =
      input.buyerAddress?.trim() ||
      (hasCoords
        ? `GPS (${input.userLat!.toFixed(5)}, ${input.userLng!.toFixed(5)})`
        : parsed.locationFilter || null);

    const contacted: Array<{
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
      matchedItemCount: number;
      subtotal: number;
      deliveryFee: number | null;
      deliveryFeeLabel: string;
      total: number | null;
      distanceKm: number | null;
    }> = [];

    const isUnitCompatible = (reqUnit: string | null, prodUnit: string) => {
      if (!reqUnit) return true;
      const r = reqUnit.toLowerCase();
      const p = prodUnit.toLowerCase();
      const reqIsQuintal = r.includes('quintal') || r.includes('kuntal') || r.includes('ኩንታል');
      const prodIsQuintal = p.includes('quintal') || p.includes('kuntal') || p.includes('ኩንታል');
      const reqIsBag = r.includes('bag') || r.includes('50') || r.includes('jonya') || r.includes('ከረጢት') || r.includes('ጆንያ');
      const prodIsBag = p.includes('bag') || p.includes('50');
      if (reqIsQuintal && prodIsBag) return false;
      if (reqIsBag && prodIsQuintal) return false;
      return true;
    };

    const discountRequested =
      Boolean(parsed.discountRequested) ||
      /\b(discount|cheaper|lower\s+price|bargain|negotiate|reduce\s+price|best\s+price|wholesale\s+deal)\b|%\s*off|ቅናሽ|ቀንስልኝ|ቀንስ/i.test(
        rawRequest,
      );
    const unitMismatchSet = new Set<string>();
    const pendingQuotesData: Array<{
      shop: (typeof targetShops)[number];
      matchedItems: Array<{
        productId: string;
        nameEn: string;
        nameAm: string;
        unit: string;
        unitAm: string | null;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
        priceUpdatedAt: string;
      }>;
      subtotal: number;
      total: number | null;
      distanceKm: number | null;
      deliveryFeeLabel: string;
    }> = [];

    for (const shop of targetShops) {
      // Deterministically match extracted items against this shop's live DB catalog.
      const matchedItems: Array<{
        productId: string;
        nameEn: string;
        nameAm: string;
        unit: string;
        unitAm: string | null;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
        priceUpdatedAt: string;
      }> = [];

      for (const reqItem of parsed.items ?? []) {
        const needle = reqItem.itemText.toLowerCase();
        const nameMatches = shop.products.filter(
          (p) =>
            p.nameEn.toLowerCase() === needle ||
            p.nameEn.toLowerCase().includes(needle) ||
            needle.includes(p.nameEn.toLowerCase()) ||
            p.nameAm.toLowerCase().includes(needle) ||
            p.aliases.some((a) => needle.includes(a.toLowerCase())),
        );
        const found = nameMatches.find((p) => isUnitCompatible(reqItem.unit, p.unit));

        if (!found && nameMatches.length > 0 && reqItem.unit) {
          unitMismatchSet.add(`${reqItem.itemText} (${reqItem.unit})`);
        }

        if (found) {
          const qty = Math.max(1, Math.round(reqItem.quantity ?? 1));
          matchedItems.push({
            productId: found.id,
            nameEn: found.nameEn,
            nameAm: found.nameAm,
            unit: found.unit,
            unitAm: found.unitAm,
            quantity: qty,
            unitPrice: found.price,
            lineTotal: Math.round(found.price * qty * 100) / 100,
            priceUpdatedAt: found.priceUpdatedAt.toISOString(),
          });
        }
      }

      const subtotal = matchedItems.reduce((sum, i) => sum + i.lineTotal, 0);
      const total =
        subtotal > 0 && shop.deliveryFee !== null
          ? subtotal + shop.deliveryFee
          : null;
      const distanceKm =
        hasCoords &&
        typeof shop.latitude === 'number' &&
        typeof shop.longitude === 'number'
          ? calcDistanceKm(shop.latitude, shop.longitude)
          : null;
      const deliveryFeeLabel =
        shop.deliveryFee === null
          ? 'Unknown (Owner confirms)'
          : `${shop.deliveryFee.toLocaleString('en-US')} ETB`;

      pendingQuotesData.push({
        shop,
        matchedItems,
        subtotal,
        total,
        distanceKm,
        deliveryFeeLabel,
      });
    }

    const unitMismatchItems = Array.from(unitMismatchSet);
    const anyCatalogMatch = pendingQuotesData.some((d) => d.matchedItems.length > 0);
    const warnings: Array<{
      code: 'DISCOUNT_REQUESTED' | 'UNIT_MISMATCH' | 'NO_CATALOG_MATCH';
      message: string;
    }> = [];

    if (discountRequested) {
      warnings.push({
        code: 'DISCOUNT_REQUESTED',
        message:
          'Discount requests are never auto-applied. Standard catalog prices are shown below, and this quote is marked NEEDS_OWNER so shop owners can review it.',
      });
    }
    if (unitMismatchItems.length > 0) {
      warnings.push({
        code: 'UNIT_MISMATCH',
        message: `Unit mismatch blocked for ${unitMismatchItems.join(', ')}. WagaQuote never converts 50 kg bags (ጆንያ/ከረጢት) into quintals (100 kg / ኩንታል) or vice versa — confirm the unit directly or click "Quote & Order →" for EN/AM clarification.`,
      });
    } else if (!anyCatalogMatch && (parsed.items?.length ?? 0) > 0) {
      warnings.push({
        code: 'NO_CATALOG_MATCH',
        message:
          'No exact catalog items matched this request across the listed shops. Quotes were forwarded as NEEDS_OWNER so shop owners can confirm pricing manually.',
      });
    }

    const quoteStatus = warnings.length > 0 ? 'NEEDS_OWNER' : 'READY';

    for (const entry of pendingQuotesData) {
      const { shop, matchedItems, subtotal, total, distanceKm, deliveryFeeLabel } =
        entry;
      const created = await this.prisma.quote.create({
        data: {
          shopId: shop.id,
          userId: user?.id ?? null,
          rawRequest: parsed.correctedRequest,
          correctedRequest: parsed.correctedRequest,
          buyerEmail,
          itemsJson: matchedItems as unknown as Prisma.InputJsonValue,
          subtotal,
          deliveryFee: shop.deliveryFee,
          total,
          validUntil,
          status: quoteStatus,
          notes: [
            parsed.locationFilter
              ? `Sent to registered shops in ${parsed.locationFilter}.`
              : 'Sent to all registered shops on WagaQuote.',
            ...(buyerAddress ? [`Buyer Address: ${buyerAddress}`] : []),
            ...(distanceKm !== null ? [`Distance from buyer: ${distanceKm} km`] : []),
            ...(matchedItems.length > 0
              ? [`Auto-matched ${matchedItems.length} item(s) from live shop catalog.`]
              : ['No catalog items auto-matched; owner confirmation required.']),
            ...(discountRequested
              ? ['Discount requested — not auto-applied; owner approval required.']
              : []),
            ...(unitMismatchItems.length > 0
              ? [`Unit mismatch blocked: ${unitMismatchItems.join(', ')}.`]
              : []),
            ...(buyerEmail
              ? [`Buyer reply email: ${buyerEmail}`]
              : ['No buyer reply email was provided.']),
          ],
        },
      });

      contacted.push({
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        location: shop.location,
        address: shop.address,
        logoUrl: shop.logoUrl,
        contactEmail: shop.owner?.email ?? null,
        latitude: shop.latitude,
        longitude: shop.longitude,
        planTier: shop.subscription?.plan.tier ?? 'STARTER',
        quoteId: created.id,
        matchedItemCount: matchedItems.length,
        subtotal,
        deliveryFee: shop.deliveryFee,
        deliveryFeeLabel,
        total,
        distanceKm,
      });
    }

    // Sort suppliers by lowest total (when known), then lowest subtotal, then closest distance.
    contacted.sort((a, b) => {
      const aVal = a.total ?? (a.subtotal > 0 ? a.subtotal : Number.MAX_SAFE_INTEGER);
      const bVal = b.total ?? (b.subtotal > 0 ? b.subtotal : Number.MAX_SAFE_INTEGER);
      if (aVal !== bVal) return aVal - bVal;
      return (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER);
    });

    const areaText = parsed.locationFilter
      ? ` in ${parsed.locationFilter}`
      : ' across all areas';
    const shopWord = contacted.length === 1 ? 'shop' : 'shops';
    const summaryMessage =
      !anyCatalogMatch && unitMismatchItems.length > 0
        ? `I forwarded your request to ${contacted.length} ${shopWord}${areaText} for manual confirmation, and blocked automatic pricing due to a unit mismatch.`
        : !anyCatalogMatch && warnings.length > 0
          ? `I forwarded your request to ${contacted.length} ${shopWord}${areaText} for manual pricing because no exact catalog items matched.`
          : discountRequested
            ? `I sent your quote to ${contacted.length} ${shopWord}${areaText} with standard catalog prices (discounts require owner approval).`
            : `I have sent your corrected quote to ${contacted.length} ${shopWord}${areaText} and generated downloadable comparison sheets (PDF, Word, Excel).`;

    return {
      sentCount: contacted.length,
      locationFilter: parsed.locationFilter,
      originalRequest: rawRequest,
      correctedRequest: parsed.correctedRequest,
      buyerEmail,
      buyerAddress,
      discountRequested,
      unitMismatchItems,
      warnings,
      message: summaryMessage,
      shops: contacted,
    };
  }

  async replyToQuoteByEmail(
    actor: SafeUser,
    quoteId: string,
    replyMessage: string,
  ) {
    const cleanReply = replyMessage.trim();
    if (cleanReply.length < 2) {
      throw new BadRequestException('Please write a reply message before sending.');
    }

    const quote = await this.prisma.quote.findUnique({
      where: { id: quoteId },
      include: {
        shop: {
          include: { owner: { select: { email: true } } },
        },
        user: { select: { email: true } },
      },
    });
    if (!quote) {
      throw new NotFoundException('Quote not found.');
    }

    const ownsShop =
      actor.role === 'ADMIN' ||
      actor.shopId === quote.shopId ||
      quote.shop.ownerId === actor.id;
    if (!ownsShop) {
      throw new ForbiddenException(
        'You can only reply to quotes belonging to your own shop.',
      );
    }

    const recipientEmail = quote.buyerEmail || quote.user?.email || null;
    if (!recipientEmail) {
      throw new BadRequestException(
        'This quote has no buyer email address attached, so an email reply cannot be sent.',
      );
    }

    const deliveryMode = await this.mailService.sendQuoteReplyEmail({
      toEmail: recipientEmail,
      shopName: quote.shop.name,
      shopLocation: quote.shop.location,
      shopContactEmail: quote.shop.owner?.email ?? null,
      originalQuote: quote.correctedRequest || quote.rawRequest,
      replyMessage: cleanReply,
      subtotalEtb: quote.subtotal > 0 ? quote.subtotal : undefined,
    });

    const updated = await this.prisma.quote.update({
      where: { id: quoteId },
      data: {
        ownerNote: cleanReply,
        status: 'REPLIED',
        notes: [...quote.notes, `Email reply sent to ${recipientEmail}: ${cleanReply}`],
      },
    });

    return {
      quote: updated,
      sentTo: recipientEmail,
      deliveryMode,
    };
  }
}
