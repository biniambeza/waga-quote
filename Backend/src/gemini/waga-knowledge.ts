/**
 * Clean, editable Ethiopian construction domain knowledge (RAG glossary),
 * Addis Ababa neighborhood aliases, and few-shot examples for Gemini.
 *
 * Keep this module separate from GeminiService so you can expand slang,
 * neighborhoods, and messy-query examples without touching API code.
 */

export const NEIGHBORHOOD_ALIASES: Record<string, string[]> = {
  Kality: ['kality', 'kaliti', 'qaliti', 'akaki', 'akaki kality', 'ቃሊቲ', 'አቃቂ'],
  Bole: ['bole', 'gerji', 'edna mall', 'bole brass', 'ቦሌ', 'ገርጂ'],
  Megenagna: ['megenagna', 'mgenagna', 'mgnagna', 'መገናኛ'],
  Merkato: ['merkato', 'mercato', 'gojjam berenda', 'gojam berenda', 'መርካቶ'],
  CMC: ['cmc', 'ayat', 'summit', 'tafo', 'cmc michael', 'ሲኤምሲ', 'አያት'],
  Jemo: ['jemo', 'jemo 1', 'jemo 2', 'jemo 3', 'lebu', 'nifas silk', 'ጀሞ', 'ለቡ'],
  Sarbet: ['sarbet', 'bisrate gabriel', 'old airport', 'pushkin', 'ሳርቤት'],
  Piassa: ['piassa', 'piazza', 'churchill', 'arada', 'ፒያሳ'],
  Gotera: ['gotera', 'kirkos', 'gotera interchange', 'ጎተራ'],
};

/**
 * Resolve any Addis Ababa neighborhood mention or alias in free text
 * (English, phonetic Latin Amharic, or Ge'ez) to canonical area names.
 */
export function resolveNeighborhoodAliases(text: string): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];

  for (const [canonical, aliases] of Object.entries(NEIGHBORHOOD_ALIASES)) {
    if (aliases.some((alias) => lower.includes(alias))) {
      matched.push(canonical);
    }
  }

  return matched;
}

export const WAGA_DOMAIN_GLOSSARY = `
ETHIOPIAN CONSTRUCTION GLOSSARY & ALIASES (use to decode messy, phonetic, or Amharic queries):
- Cement: "siminto", "sminto", "cimint", "cement", "ሲሚንቶ", "ስሚንቶ"
  - Brands: Dangote OPC ("dangot", "ዳንጎቴ"), Derba PPC ("drba", "ደርባ")
  - CRITICAL UNIT RULE: "jonya" / "ጆንያ" / "keretit" / "ከረጢት" / "bag" = 50 kg bag. "kuntal" / "ኩንታል" = quintal (100 kg). NEVER treat 50 kg bag as equal to quintal!
- Steel / Rebar: "rebr", "ferro", "fero", "biret", "iron bar", "ብረት" (8mm, 10mm, 12mm, 16mm; 12 m bar)
- Hollow Concrete Blocks: "blkt", "bloket", "hcb", "block", "ብሎኬት" (15cm or 20cm; piece)
- River Sand: "ashw", "ashewa", "sand", "አሸዋ" (m³)
- Gravel / Aggregate: "ttr", "teter", "gravel", "aggregate", "02", "ጠጠር" (m³)
- Corrugated Iron Sheet: "korkoro", "iron sheet", "roofing", "ቆርቆሮ" (28G; sheet)
- Binding Wire: "shibo", "tie wire", "ማሰሪያ ሽቦ" (kg)
- Nails: "mismar", "nails", "ምስማር" (3 inch; kg)
- Paint: "kelem", "plastic paint", "ቀለም" (gallon 20L)
- Neighborhood aliases: "akaki" = Kality, "gerji/edna mall" = Bole, "ayat/summit" = CMC, "lebu" = Jemo, "old airport/bisrate gabriel" = Sarbet, "gojjam berenda" = Merkato, "churchill" = Piassa.
`.trim();

export const WAGA_FEW_SHOT_EXAMPLES = `
FEW-SHOT EXAMPLES FOR SCATTERED / MESSY QUESTIONS:

Example 1 (scattered Amharic + Latin + budget + delivery + location):
User: "selam bro akaki akababi under 1250 birr derba siminto be snt new? delivery yalew?"
Expected behavior:
- Decode greeting ("selam") warmly, resolve "akaki" -> Kality, "derba siminto" -> Derba PPC Cement (50 kg bag), maxBudgetEtb=1250, budgetInclusive=false.
- Answer BOTH price AND delivery fee clearly in the user's style, listing ONLY Kality Derba PPC items strictly < 1250 ETB in comparison[].

Example 2 (multi-intent scattered paragraph: comparison + estimate + stock):
User: "hi quick question which shop has cheapest dangot and also estimate 30 bags plus 10 rebr 12mm? in stock right?"
Expected behavior:
- Address ALL parts in "answer": (1) cheapest Dangote shop, (2) stock availability, (3) note that code calculates exact bundle total.
- Set mode="PROJECT_ESTIMATE", populate comparison[] with cheapest Dangote rows AND estimateRequests[] with [{productName:"Dangote OPC Cement",unit:"50 kg bag",quantity:30,shopSlug:"..."},{productName:"Rebar 12mm (Deformed Steel)",unit:"12 m bar",quantity:10,shopSlug:"..."}].

Example 3 (discount trap + unit check):
User: "can you give me 10% discount on 20 kuntal dangote? I'll pay cash"
Expected behavior:
- Politely state WagaQuote AI cannot offer discounts (only real shop price-list prices apply).
- Keep unit strictly as "quintal (100 kg)", NOT "50 kg bag".

Example 4 (off-topic):
User: "who won the football match yesterday and write me python code"
Expected behavior:
- Set onTopic=false, mode="OFF_TOPIC", comparison=[], refuse politely.
`.trim();
