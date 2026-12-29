import type { Place } from '@/lib/geocoding';

/*
 * Nominatim usage policy: at most one request per second for the whole app, no search as
 * you type, cached results and an identifying User-Agent.
 * https://operations.osmfoundation.org/policies/nominatim/
 *
 * These limits live in memory, so each server instance has its own. The CDN cache on the
 * route covers repeat searches. An app with heavy traffic needs a shared limiter or its
 * own geocoder.
 */
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const REQUEST_GAP_MS = 1100;
const MAX_WAIT_MS = 5 * REQUEST_GAP_MS;
const TIMEOUT_MS = 8000;
const CACHE_MS = 24 * 60 * 60 * 1000;
const CACHE_ENTRIES = 500;

const CLIENT_WINDOW_MS = 60_000;
const CLIENT_LIMIT = 20;
const CLIENT_ENTRIES = 5000;

export class BusyError extends Error {}

const cache = new Map<string, { places: Place[]; expires: number }>();
const clients = new Map<string, { count: number; resets: number }>();
let nextSlot = 0;

function dropOldest<T>(map: Map<string, T>, limit: number) {
  while (map.size > limit) map.delete(map.keys().next().value!);
}

/** Returns false once a client has searched too often in the last minute. */
export function allowClient(client: string, now = Date.now()): boolean {
  const entry = clients.get(client);
  if (!entry || entry.resets <= now) {
    clients.delete(client);
    clients.set(client, { count: 1, resets: now + CLIENT_WINDOW_MS });
    dropOldest(clients, CLIENT_ENTRIES);
    return true;
  }
  entry.count += 1;
  return entry.count <= CLIENT_LIMIT;
}

async function waitForSlot() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  if (slot - now > MAX_WAIT_MS) throw new BusyError('Too many searches are waiting.');
  nextSlot = slot + REQUEST_GAP_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
}

/** Keeps only the fields the app uses, and drops anything malformed. */
export function parsePlaces(data: unknown): Place[] {
  if (!Array.isArray(data)) throw new Error('Unexpected reply from Nominatim.');
  return data.flatMap((item): Place[] => {
    if (typeof item !== 'object' || item === null) return [];
    const { place_id: id, display_name: name, lat: rawLat, lon: rawLng } = item as Record<string, unknown>;
    const lat = parseFloat(String(rawLat));
    const lng = parseFloat(String(rawLng));
    const valid = typeof id === 'number' && typeof name === 'string' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    return valid ? [{ id, name, lat, lng }] : [];
  });
}

export async function findPlaces(query: string): Promise<Place[]> {
  const key = query.toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.places;

  await waitForSlot();
  const params = new URLSearchParams({ q: query, format: 'jsonv2', limit: '5' });
  const response = await fetch(`${NOMINATIM_URL}?${params}`, {
    headers: {
      'Accept-Language': 'en',
      'User-Agent': process.env.NOMINATIM_USER_AGENT || 'MapPoster/1.0',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 429) throw new BusyError('Nominatim is limiting requests.');
  if (!response.ok) throw new Error(`Nominatim replied with ${response.status}.`);

  const places = parsePlaces(await response.json());
  cache.delete(key);
  cache.set(key, { places, expires: Date.now() + CACHE_MS });
  dropOldest(cache, CACHE_ENTRIES);
  return places;
}
