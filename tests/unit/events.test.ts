import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseUserAgent, referrerSite } from '@/lib/server/events';

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1';
const visitId = '11111111-1111-4111-8111-111111111111';
const database = vi.fn();
let POST: (request: NextRequest) => Promise<Response>;

const send = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new NextRequest('http://localhost/api/events', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'user-agent': PHONE, 'x-vercel-ip-country': 'DE', 'x-forwarded-for': '203.0.113.7', 'accept-language': 'de-DE,de;q=0.9', ...headers },
  }));
const saved = () => JSON.parse(database.mock.calls[0][1].body).p_event;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VERCEL_ENV', 'production');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://supabase.test');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'public-key');
  database.mockReset().mockImplementation(async () => Response.json(true));
  vi.stubGlobal('fetch', database);
  ({ POST } = await import('@/app/api/events/route'));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/events', () => {
  it('saves broad facts about the visitor and nothing that identifies them', async () => {
    const response = await send({
      name: 'place', visitId, area: { name: 'Rome', country: 'it' }, query: 'my home', referrer: 'https://www.example.com/page?user=1',
    });
    expect(response.status).toBe(204);
    expect(database.mock.calls[0][0]).toBe('https://supabase.test/rest/v1/rpc/mapposter_track');
    expect(saved()).toMatchObject({
      name: 'place', visit_id: visitId, visitor_id: null, country: 'DE', device: 'mobile', os: 'iOS', browser: 'Safari',
      language: 'de', referrer: 'example.com', place: 'Rome', place_country: 'IT',
    });
    expect(database.mock.calls[0][1].body).not.toMatch(/203\.0\.113|my home|user=1|iPhone/);
  });

  it('cuts values to what the database accepts', async () => {
    await send({ name: 'engaged', visitId, seconds: 99999, theme: 'x'.repeat(500), utmSource: ' a\u0000b ' });
    expect(saved()).toMatchObject({ seconds: 1800, theme: 'x'.repeat(40), utm_source: 'ab' });
  });

  it('ignores bots, other websites, bad input and copies that are not live', async () => {
    const visit = { name: 'visit', visitId };
    await send(visit, { 'user-agent': 'Googlebot/2.1' });
    await send(visit, { 'sec-fetch-site': 'cross-site' });
    await send({ name: 'other', visitId });
    await send({ name: 'visit', visitId: 'x' });
    await send('not json');
    await send({ ...visit, theme: 'x'.repeat(5000) });
    vi.stubEnv('VERCEL_ENV', 'preview');
    await send(visit);
    expect(database).not.toHaveBeenCalled();
  });

  it('limits one client and hides database problems from the page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    database.mockRejectedValue(new Error('offline'));
    for (let i = 0; i < 130; i++) expect((await send({ name: 'visit', visitId })).status).toBe(204);
    expect(database).toHaveBeenCalledTimes(120);
  });

  it('saves the region, pin and sponsor, and drops tags that may be an email address', async () => {
    await send(
      { name: 'ad_view', visitId, placement: 'editor', sponsor: 's'.repeat(100), pin: 'heart', utmSource: 'jo@example.com' },
      { 'x-vercel-ip-country-region': 'by' },
    );
    expect(saved()).toMatchObject({
      name: 'ad_view', region: 'BY', placement: 'editor', sponsor: 's'.repeat(60), pin: 'heart', utm_source: null,
    });
  });

  it('drops unknown spaces and a region without a country', async () => {
    await send({ name: 'ad_click', visitId, placement: 'popup' }, { 'x-vercel-ip-country': '', 'x-vercel-ip-country-region': 'BY' });
    expect(saved()).toMatchObject({ country: null, region: null, placement: null });
  });
});

it('recognises devices and referring sites', () => {
  expect(parseUserAgent('Mozilla/5.0 (Linux; Android 16; SM-X910) Chrome/140.0 Safari/537.36')).toEqual({ device: 'tablet', os: 'Android', browser: 'Chrome' });
  expect(parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36 Edg/140.0')).toEqual({ device: 'desktop', os: 'Windows', browser: 'Edge' });
  expect(referrerSite('https://maps.example/x', 'maps.example')).toBeNull();
  expect(referrerSite('javascript:alert(1)', null)).toBeNull();
});
