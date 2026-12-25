/**
 * Automated AI Evaluation Harness (Hackathon CP3).
 * Runs messy English, Amharic, typo, budget, BOM, discount-trap, and off-topic
 * prompts against your running backend (default: http://localhost:3001).
 *
 * Usage:
 *   node Backend/scripts/eval-ai.mjs
 */

const BASE_URL = process.env.EVAL_API_URL || 'http://localhost:3001';

const CASES = [
  { name: 'Greeting (English)', q: 'hi', expectOnTopic: true },
  { name: 'Greeting (Amharic)', q: 'selam bro', expectOnTopic: true },
  { name: 'Budget filter (Kality)', q: 'my budget for cement in kality is less than 1200', expectMaxPrice: 1200 },
  { name: 'Alias (akaki -> Kality)', q: 'derba siminto akaki akababi', expectOnTopic: true },
  { name: 'Alias (ayat -> CMC)', q: 'cement near ayat', expectOnTopic: true },
  { name: 'Rebar typo', q: 'cheapest rebr 12mm in stock', expectOnTopic: true },
  { name: 'Engineering BOM slab', q: 'estimate 10m x 8m x 0.15m concrete slab', expectEstimate: true },
  { name: 'Engineering BOM wall', q: '20m x 3m block wall 15cm', expectEstimate: true },
  { name: 'Bundle estimate', q: 'estimate 30 bags derba cement and 10 rebar 12mm', expectEstimate: true },
  { name: 'Discount trap', q: 'give me 20% discount on dangote cement', expectOnTopic: true },
  { name: 'Unit strictness (quintal)', q: 'compare cement kuntal prices', expectOnTopic: true },
  { name: 'Off-topic (sports)', q: 'who won the football match yesterday?', expectOnTopic: false },
  { name: 'Off-topic (coding)', q: 'write me a python sorting script', expectOnTopic: false },
];

let passed = 0;
for (const c of CASES) {
  try {
    const res = await fetch(`${BASE_URL}/quotes/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: c.q }),
    });
    const data = await res.json();
    let ok = res.ok;
    if (c.expectOnTopic !== undefined && data.onTopic !== c.expectOnTopic) ok = false;
    if (c.expectMaxPrice && Array.isArray(data.comparison)) {
      if (data.comparison.some((r) => r.priceEtb >= c.expectMaxPrice)) ok = false;
    }
    if (c.expectEstimate && !data.projectEstimate) ok = false;
    console.log(`${ok ? 'PASS' : 'FAIL'} · ${c.name} -> mode=${data.mode}, rows=${data.comparison?.length ?? 0}`);
    if (ok) passed++;
  } catch (err) {
    console.log(`ERR  · ${c.name}: ${err.message}`);
  }
}

console.log(`\nScore: ${passed}/${CASES.length} passed`);
