/** City or region, and ISO country code. */
export interface Area {
  name: string | null;
  country: string | null;
}

export interface Place {
  id: number;
  name: string;
  lat: number;
  lng: number;
  area?: Area;
}

export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 200;

/** Searches through this app's own API route, which follows the Nominatim usage policy. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const response = await fetch(`/api/geocode?${new URLSearchParams({ q: query })}`, { signal });
  if (response.status === 429) throw new Error('Search is busy. Please try again in a few seconds.');
  if (!response.ok) throw new Error('Search is not available right now. Please try again.');
  return (await response.json()) as Place[];
}

/** Splits "Berlin, Germany" style names into a poster title and subtitle. */
export function placeLabels(name: string): { title: string; subtitle: string } {
  const parts = name.split(',').map((part) => part.trim()).filter(Boolean);
  return {
    title: (parts[0] ?? '').toUpperCase(),
    subtitle: parts.length > 1 ? parts[parts.length - 1].toUpperCase() : '',
  };
}
