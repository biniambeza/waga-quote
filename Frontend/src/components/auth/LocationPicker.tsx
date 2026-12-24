'use client';

import { useState } from 'react';
import { MapPinIcon, SearchIcon } from '@/components/ui/Icons';

interface PresetLandmark {
  name: string;
  area: string;
  lat: number;
  lng: number;
}

const ADDIS_PRESETS: PresetLandmark[] = [
  { name: 'Megenagna', area: 'Megenagna, Addis Ababa', lat: 9.0192, lng: 38.8015 },
  { name: 'Bole', area: 'Bole, Addis Ababa', lat: 8.995, lng: 38.7892 },
  { name: 'Merkato', area: 'Merkato, Addis Ababa', lat: 9.0321, lng: 38.7376 },
  { name: 'CMC / Ayat', area: 'CMC, Addis Ababa', lat: 9.0209, lng: 38.8473 },
  { name: 'Sarbet', area: 'Sarbet, Addis Ababa', lat: 9.0009, lng: 38.7372 },
  { name: 'Kality', area: 'Kality, Addis Ababa', lat: 8.9182, lng: 38.7615 },
];

export interface LocationValue {
  location: string;
  address: string;
  latitude: number;
  longitude: number;
}

interface LocationPickerProps {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  locationError?: string;
}

export function LocationPicker({
  value,
  onChange,
  locationError,
}: LocationPickerProps) {
  const [searching, setSearching] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const delta = 0.015;
  const bbox = `${(value.longitude - delta).toFixed(5)},${(value.latitude - delta).toFixed(5)},${(value.longitude + delta).toFixed(5)},${(value.latitude + delta).toFixed(5)}`;
  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${value.latitude.toFixed(5)},${value.longitude.toFixed(5)}`;

  async function handleLookupAddress() {
    const query = value.address.trim() || value.location.trim();
    if (!query) return;
    setSearching(true);
    setGeoMessage(null);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`,
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) throw new Error('Search failed');
      const results = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;
      if (results.length === 0) {
        setGeoMessage('No match found — pick an Addis area button or enter coordinates.');
        return;
      }
      const match = results[0];
      onChange({
        location: value.location || query,
        address: match.display_name,
        latitude: Number(match.lat),
        longitude: Number(match.lon),
      });
      setGeoMessage('Map pin updated from address.');
    } catch {
      setGeoMessage('Address lookup unavailable — pick a quick area or use GPS.');
    } finally {
      setSearching(false);
    }
  }

  function handleUseMyLocation() {
    setGeoMessage(null);
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          ...value,
          latitude: Number(pos.coords.latitude.toFixed(5)),
          longitude: Number(pos.coords.longitude.toFixed(5)),
        });
        setGeoMessage('Pinned your current GPS location.');
      },
      () => {
        setGeoMessage('Location permission denied — choose an area below instead.');
      },
      { timeout: 8000 },
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label
          htmlFor="shop-location"
          className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-carbon-800"
        >
          Area / City *
        </label>
        <div className="relative mt-1.5">
          <MapPinIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-amber-dark" />
          <input
            id="shop-location"
            type="text"
            value={value.location}
            onChange={(e) => onChange({ ...value, location: e.target.value })}
            placeholder="Megenagna, Addis Ababa"
            className={`w-full rounded-xl border bg-stone-50 py-2.5 pl-10 pr-4 text-sm text-carbon-900 placeholder:text-ink-500/70 focus:bg-white focus:outline-none focus:ring-2 ${
              locationError
                ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                : 'border-stone-300 focus:border-brand-amber-dark focus:ring-brand-amber/25'
            }`}
          />
        </div>
        {locationError && (
          <p className="mt-1 text-xs text-red-600">{locationError}</p>
        )}
      </div>

      {/* Quick Addis landmarks */}
      <div className="flex flex-wrap gap-1.5">
        {ADDIS_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() =>
              onChange({
                location: preset.area,
                address: value.address || `${preset.area}, Ethiopia`,
                latitude: preset.lat,
                longitude: preset.lng,
              })
            }
            className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-ink-700 transition-colors hover:border-brand-amber hover:bg-brand-amber-soft/60 hover:text-carbon-900"
          >
            {preset.name}
          </button>
        ))}
        <button
          type="button"
          onClick={handleUseMyLocation}
          className="rounded-full border border-carbon-900/20 bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-carbon-900 hover:bg-carbon-900 hover:text-white"
        >
          ◎ Use GPS
        </button>
      </div>

      {/* Street Address + Map Search */}
      <div className="flex gap-2">
        <input
          type="text"
          value={value.address}
          onChange={(e) => onChange({ ...value, address: e.target.value })}
          placeholder="Street address or landmark (e.g. Near Megenagna Square)"
          className="flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs text-carbon-900 focus:border-brand-amber-dark focus:bg-white focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void handleLookupAddress()}
          disabled={searching}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-carbon-900 px-3 py-2 text-xs font-semibold text-white hover:bg-carbon-800 disabled:opacity-60"
        >
          <SearchIcon className="h-3.5 w-3.5" />
          {searching ? '…' : 'Pin'}
        </button>
      </div>

      {/* Live OpenStreetMap Embed */}
      <div className="overflow-hidden rounded-2xl border border-stone-300 bg-stone-100 shadow-xs">
        <iframe
          title="Shop map pin preview"
          src={embedUrl}
          className="h-44 w-full border-0"
          loading="lazy"
        />
        <div className="grid grid-cols-2 gap-2 border-t border-stone-200 bg-white px-3 py-2 font-mono text-[10px]">
          <label className="flex items-center gap-1.5 text-ink-500">
            LAT
            <input
              type="number"
              step="0.0001"
              value={value.latitude}
              onChange={(e) =>
                onChange({ ...value, latitude: Number(e.target.value) || 0 })
              }
              className="w-full rounded bg-stone-50 px-1.5 py-0.5 text-carbon-900"
            />
          </label>
          <label className="flex items-center gap-1.5 text-ink-500">
            LNG
            <input
              type="number"
              step="0.0001"
              value={value.longitude}
              onChange={(e) =>
                onChange({ ...value, longitude: Number(e.target.value) || 0 })
              }
              className="w-full rounded bg-stone-50 px-1.5 py-0.5 text-carbon-900"
            />
          </label>
        </div>
      </div>

      {geoMessage && (
        <p className="text-[11px] font-medium text-ink-600">{geoMessage}</p>
      )}
    </div>
  );
}
