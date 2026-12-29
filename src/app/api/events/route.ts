import type { NextRequest } from 'next/server';
import { eventRow } from '@/lib/server/events';
import { clientAddress, createLimiter } from '@/lib/server/rateLimit';

const MAX_BODY = 4000;
const allowClient = createLimiter({ limit: 120, windowMs: 60_000 });

/** Always gives the same reply, because the page does not read it. */
const done = () => new Response(null, { status: 204 });

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // Local and preview copies must not add to the real figures.
  if (process.env.VERCEL_ENV !== 'production' || !url || !key) return done();
  if (request.headers.get('sec-fetch-site') === 'cross-site') return done();
  if (!allowClient(clientAddress(request.headers))) return done();

  try {
    const body = await request.text();
    if (body.length > MAX_BODY) return done();
    const row = eventRow(JSON.parse(body), request.headers);
    if (!row) return done();
    const response = await fetch(`${url}/rest/v1/rpc/mapposter_track`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_event: row }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.error('Saving an event failed:', response.status, await response.text());
  } catch (error) {
    if (!(error instanceof SyntaxError)) console.error('Saving an event failed:', error);
  }
  return done();
}
