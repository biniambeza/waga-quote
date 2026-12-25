import { describe, expect, it } from 'vitest';
import { calculateEngineeringBom } from './bom-calculator.js';

describe('calculateEngineeringBom', () => {
  it('calculates concrete slab materials deterministically', () => {
    const bom = calculateEngineeringBom('estimate 10m x 8m x 0.15m concrete slab');
    expect(bom).not.toBeNull();
    expect(bom!.jobType).toBe('CONCRETE_SLAB');
    expect(bom!.items[0].productName).toContain('Cement');
    expect(bom!.items[0].quantity).toBeGreaterThan(50);
    expect(bom!.items[1].unit).toBe('m³');
    expect(bom!.items[2].unit).toBe('m³');
  });

  it('calculates block wall with 5% wastage', () => {
    const bom = calculateEngineeringBom('20m x 3m block wall 15cm');
    expect(bom).not.toBeNull();
    expect(bom!.jobType).toBe('BLOCK_WALL');
    expect(bom!.items[0].productName).toContain('15cm');
    expect(bom!.items[0].quantity).toBe(Math.ceil(60 * 12.5 * 1.05));
  });

  it('calculates plastering quantities for m2 area', () => {
    const bom = calculateEngineeringBom('plaster 100 m2 wall');
    expect(bom).not.toBeNull();
    expect(bom!.jobType).toBe('PLASTERING');
    expect(bom!.items[0].quantity).toBeGreaterThan(10);
  });

  it('returns null for non-BOM queries', () => {
    expect(calculateEngineeringBom('cheapest dangote cement in kality')).toBeNull();
  });
});
