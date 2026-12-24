'use client';

import { useState, type ChangeEvent } from 'react';
import { PlusIcon, TrashIcon } from '@/components/ui/Icons';

const MAX_IMAGES = 5;
const MAX_BYTES = 2 * 1024 * 1024;

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      reject(new Error('Use PNG, JPEG, or WEBP images only.'));
      return;
    }
    if (file.size > MAX_BYTES) {
      reject(new Error(`"${file.name}" exceeds 2 MB limit.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file.'));
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

interface ProductImageUploaderProps {
  images: string[];
  onChange: (next: string[]) => void;
}

export function ProductImageUploader({
  images,
  onChange,
}: ProductImageUploaderProps) {
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!files.length) return;
    setError(null);

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setError(`Maximum ${MAX_IMAGES} images per product.`);
      return;
    }

    try {
      const added: string[] = [];
      for (const file of files.slice(0, remaining)) {
        added.push(await readImage(file));
      }
      onChange([...images, ...added]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-600">
          Product Images ({images.length}/{MAX_IMAGES})
        </span>
        {images.length < MAX_IMAGES && (
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2 py-1 text-[10px] font-semibold text-carbon-900 hover:bg-stone-100">
            <PlusIcon className="h-3 w-3" />
            Add Photos
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={(e) => void handleFiles(e)}
            />
          </label>
        )}
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-5 gap-1.5">
          {images.map((src, idx) => (
            <div
              key={idx}
              className="group relative aspect-square overflow-hidden rounded-lg border border-stone-200 bg-stone-100"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`Product photo ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              {idx === 0 && (
                <span className="absolute bottom-0.5 left-0.5 rounded bg-carbon-950/85 px-1 py-0.5 font-mono text-[8px] font-bold text-brand-amber">
                  COVER
                </span>
              )}
              <button
                type="button"
                aria-label={`Remove image ${idx + 1}`}
                onClick={() => onChange(images.filter((_, i) => i !== idx))}
                className="absolute right-0.5 top-0.5 rounded bg-carbon-950/80 p-0.5 text-white hover:bg-red-600"
              >
                <TrashIcon className="h-2.5 w-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-[10px] text-red-600">{error}</p>}
    </div>
  );
}
