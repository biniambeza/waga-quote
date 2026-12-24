import type { ExtractedQuoteItem } from '../gemini/gemini.service.js';

export interface PricedCatalogProduct {
  id: string;
  nameEn: string;
  nameAm: string;
  aliases: string[];
  unit: string;
  unitAm: string | null;
  price: number;
  stockQty?: number | null;
  inStock?: boolean;
  priceUpdatedAt: Date;
}

export interface CalculatedLineItem {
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

export interface ClarificationItem {
  itemText: string;
  questionEn: string;
  questionAm?: string;
}

export interface EscalationItem {
  itemText: string;
  quantity?: number | null;
  unit?: string | null;
  reason: 'UNKNOWN_ITEM' | 'DISCOUNT_REQUEST' | 'UNIT_MISMATCH';
  note?: string;
}

export interface QuoteCalculationResult {
  status: 'READY' | 'NEEDS_CLARIFICATION' | 'NEEDS_OWNER';
  items: CalculatedLineItem[];
  subtotal: number;
  deliveryFee: number | null;
  total: number | null;
  clarifications: ClarificationItem[];
  escalations: EscalationItem[];
  notes: string[];
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function detectUnitFamily(text: string): string | null {
  const s = text.toLowerCase();
  if (/(quintal|kuntal|ኩንታል|100\s*kg|100\s*ኪ)/.test(s)) return 'quintal';
  if (/(50\s*kg|50\s*ኪ|\bbag\b|ከረጢት|keretit|ጆንያ|jonya)/.test(s)) return 'bag_50kg';
  if (/(m³|m3|cubic|ሜትር\s*ኩብ|meter\s*cube)/.test(s)) return 'm3';
  if (/(12\s*m\s*bar|12\s*ሜትር|\bbar\b|\bpcs?\b|piece|ፍሬ)/.test(s)) return 'piece';
  if (/(\bkg\b|ኪ\.ግ|ኪሎ|kilo)/.test(s)) return 'kg';
  return null;
}

export function unitsAreCompatible(
  requestedUnit: string | null,
  productUnit: string,
  productUnitAm: string | null,
): boolean {
  if (!requestedUnit) return true;
  const reqFamily = detectUnitFamily(requestedUnit);
  const prodFamily = detectUnitFamily(`${productUnit} ${productUnitAm ?? ''}`);

  if (!reqFamily || !prodFamily) {
    // Allow substring match when unit wording is free-form.
    const r = requestedUnit.toLowerCase().trim();
    const p = `${productUnit} ${productUnitAm ?? ''}`.toLowerCase();
    return p.includes(r) || r.includes(productUnit.toLowerCase());
  }

  // Strictly block incompatible units (e.g., bag_50kg vs quintal).
  return reqFamily === prodFamily;
}

export function calculateQuote(
  extractedItems: ExtractedQuoteItem[],
  discountRequested: boolean,
  catalog: PricedCatalogProduct[],
  shopDeliveryFee: number | null,
): QuoteCalculationResult {
  const byId = new Map(catalog.map((p) => [p.id, p]));
  const items: CalculatedLineItem[] = [];
  const clarifications: ClarificationItem[] = [];
  const escalations: EscalationItem[] = [];
  const notes: string[] = [];

  for (const entry of extractedItems) {
    if (entry.ambiguous) {
      clarifications.push({
        itemText: entry.itemText,
        questionEn:
          entry.clarifyingQuestionEn ??
          `Please clarify the exact product, unit, and quantity for "${entry.itemText}".`,
        questionAm:
          entry.clarifyingQuestionAm ??
          `እባክዎ ለ"${entry.itemText}" ትክክለኛውን አይነት፣ መለኪያ እና ብዛት ያብራሩ።`,
      });
      continue;
    }

    if (!entry.productId || !byId.has(entry.productId)) {
      escalations.push({
        itemText: entry.itemText,
        quantity: entry.quantity,
        unit: entry.unit,
        reason: 'UNKNOWN_ITEM',
        note: 'Item is not on the shop price list. Sent to the shop owner.',
      });
      continue;
    }

    const product = byId.get(entry.productId)!;

    if (!unitsAreCompatible(entry.unit, product.unit, product.unitAm)) {
      escalations.push({
        itemText: entry.itemText,
        quantity: entry.quantity,
        unit: entry.unit,
        reason: 'UNIT_MISMATCH',
        note: `Requested unit "${entry.unit}" does not match catalog unit "${product.unit}".`,
      });
      clarifications.push({
        itemText: entry.itemText,
        questionEn: `"${product.nameEn}" is sold by "${product.unit}". Do you want to quote in ${product.unit}?`,
        questionAm: `"${product.nameAm}" የሚሸጠው በ"${product.unitAm ?? product.unit}" ነው። በዚሁ መለኪያ እንስራልዎት?`,
      });
      continue;
    }

    if (entry.quantity === null || entry.quantity <= 0) {
      clarifications.push({
        itemText: entry.itemText,
        questionEn: `How many ${product.unit} of ${product.nameEn} do you need?`,
        questionAm: `ስንት ${product.unitAm ?? product.unit} ${product.nameAm} ይፈልጋሉ?`,
      });
      continue;
    }

    if (entry.quantity > 10000) {
      notes.push(
        `Large quantity requested for ${product.nameEn} (${entry.quantity} ${product.unit}). Owner confirmation required.`,
      );
    }

    if (product.inStock === false) {
      notes.push(
        `${product.nameEn} is currently marked out of stock — owner must confirm availability before order approval.`,
      );
    } else if (
      typeof product.stockQty === 'number' &&
      entry.quantity > product.stockQty
    ) {
      notes.push(
        `Requested ${entry.quantity} ${product.unit} of ${product.nameEn} exceeds listed stock (${product.stockQty}) — owner must confirm availability.`,
      );
    }

    const lineTotal = roundMoney(entry.quantity * product.price);
    items.push({
      productId: product.id,
      nameEn: product.nameEn,
      nameAm: product.nameAm,
      unit: product.unit,
      unitAm: product.unitAm,
      quantity: entry.quantity,
      unitPrice: roundMoney(product.price),
      lineTotal,
      priceUpdatedAt: product.priceUpdatedAt.toISOString(),
    });
  }

  if (discountRequested) {
    escalations.push({
      itemText: 'Discount request',
      reason: 'DISCOUNT_REQUEST',
      note: 'The agent never gives discounts automatically. Sent to the shop owner.',
    });
    notes.push(
      'Discount requests are reviewed by the shop owner — catalog prices are shown below.',
    );
  }

  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + item.lineTotal, 0),
  );

  // Unknown delivery fee stays null — NEVER zero.
  const deliveryFee =
    shopDeliveryFee === null ? null : roundMoney(shopDeliveryFee);
  const total =
    deliveryFee === null || escalations.length > 0
      ? null
      : roundMoney(subtotal + deliveryFee);

  let status: QuoteCalculationResult['status'] = 'READY';
  if (clarifications.length > 0) {
    status = 'NEEDS_CLARIFICATION';
  } else if (escalations.length > 0) {
    status = 'NEEDS_OWNER';
  }

  return {
    status,
    items,
    subtotal,
    deliveryFee,
    total,
    clarifications,
    escalations,
    notes,
  };
}
