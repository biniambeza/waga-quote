'use client';

import { useState } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  MicIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

type ScenarioId = 'mixed' | 'amharic' | 'unit_mismatch' | 'discount';

interface DemoLine {
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

interface DemoScenario {
  id: ScenarioId;
  label: string;
  badge: string;
  requestText: string;
  isVoice?: boolean;
  status: 'READY' | 'NEEDS_CLARIFICATION' | 'NEEDS_OWNER';
  statusLabel: string;
  extractedJson: string;
  lines: DemoLine[];
  subtotal: number | null;
  deliveryNote: string;
  verdict: string;
}

const SCENARIOS: DemoScenario[] = [
  {
    id: 'mixed',
    label: 'Mixed EN + AM',
    badge: 'READY',
    requestText: '20 ጆንያ ዳንጎቴ ሲሚንቶ እና 10 pcs rebar 12mm',
    isVoice: true,
    status: 'READY',
    statusLabel: 'Quote Ready',
    extractedJson: `{
  "items": [
    { "productId": "prod-addis-cement-dangote-50kg", "qty": 20, "unit": "50 kg bag" },
    { "productId": "prod-addis-rebar-12mm", "qty": 10, "unit": "12 m bar" }
  ],
  "discountRequested": false
}`,
    lines: [
      { name: 'Dangote OPC Cement', unit: '50 kg bag', qty: 20, unitPrice: 950, lineTotal: 19000 },
      { name: 'Rebar 12mm (Deformed Steel)', unit: '12 m bar', qty: 10, unitPrice: 1250, lineTotal: 12500 },
    ],
    subtotal: 31500,
    deliveryNote: 'Unknown (Owner confirms)',
    verdict: 'Both items matched real SKUs. Total is calculated by server code — never by the LLM.',
  },
  {
    id: 'amharic',
    label: 'Amharic Only',
    badge: 'READY',
    requestText: '50 ፍሬ ባለ 20 ብሎኬት እና 2 ሜትር ኩብ አሸዋ',
    status: 'READY',
    statusLabel: 'Quote Ready',
    extractedJson: `{
  "items": [
    { "productId": "prod-addis-hcb-20cm", "qty": 50, "unit": "piece" },
    { "productId": "prod-addis-sand-river", "qty": 2, "unit": "m³" }
  ],
  "discountRequested": false
}`,
    lines: [
      { name: 'Hollow Concrete Block 20cm', unit: 'piece', qty: 50, unitPrice: 48, lineTotal: 2400 },
      { name: 'River Sand', unit: 'm³', qty: 2, unitPrice: 2600, lineTotal: 5200 },
    ],
    subtotal: 7600,
    deliveryNote: 'Unknown (Owner confirms)',
    verdict: 'Aliases like “ባለ 20 ብሎኬት” and “አሸዋ” map directly to verified English & Amharic catalog rows.',
  },
  {
    id: 'unit_mismatch',
    label: 'Unit Mismatch',
    badge: 'LOCKED',
    requestText: '10 quintal Dangote cement',
    status: 'NEEDS_CLARIFICATION',
    statusLabel: 'Clarification Required',
    extractedJson: `{
  "items": [
    {
      "productId": "prod-addis-cement-dangote-50kg",
      "qty": 10,
      "unit": "quintal",
      "unitMismatch": true
    }
  ]
}`,
    lines: [],
    subtotal: null,
    deliveryNote: 'Held until unit confirmed',
    verdict: 'Strict unit lock blocked quoting a 50 kg bag as a 100 kg quintal. Buyer is asked to confirm the unit.',
  },
  {
    id: 'discount',
    label: 'Discount Ask',
    badge: 'ESCALATED',
    requestText: 'Give me a wholesale discount on 50 blocks 20cm',
    status: 'NEEDS_OWNER',
    statusLabel: 'Escalated to Owner',
    extractedJson: `{
  "items": [
    { "productId": "prod-addis-hcb-20cm", "qty": 50, "unit": "piece" }
  ],
  "discountRequested": true
}`,
    lines: [
      { name: 'Hollow Concrete Block 20cm', unit: 'piece', qty: 50, unitPrice: 48, lineTotal: 2400 },
    ],
    subtotal: 2400,
    deliveryNote: 'Unknown (Owner confirms)',
    verdict: 'AI never grants discounts automatically. Real list price is shown and the request escalates to the shop owner.',
  },
];

function formatEtb(value: number): string {
  return `${value.toLocaleString('en-US')} ETB`;
}

export function InteractiveDemoSection() {
  const [activeId, setActiveId] = useState<ScenarioId>('mixed');
  const scenario = SCENARIOS.find((s) => s.id === activeId) ?? SCENARIOS[0];

  return (
    <section id="try-demo" className="bg-stone-50 py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brand-amber-dark">
              Interactive Preview
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-carbon-900 sm:text-4xl">
              Test How WagaQuote Handles
              <br />
              Real Supplier Requests
            </h2>
          </div>

          <ButtonLink href="/chat" variant="primary" size="md">
            Try Live AI Chat
            <ArrowRightIcon className="h-4 w-4" />
          </ButtonLink>
        </div>

        {/* Scenario Switcher Tabs */}
        <div className="mt-8 flex flex-wrap gap-2">
          {SCENARIOS.map((item) => {
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all ${
                  active
                    ? 'border-carbon-900 bg-carbon-900 text-white shadow-sm'
                    : 'border-stone-200 bg-white text-ink-700 hover:border-carbon-900/30 hover:bg-stone-100'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider ${
                    active
                      ? 'bg-brand-amber text-carbon-950'
                      : 'bg-stone-100 text-ink-500'
                  }`}
                >
                  {item.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Side-by-side AI Extraction vs Code Receipt */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left: Carbon AI Inspector */}
          <div className="overflow-hidden rounded-3xl border border-carbon-800 bg-carbon-950 text-white shadow-[var(--shadow-card)] lg:col-span-6">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <span className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brand-amber">
                <SparklesIcon className="h-3.5 w-3.5" />
                Step 1 · AI Extraction (No Prices)
              </span>
              {scenario.isVoice && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-stone-200">
                  <MicIcon className="h-3 w-3 text-brand-amber" />
                  Voice
                </span>
              )}
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="rounded-2xl border border-white/10 bg-carbon-900 p-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400">
                  Buyer Message
                </p>
                <p className="mt-1.5 font-ethiopic text-base font-medium text-white">
                  “{scenario.requestText}”
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                  Structured JSON Output
                </p>
                <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-stone-200">
                  {scenario.extractedJson}
                </pre>
              </div>
            </div>
          </div>

          {/* Right: Crisp Deterministic Receipt */}
          <div className="flex flex-col justify-between overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-[var(--shadow-card)] lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50 px-6 py-4">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-carbon-800">
                  <ShieldCheckIcon className="h-4 w-4 text-emerald-600" />
                  Step 2 · Deterministic Code Quote
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                    scenario.status === 'READY'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : scenario.status === 'NEEDS_OWNER'
                        ? 'bg-brand-amber-soft text-brand-amber-dark ring-1 ring-amber-200'
                        : 'bg-stone-200 text-carbon-900'
                  }`}
                >
                  {scenario.statusLabel}
                </span>
              </div>

              <div className="p-6">
                {scenario.lines.length > 0 ? (
                  <div className="divide-y divide-stone-100">
                    {scenario.lines.map((line) => (
                      <div
                        key={`${line.name}-${line.unit}`}
                        className="flex items-start justify-between gap-4 py-3 first:pt-0"
                      >
                        <div>
                          <p className="font-semibold text-carbon-900">{line.name}</p>
                          <p className="font-mono text-xs text-ink-500">
                            {line.qty} × {formatEtb(line.unitPrice)} / {line.unit}
                          </p>
                        </div>
                        <p className="shrink-0 font-mono text-sm font-bold text-carbon-900">
                          {formatEtb(line.lineTotal)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                    <p className="font-semibold">Unit mismatch blocked</p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-900">
                      “Dangote OPC Cement” is sold in <strong>50 kg bag</strong>, not{' '}
                      <strong>quintal (100 kg)</strong>. Would you like to quote in 50 kg
                      bags instead?
                    </p>
                  </div>
                )}

                <div className="mt-4 space-y-2 rounded-2xl bg-stone-50 p-4 text-xs ring-1 ring-stone-200/80">
                  <div className="flex justify-between text-ink-600">
                    <span>Items subtotal</span>
                    <span className="font-mono font-bold text-carbon-900">
                      {scenario.subtotal === null ? '—' : formatEtb(scenario.subtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-ink-600">
                    <span>Delivery fee</span>
                    <span className="font-mono font-semibold text-brand-amber-dark">
                      {scenario.deliveryNote}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-stone-100 bg-stone-50/70 px-6 py-4">
              <div className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-700">
                <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{scenario.verdict}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
