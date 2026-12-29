import type { NextRequest } from 'next/server';
import { MAX_QUERY_LENGTH, MIN_QUERY_LENGTH } from '@/lib/geocoding';
import { allowClient, BusyError, findPlaces } from '@/lib/server/nominatim';

function failure(status: number, error: string) {
  return Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request: NextRequest) {
  // Other websites should not use this route as their own geocoder.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return failure(403, 'Not allowed.');

  const query = (request.nextUrl.searchParams.get('q') ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  if (query.length < MIN_QUERY_LENGTH || query.length > MAX_QUERY_LENGTH) {
    return failure(400, `Search for ${MIN_QUERY_LENGTH} to ${MAX_QUERY_LENGTH} characters.`);
  }

  const client = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (!allowClient(client)) return failure(429, 'Too many searches.');

  try {
    const places = await findPlaces(query);
    return Response.json(places, {
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' },
    });
  } catch (error) {
    if (error instanceof BusyError) return failure(429, error.message);
    console.error('Geocoding failed:', error);
    return failure(502, 'Search is not available.');
  }
}
