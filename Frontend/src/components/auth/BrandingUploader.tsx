'use client';

import { useState, type ChangeEvent } from 'react';
import { PlusIcon, TrashIcon } from '@/components/ui/Icons';

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB per image

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      reject(new Error('Use PNG, JPEG, or WEBP images only.'));
      return;
    }
    if (file.size > MAX_BYTES) {
      reject(new Error('Each image must be under 2 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read image file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

interface BrandingUploaderProps {
  description: string;
  logoUrl: string | null;
  photoUrls: string[];
  onChange: (next: {
    description: string;
    logoUrl: string | null;
    photoUrls: string[];
  }) => void;
}

export function BrandingUploader({
  description,
  logoUrl,
  photoUrls,
  onChange,
}: BrandingUploaderProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleLogoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      onChange({ description, logoUrl: dataUrl, photoUrls });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Logo upload failed.');
    }
  }

  async function handlePhotoFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    setUploadError(null);

    const remaining = 5 - photoUrls.length;
    if (remaining <= 0) {
      setUploadError('You can add up to 5 shop photos.');
      return;
    }

    try {
      const added: string[] = [];
      for (const file of files.slice(0, remaining)) {
        added.push(await readImageAsDataUrl(file));
      }
      onChange({
        description,
        logoUrl,
        photoUrls: [...photoUrls, ...added],
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Photo upload failed.');
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="shop-description"
          className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800"
        >
          Shop Description
        </label>
        <textarea
          id="shop-description"
          rows={3}
          maxLength={600}
          value={description}
          onChange={(e) =>
            onChange({ description: e.target.value, logoUrl, photoUrls })
          }
          placeholder="Tell buyers what construction materials you stock, brands you carry, and delivery coverage..."
          className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-carbon-900 placeholder:text-ink-500/70 focus:border-brand-amber-dark focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-amber/25"
        />
        <p className="mt-1 text-right font-mono text-[10px] text-ink-500">
          {description.length} / 600
        </p>
      </div>

      {/* Logo Upload */}
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800">
          Shop Logo (Branding)
        </p>
        <div className="mt-2 flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-stone-300 bg-stone-100">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt="Shop logo preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-mono text-[10px] text-ink-500">LOGO</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-carbon-900 hover:bg-stone-50">
              Upload Logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleLogoFile(e)}
              />
            </label>
            {logoUrl && (
              <button
                type="button"
                onClick={() => onChange({ description, logoUrl: null, photoUrls })}
                className="rounded-xl px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Shop Yard Photos */}
      <div>
        <div className="flex items-center justify-between">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800">
            Shop / Yard Photos ({photoUrls.length}/5)
          </p>
          {photoUrls.length < 5 && (
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-carbon-900 hover:bg-stone-200">
              <PlusIcon className="h-3 w-3" />
              Add Photos
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                className="hidden"
                onChange={(e) => void handlePhotoFiles(e)}
              />
            </label>
          )}
        </div>

        {photoUrls.length > 0 && (
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {photoUrls.map((url, idx) => (
              <div
                key={idx}
                className="group relative aspect-video overflow-hidden rounded-xl border border-stone-200 bg-stone-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Shop photo ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  aria-label={`Remove photo ${idx + 1}`}
                  onClick={() =>
                    onChange({
                      description,
                      logoUrl,
                      photoUrls: photoUrls.filter((_, i) => i !== idx),
                    })
                  }
                  className="absolute right-1.5 top-1.5 rounded-lg bg-carbon-950/80 p-1 text-white opacity-90 hover:bg-red-600"
                >
                  <TrashIcon className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {uploadError && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
          {uploadError}
        </p>
      )}
    </div>
  );
}
