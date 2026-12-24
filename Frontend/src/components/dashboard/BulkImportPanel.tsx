'use client';

import { useState, type ChangeEvent } from 'react';
import * as XLSX from 'xlsx';
import { api, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { CheckCircleIcon } from '@/components/ui/Icons';

interface ParsedRow {
  nameEn: string;
  nameAm: string;
  sku?: string | null;
  unit: string;
  unitAm?: string | null;
  price: number;
  stockQty?: number | null;
  inStock: boolean;
  aliases: string[];
  error?: string;
}

const SAMPLE_CSV = `nameEn,nameAm,sku,unit,unitAm,price,stockQty,inStock,aliases
Dangote OPC Cement,ዳንጎቴ ሲሚንቶ,CEM-001,50 kg bag,50 ኪ.ግ ከረጢት,1350,120,true,"dangote,siminto,ሲሚንቶ"
Deformed Rebar 12mm,ባለ 12 ሚሜ ብረት,REB-012,12 m bar,12 ሜትር ብረት,2050,80,true,"12mm,ferro 12,ብረት 12"
Hollow Block 20cm,ብሎኬት 20 ሴ.ሜ,HCB-020,piece,ፍሬ,48,500,true,"block 20,ብሎኬት 20"
`;

function pickField(
  row: Record<string, unknown>,
  candidates: string[],
): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find(
      (k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === cand.toLowerCase(),
    );
    if (found && row[found] !== undefined && row[found] !== null) {
      return String(row[found]).trim();
    }
  }
  return '';
}

function parseRows(rawRows: Array<Record<string, unknown>>): ParsedRow[] {
  return rawRows.map((row) => {
    const nameEn = pickField(row, ['nameen', 'name', 'productname', 'product', 'item']);
    const nameAm = pickField(row, ['nameam', 'amharicname', 'amharic']) || nameEn;
    const sku = pickField(row, ['sku', 'code', 'productcode']) || null;
    const unit = pickField(row, ['unit', 'uom', 'measure']) || 'piece';
    const unitAm = pickField(row, ['unitam', 'amharicunit']) || null;
    const priceRaw = pickField(row, ['price', 'unitprice', 'priceetb', 'etb']);
    const price = Number(priceRaw.replace(/,/g, ''));
    const stockRaw = pickField(row, ['stockqty', 'stock', 'qty', 'quantity']);
    const stockQty =
      stockRaw === '' ? null : Math.max(0, Math.floor(Number(stockRaw.replace(/,/g, ''))));
    const inStockRaw = pickField(row, ['instock', 'available']).toLowerCase();
    const inStock =
      inStockRaw === 'false' || inStockRaw === '0' || inStockRaw === 'no'
        ? false
        : stockQty === 0
          ? false
          : true;
    const aliasesRaw = pickField(row, ['aliases', 'alias', 'keywords', 'tags']);
    const aliases = aliasesRaw
      ? aliasesRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    let error: string | undefined;
    if (!nameEn) error = 'Missing product name';
    else if (!Number.isFinite(price) || price <= 0) error = 'Invalid price';

    return {
      nameEn,
      nameAm,
      sku,
      unit,
      unitAm,
      price: Number.isFinite(price) ? Math.round(price * 100) / 100 : 0,
      stockQty: stockQty !== null && Number.isFinite(stockQty) ? stockQty : null,
      inStock,
      aliases,
      error,
    };
  });
}

interface BulkImportPanelProps {
  onImported: (count: number) => Promise<void>;
}

export function BulkImportPanel({ onImported }: BulkImportPanelProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const validRows = rows.filter((r) => !r.error);
  const invalidCount = rows.length - validRows.length;

  function handleDownloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'waga-quote-products-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);
    setSuccess(null);
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setError('Spreadsheet has no sheets.');
        setRows([]);
        return;
      }
      const worksheet = workbook.Sheets[firstSheet];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: '',
      });
      if (json.length === 0) {
        setError('No product rows found in the uploaded file.');
        setRows([]);
        return;
      }
      setRows(parseRows(json));
    } catch {
      setError('Could not read file. Upload a valid .xlsx, .xls, or .csv file.');
      setRows([]);
    }
  }

  async function handleConfirmImport() {
    if (validRows.length === 0) return;
    setImporting(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = validRows.map(({ error: _err, ...rest }) => rest);
      const res = await api.bulkCreateProducts(payload);
      setSuccess(`Imported ${res.importedCount} product(s) into your price list.`);
      setRows([]);
      setFileName(null);
      await onImported(res.importedCount);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Bulk import failed. Please retry.',
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-carbon-900">
            Import Products from Excel (.xlsx / .xls) or CSV (.csv)
          </h3>
          <p className="mt-0.5 text-[11px] text-ink-500">
            Auto-maps columns: <code>nameEn</code>, <code>nameAm</code>, <code>sku</code>,{' '}
            <code>unit</code>, <code>unitAm</code>, <code>price</code>, <code>stockQty</code>,{' '}
            <code>inStock</code>, <code>aliases</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-[11px] font-semibold text-carbon-900 hover:bg-stone-100"
          >
            ↓ CSV Template
          </button>
          <label className="cursor-pointer rounded-xl bg-carbon-900 px-3.5 py-1.5 text-[11px] font-semibold text-brand-amber hover:bg-carbon-800">
            Upload Excel / CSV
            <input
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
          </label>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
      {success && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          <CheckCircleIcon className="h-4 w-4" />
          {success}
        </p>
      )}

      {rows.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-ink-600">
              {fileName}: <strong className="text-emerald-700">{validRows.length} valid</strong>
              {invalidCount > 0 && (
                <span className="text-red-600"> · {invalidCount} invalid (skipped)</span>
              )}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setRows([]);
                  setFileName(null);
                }}
                className="rounded-lg px-2.5 py-1 text-xs font-medium text-ink-600 hover:bg-stone-100"
              >
                Clear
              </button>
              <Button
                type="button"
                variant="amber"
                size="sm"
                disabled={importing || validRows.length === 0}
                onClick={() => void handleConfirmImport()}
              >
                {importing
                  ? 'Importing…'
                  : `Import ${validRows.length} Product(s)`}
              </Button>
            </div>
          </div>

          <div className="max-h-56 overflow-auto rounded-xl border border-stone-200">
            <table className="w-full text-left text-[11px]">
              <thead className="sticky top-0 bg-stone-50 font-mono uppercase text-ink-500">
                <tr>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">Unit</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Stock</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.slice(0, 50).map((r, idx) => (
                  <tr key={idx} className={r.error ? 'bg-red-50/50' : ''}>
                    <td className="px-3 py-2 font-medium text-carbon-900">
                      {r.nameEn || '—'}
                    </td>
                    <td className="px-3 py-2 text-ink-600">{r.unit}</td>
                    <td className="px-3 py-2 font-mono">{r.price} ETB</td>
                    <td className="px-3 py-2 font-mono">{r.stockQty ?? '—'}</td>
                    <td className="px-3 py-2">
                      {r.error ? (
                        <span className="font-semibold text-red-600">{r.error}</span>
                      ) : (
                        <span className="font-semibold text-emerald-700">Ready</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
