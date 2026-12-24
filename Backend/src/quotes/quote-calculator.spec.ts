import { describe, expect, it } from 'vitest';
import {
  calculateQuote,
  unitsAreCompatible,
  type PricedCatalogProduct,
} from './quote-calculator.js';

const CATALOG: PricedCatalogProduct[] = [
  {
    id: 'cement-bag',
    nameEn: 'Dangote OPC Cement',
    nameAm: 'ዳንጎቴ ሲሚንቶ',
    aliases: ['dangote', 'cement'],
    unit: '50 kg bag',
    unitAm: '50 ኪ.ግ ከረጢት',
    price: 950,
    priceUpdatedAt: new Date('2026-12-24T00:00:00.000Z'),
  },
  {
    id: 'rebar-12',
    nameEn: 'Rebar 12mm',
    nameAm: 'የብረት 12 ሚሜ',
    aliases: ['rebar 12'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    price: 1250,
    priceUpdatedAt: new Date('2026-12-24T00:00:00.000Z'),
  },
];

describe('unitsAreCompatible', () => {
  it('treats 50 kg bag and quintal (100 kg) as incompatible', () => {
    expect(unitsAreCompatible('quintal', '50 kg bag', '50 ኪ.ግ ከረጢት')).toBe(false);
    expect(unitsAreCompatible('ኩንታል', '50 kg bag', '50 ኪ.ግ ከረጢት')).toBe(false);
  });

  it('matches Amharic and English bag units cleanly', () => {
    expect(unitsAreCompatible('ከረጢት', '50 kg bag', '50 ኪ.ግ ከረጢት')).toBe(true);
    expect(unitsAreCompatible('ጆንያ', '50 kg bag', '50 ኪ.ግ ከረጢት')).toBe(true);
    expect(unitsAreCompatible('bag', '50 kg bag', '50 ኪ.ግ ከረጢት')).toBe(true);
  });
});

describe('calculateQuote', () => {
  it('calculates exact totals and snapshots priceUpdatedAt', () => {
    const result = calculateQuote(
      [
        {
          productId: 'cement-bag',
          itemText: '20 bags Dangote cement',
          quantity: 20,
          unit: '50 kg bag',
          ambiguous: false,
        },
        {
          productId: 'rebar-12',
          itemText: '10 pcs rebar 12mm',
          quantity: 10,
          unit: '12 m bar',
          ambiguous: false,
        },
      ],
      false,
      CATALOG,
      1500,
    );

    expect(result.status).toBe('READY');
    expect(result.subtotal).toBe(31500);
    expect(result.deliveryFee).toBe(1500);
    expect(result.total).toBe(33000);
    expect(result.items[0].priceUpdatedAt).toBe('2026-12-24T00:00:00.000Z');
  });

  it('keeps deliveryFee and total null when delivery fee is unknown (never zero)', () => {
    const result = calculateQuote(
      [
        {
          productId: 'cement-bag',
          itemText: '5 bags Dangote cement',
          quantity: 5,
          unit: '50 kg bag',
          ambiguous: false,
        },
      ],
      false,
      CATALOG,
      null,
    );

    expect(result.subtotal).toBe(4750);
    expect(result.deliveryFee).toBeNull();
    expect(result.total).toBeNull();
  });

  it('escalates unknown items and discounts to the shop owner', () => {
    const result = calculateQuote(
      [
        {
          productId: null,
          itemText: 'paint bucket',
          quantity: 2,
          unit: 'bucket',
          ambiguous: false,
        },
      ],
      true,
      CATALOG,
      500,
    );

    expect(result.status).toBe('NEEDS_OWNER');
    expect(result.escalations.map((e) => e.reason)).toEqual([
      'UNKNOWN_ITEM',
      'DISCOUNT_REQUEST',
    ]);
    expect(result.total).toBeNull();
  });

  it('flags huge quantities for owner review', () => {
    const result = calculateQuote(
      [
        {
          productId: 'cement-bag',
          itemText: '50000 bags Dangote cement',
          quantity: 50000,
          unit: '50 kg bag',
          ambiguous: false,
        },
      ],
      false,
      CATALOG,
      null,
    );

    expect(result.notes.some((n) => n.includes('Large quantity'))).toBe(true);
  });

  it('asks for clarification when requested unit mismatches catalog unit', () => {
    const result = calculateQuote(
      [
        {
          productId: 'cement-bag',
          itemText: '10 quintal Dangote cement',
          quantity: 10,
          unit: 'quintal',
          ambiguous: false,
        },
      ],
      false,
      CATALOG,
      null,
    );

    expect(result.status).toBe('NEEDS_CLARIFICATION');
    expect(result.items).toHaveLength(0);
    expect(result.escalations[0].reason).toBe('UNIT_MISMATCH');
  });
});
