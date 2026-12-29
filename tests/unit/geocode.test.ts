import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { placeLabels } from '@/lib/geocoding';

const reply = [
  { place_id: 1, display_name: 'Rio de Janeiro, Brazil', lat: '-22.9', lon: '-43.1', extra: 'dropped' },
  { place_id: 2, display_name: 'Broken', lat: 'x', lon: '0' },
];
const upstream = vi.fn();
let GET: (request: NextRequest) => Promise<Response>;

const search = (query: string, headers: Record<string, string> = {}) =>
  GET(new NextRequest(`http://localhost/api/geocode?${new URLSearchParams({ q: query })}`, { headers }));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  upstream.mockReset().mockImplementation(async () => Response.json(reply));
  vi.stubGlobal('fetch', upstream);
  ({ GET } = await import('@/app/api/geocode/route'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('GET /api/geocode', () => {
  it('returns only valid places and the fields the app needs', async () => {
    const response = await search('Rio');
    expect(await response.json()).toEqual([{ id: 1, name: 'Rio de Janeiro, Brazil', lat: -22.9, lng: -43.1 }]);
    expect(upstream.mock.calls[0][0]).toMatch(/^https:\/\/nominatim\.openstreetmap\.org\/search\?q=Rio&/);
  });

  it('rejects bad lengths and other websites without calling Nominatim', async () => {
    expect((await search('a')).status).toBe(400);
    expect((await search('a'.repeat(201))).status).toBe(400);
    expect((await search('Rio', { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('caches repeat searches', async () => {
    await search('Rio');
    await search('  RIO ');
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it('sends at most one request per second and refuses a long queue', async () => {
    const responses = Array.from({ length: 8 }, (_, index) => search(`place ${index}`));
    await vi.advanceTimersByTimeAsync(0);
    expect(upstream).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(upstream).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(100);
    expect(upstream).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(10_000);
    const statuses = (await Promise.all(responses)).map((response) => response.status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 200, 429, 429]);
  });

  it('limits each client', async () => {
    const statuses = [];
    for (let i = 0; i < 21; i++) statuses.push((await search('Rio', { 'x-forwarded-for': '1.2.3.4' })).status);
    expect(statuses.filter((status) => status === 200)).toHaveLength(20);
    expect(statuses.at(-1)).toBe(429);
    expect((await search('Rio', { 'x-forwarded-for': '5.6.7.8' })).status).toBe(200);
  });

  it('hides upstream failures', async () => {
    upstream.mockImplementation(async () => new Response('secret detail', { status: 500 }));
    const response = await search('Rio');
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('secret');
  });
});

describe('placeLabels', () => {
  it('uses the first and last parts of a name', () => {
    expect(placeLabels('Lisbon, Lisboa, Portugal')).toEqual({ title: 'LISBON', subtitle: 'PORTUGAL' });
    expect(placeLabels('Monaco')).toEqual({ title: 'MONACO', subtitle: '' });
  });
});
