'use client';

import { useMemo, useState } from 'react';
import type { ShopComparisonRow } from '@/lib/types';

interface SuppliersMapProps {
  rows: ShopComparisonRow[];
  userCoords?: { lat: number; lng: number } | null;
  focusedKey?: string | null;
  onSelectShop?: (row: ShopComparisonRow) => void;
  onQuoteShop?: (row: ShopComparisonRow) => void;
}

const TILE_SIZE = 256;

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clamped = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const scale = TILE_SIZE * 2 ** zoom;
  const x = ((lng + 180) / 360) * scale;
  const y =
    (0.5 - Math.log((1 + clamped) / (1 - clamped)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function formatEtb(amount: number) {
  return `${Math.round(amount).toLocaleString('en-US')} ETB`;
}

export function SuppliersMap({
  rows,
  userCoords,
  focusedKey,
  onSelectShop,
  onQuoteShop,
}: SuppliersMapProps) {
  // Deduplicate by shop so each company gets a clean single pin showing its best/first rank
  const pinnedShops = useMemo(() => {
    const seen = new Map<
      string,
      { key: string; rank: number; row: ShopComparisonRow }
    >();
    rows.forEach((row, idx) => {
      if (
        typeof row.latitude !== 'number' ||
        !Number.isFinite(row.latitude) ||
        typeof row.longitude !== 'number' ||
        !Number.isFinite(row.longitude)
      ) {
        return;
      }
      const key = row.shopSlug || row.shopName;
      if (!seen.has(key)) {
        seen.set(key, { key, rank: idx + 1, row });
      }
    });
    return Array.from(seen.values());
  }, [rows]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const activeKey = focusedKey ?? selectedKey ?? pinnedShops[0]?.key ?? null;
  const activeItem = pinnedShops.find((p) => p.key === activeKey) ?? pinnedShops[0] ?? null;

  const mapWidth = 680;
  const mapHeight = 280;

  const mapCalc = useMemo(() => {
    if (pinnedShops.length === 0) return null;

    const allPoints = pinnedShops.map((p) => ({
      lat: p.row.latitude!,
      lng: p.row.longitude!,
    }));
    if (userCoords) {
      allPoints.push({ lat: userCoords.lat, lng: userCoords.lng });
    }

    const lats = allPoints.map((p) => p.lat);
    const lngs = allPoints.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);

    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;

    // Choose highest zoom that comfortably fits all pins with padding
    let zoom = 14;
    for (let z = 15; z >= 10; z--) {
      const nw = latLngToWorld(maxLat, minLng, z);
      const se = latLngToWorld(minLat, maxLng, z);
      const spanX = Math.abs(se.x - nw.x);
      const spanY = Math.abs(se.y - nw.y);
      if (spanX < mapWidth - 96 && spanY < mapHeight - 96) {
        zoom = z;
        break;
      }
    }
    if (allPoints.length === 1) zoom = 14;

    const centerWorld = latLngToWorld(centerLat, centerLng, zoom);
    const topLeftX = centerWorld.x - mapWidth / 2;
    const topLeftY = centerWorld.y - mapHeight / 2;

    const maxTile = 2 ** zoom - 1;
    const startTileX = Math.floor(topLeftX / TILE_SIZE);
    const endTileX = Math.floor((topLeftX + mapWidth) / TILE_SIZE);
    const startTileY = Math.floor(topLeftY / TILE_SIZE);
    const endTileY = Math.floor((topLeftY + mapHeight) / TILE_SIZE);

    const tiles: Array<{ key: string; url: string; left: number; top: number }> = [];
    for (let tx = startTileX; tx <= endTileX; tx++) {
      for (let ty = startTileY; ty <= endTileY; ty++) {
        if (ty < 0 || ty > maxTile) continue;
        const wrappedX = ((tx % (maxTile + 1)) + (maxTile + 1)) % (maxTile + 1);
        tiles.push({
          key: `${zoom}-${tx}-${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
          left: tx * TILE_SIZE - topLeftX,
          top: ty * TILE_SIZE - topLeftY,
        });
      }
    }

    const pins = pinnedShops.map((item) => {
      const pt = latLngToWorld(item.row.latitude!, item.row.longitude!, zoom);
      return {
        ...item,
        leftPct: ((pt.x - topLeftX) / mapWidth) * 100,
        topPct: ((pt.y - topLeftY) / mapHeight) * 100,
      };
    });

    const buyerPin = userCoords
      ? (() => {
          const pt = latLngToWorld(userCoords.lat, userCoords.lng, zoom);
          return {
            leftPct: ((pt.x - topLeftX) / mapWidth) * 100,
            topPct: ((pt.y - topLeftY) / mapHeight) * 100,
          };
        })()
      : null;

    return { tiles, pins, buyerPin, zoom };
  }, [pinnedShops, userCoords]);

  if (!mapCalc || pinnedShops.length === 0) return null;

  const activeMapsUrl = activeItem
    ? `https://www.openstreetmap.org/?mlat=${activeItem.row.latitude}&mlon=${activeItem.row.longitude}#map=15/${activeItem.row.latitude}/${activeItem.row.longitude}`
    : null;

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-stone-50 px-3.5 py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-carbon-900 text-[10px] font-bold text-brand-amber">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="h-3 w-3"
              aria-hidden="true"
            >
              <path d="M12 21s-7-5.6-7-11a7 7 0 1 1 14 0c0 5.4-7 11-7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          </span>
          <p className="font-display text-xs font-bold text-carbon-900">
            All Supplier Pins ({pinnedShops.length}{' '}
            {pinnedShops.length === 1 ? 'company' : 'companies'})
          </p>
        </div>
        <div className="flex items-center gap-3 text-[10px] font-medium text-ink-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-carbon-900 ring-2 ring-brand-amber/60" />
            Shop pin
          </span>
          {userCoords && (
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-600 ring-2 ring-emerald-200" />
              You
            </span>
          )}
        </div>
      </div>

      {/* Interactive tile map canvas */}
      <div className="relative h-[210px] w-full overflow-hidden bg-stone-100 sm:h-[280px]">
        <div className="absolute inset-0">
          {mapCalc.tiles.map((tile) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              draggable={false}
              className="pointer-events-none absolute select-none"
              style={{
                left: `${(tile.left / mapWidth) * 100}%`,
                top: `${(tile.top / mapHeight) * 100}%`,
                width: `${(TILE_SIZE / mapWidth) * 100}%`,
                height: `${(TILE_SIZE / mapHeight) * 100}%`,
              }}
            />
          ))}
        </div>

        {/* Buyer GPS pin */}
        {mapCalc.buyerPin && (
          <div
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${mapCalc.buyerPin.leftPct}%`,
              top: `${mapCalc.buyerPin.topPct}%`,
            }}
            title="Your detected location"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-emerald-600 shadow-md ring-4 ring-emerald-500/30" />
          </div>
        )}

        {/* Company pins */}
        {mapCalc.pins.map((pin) => {
          const isSelected = pin.key === activeItem?.key;
          return (
            <button
              key={pin.key}
              type="button"
              onClick={() => {
                setSelectedKey(pin.key);
                onSelectShop?.(pin.row);
              }}
              title={`${pin.row.shopName} — ${formatEtb(pin.row.priceEtb)}`}
              className={`group absolute -translate-x-1/2 -translate-y-full transition-transform ${
                isSelected ? 'z-30 scale-110' : 'z-20 hover:z-30 hover:scale-105'
              }`}
              style={{
                left: `${Math.max(4, Math.min(96, pin.leftPct))}%`,
                top: `${Math.max(12, Math.min(94, pin.topPct))}%`,
              }}
            >
              <span
                className={`flex items-center gap-1 rounded-full border-2 px-2 py-0.5 font-mono text-[10px] font-bold shadow-md ${
                  isSelected
                    ? 'border-brand-amber bg-carbon-900 text-brand-amber'
                    : 'border-white bg-carbon-900/90 text-white group-hover:bg-carbon-900 group-hover:text-brand-amber'
                }`}
              >
                <span>#{pin.rank}</span>
              </span>
              <span
                className={`mx-auto block h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent ${
                  isSelected ? 'border-t-carbon-900' : 'border-t-carbon-900/90'
                }`}
              />
            </button>
          );
        })}

        {/* Selected pin info card */}
        {activeItem && (
          <div className="absolute right-2 bottom-2 left-2 z-40 flex flex-col gap-2 rounded-xl border border-stone-200 bg-white/95 p-2.5 shadow-lg backdrop-blur-sm sm:right-auto sm:bottom-2.5 sm:left-2.5 sm:max-w-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2.5">
              {activeItem.row.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeItem.row.logoUrl}
                  alt={activeItem.row.shopName}
                  className="h-8 w-8 shrink-0 rounded-lg border border-stone-200 object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-carbon-900">
                  #{activeItem.rank} {activeItem.row.shopName}
                </p>
                <p className="truncate text-[10px] text-ink-500">
                  {formatEtb(activeItem.row.priceEtb)}
                  {typeof activeItem.row.distanceKm === 'number'
                    ? ` · ${activeItem.row.distanceKm} km away`
                    : ''}
                  {activeItem.row.location ? ` · ${activeItem.row.location}` : ''}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {activeMapsUrl && (
                <a
                  href={activeMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-[10px] font-semibold text-carbon-900 hover:bg-stone-100"
                >
                  Open Map
                </a>
              )}
              {activeItem.row.shopSlug && onQuoteShop && (
                <button
                  type="button"
                  onClick={() => onQuoteShop(activeItem.row)}
                  className="rounded-lg bg-carbon-900 px-2.5 py-1 text-[10px] font-semibold text-brand-amber hover:bg-carbon-800"
                >
                  Quote
                </button>
              )}
            </div>
          </div>
        )}

        {/* OSM Attribution */}
        <span className="pointer-events-none absolute right-2 top-2 z-10 rounded bg-white/80 px-1.5 py-0.5 text-[9px] text-ink-500">
          © OpenStreetMap
        </span>
      </div>
    </div>
  );
}
