import type { PlaceSearchResult } from '../../shared/types.js';

interface NominatimItem {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  type?: string;
  class?: string;
}

/**
 * Queries OpenStreetMap Nominatim across all of India (countrycodes=in).
 * Optionally biases results near the user's live GPS coordinates.
 */
export async function searchIndiaPlaces(
  query: string,
  nearLat?: number | null,
  nearLng?: number | null
): Promise<PlaceSearchResult[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  const params = new URLSearchParams({
    q: clean,
    format: 'jsonv2',
    countrycodes: 'in',
    limit: '5',
    addressdetails: '1'
  });

  if (
    typeof nearLat === 'number' &&
    typeof nearLng === 'number' &&
    Number.isFinite(nearLat) &&
    Number.isFinite(nearLng)
  ) {
    // ~55km viewbox around current commuter location (biases local bus stops/stations first)
    const dLat = 0.5;
    const dLng = 0.5;
    params.set(
      'viewbox',
      `${(nearLng - dLng).toFixed(4)},${(nearLat + dLat).toFixed(4)},${(nearLng + dLng).toFixed(4)},${(nearLat - dLat).toFixed(4)}`
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BoliSetu-India-Transit-App/1.0 (https://bolisetu.vercel.app)'
      },
      signal: controller.signal
    });

    if (!res.ok) return [];
    const items = (await res.json()) as NominatimItem[];
    return items.map((item) => {
      const shortName = item.name?.trim() || item.display_name.split(',')[0].trim();
      return {
        id: `osm-${item.place_id}`,
        name: shortName,
        displayName: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        category: item.type || item.class || 'place'
      };
    });
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
