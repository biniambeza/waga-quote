/**
 * Deterministic construction engineering Bill of Materials (BOM) calculator.
 * Uses standard Ethiopian / East African material mix ratios so AI never guesses quantities.
 */

export interface BomLineRequest {
  productName: string;
  unit: string;
  quantity: number;
}

export interface BomCalculationResult {
  jobType: 'CONCRETE_SLAB' | 'BLOCK_WALL' | 'PLASTERING';
  summary: string;
  items: BomLineRequest[];
}

/**
 * Parse natural-language dimensions for common jobs:
 * - "10m x 8m x 0.15m slab" or "10x8x15cm slab" or "concrete 12 m x 6 m x 20 cm"
 * - "20m x 3m block wall" or "wall 15x3m"
 * - "50 m2 plaster" or "plastering 80 sqm"
 */
export function calculateEngineeringBom(query: string): BomCalculationResult | null {
  const lower = query.toLowerCase();

  // 1. Concrete slab / foundation / floor (3 dimensions)
  if (/slab|concrete|foundation|floor|ርብራብ|ኮንክሪት/.test(lower)) {
    const match = lower.match(
      /(\d+(?:\.\d+)?)\s*(m|cm)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(m|cm)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(m|cm)?/,
    );
    if (match) {
      const toMeters = (val: number, unit?: string) => {
        if (unit === 'cm') return val / 100;
        if (!unit && val >= 5 && val <= 60) return val / 100; // heuristic for thickness like "15" cm
        return val;
      };
      const lengthM = Number(match[1]) / (match[2] === 'cm' ? 100 : 1);
      const widthM = Number(match[3]) / (match[4] === 'cm' ? 100 : 1);
      const depthM = toMeters(Number(match[5]), match[6]);

      const wetVolume = lengthM * widthM * depthM;
      if (wetVolume > 0 && wetVolume < 5000) {
        // Dry volume = wet * 1.54, standard 1:2:4 mix (sum = 7)
        const dryVolume = wetVolume * 1.54;
        const cementM3 = dryVolume / 7;
        const cementBags = Math.ceil(cementM3 / 0.035); // 50 kg bag ≈ 0.035 m³
        const sandM3 = Math.max(1, Math.ceil((dryVolume * 2) / 7));
        const gravelM3 = Math.max(1, Math.ceil((dryVolume * 4) / 7));

        return {
          jobType: 'CONCRETE_SLAB',
          summary: `Concrete slab ${lengthM}m × ${widthM}m × ${depthM}m (${wetVolume.toFixed(2)} m³ wet, 1:2:4 mix): ${cementBags} bags cement, ${sandM3} m³ sand, ${gravelM3} m³ gravel.`,
          items: [
            { productName: 'OPC Cement', unit: '50 kg bag', quantity: cementBags },
            { productName: 'Washed River Sand', unit: 'm³', quantity: sandM3 },
            { productName: 'Crushed Aggregate (Gravel 02)', unit: 'm³', quantity: gravelM3 },
          ],
        };
      }
    }
  }

  // 2. Hollow concrete block wall (2 dimensions)
  if (/wall|block\s*wall|ብሎኬት\s*ግድግዳ|ግድግዳ/.test(lower)) {
    const match = lower.match(
      /(\d+(?:\.\d+)?)\s*m?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*m?/,
    );
    if (match) {
      const lengthM = Number(match[1]);
      const heightM = Number(match[2]);
      const areaM2 = lengthM * heightM;
      if (areaM2 > 0 && areaM2 < 10000) {
        // Standard 12.5 HCB blocks per m² (+5% wastage)
        const blocks = Math.ceil(areaM2 * 12.5 * 1.05);
        const cementBags = Math.max(1, Math.ceil(areaM2 * 0.25));
        const sandM3 = Math.max(1, Math.ceil(areaM2 * 0.03));
        const is15 = /15\s*cm|15cm|ባለ\s*15/.test(lower);
        const blockName = is15
          ? 'Hollow Concrete Block 15cm (HCB)'
          : 'Hollow Concrete Block 20cm (HCB)';

        return {
          jobType: 'BLOCK_WALL',
          summary: `Block wall ${lengthM}m × ${heightM}m (${areaM2.toFixed(1)} m² incl. 5% wastage): ${blocks} blocks, ${cementBags} bags cement, ${sandM3} m³ sand.`,
          items: [
            { productName: blockName, unit: 'piece', quantity: blocks },
            { productName: 'Derba PPC Cement', unit: '50 kg bag', quantity: cementBags },
            { productName: 'Washed River Sand', unit: 'm³', quantity: sandM3 },
          ],
        };
      }
    }
  }

  // 3. Plastering (area in m² / sqm)
  if (/plaster|ልስን/.test(lower)) {
    const match = lower.match(/(\d+(?:\.\d+)?)\s*(?:m2|m²|sqm)/);
    if (match) {
      const areaM2 = Number(match[1]);
      if (areaM2 > 0 && areaM2 < 20000) {
        // ~20mm plaster coat, 1:4 cement-sand ratio
        const cementBags = Math.max(1, Math.ceil(areaM2 * 0.17));
        const sandM3 = Math.max(1, Math.ceil(areaM2 * 0.025));

        return {
          jobType: 'PLASTERING',
          summary: `Plastering ${areaM2} m² (1:4 mix): ${cementBags} bags PPC cement, ${sandM3} m³ river sand.`,
          items: [
            { productName: 'Derba PPC Cement', unit: '50 kg bag', quantity: cementBags },
            { productName: 'Washed River Sand', unit: 'm³', quantity: sandM3 },
          ],
        };
      }
    }
  }

  return null;
}
