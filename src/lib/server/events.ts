import { SPONSORS } from '@/data/sponsors';
import { EVENT_NAMES, MAX_SECONDS } from '@/lib/analytics';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|axios|facebookexternalhit/i;

/** Removes control characters and cuts to the length that the database accepts. */
function text(value: unknown, length: number): string | null {
  if (typeof value !== 'string') return null;
  return value.replace(/\p{Cc}/gu, '').trim().slice(0, length).trim() || null;
}

function countryCode(value: unknown): string | null {
  const code = typeof value === 'string' ? value.toUpperCase() : '';
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

/** A campaign tag. One with an @ may be an email address, so it is dropped. */
function tag(value: unknown): string | null {
  return typeof value === 'string' && value.includes('@') ? null : text(value, 60);
}

/** Keeps the site a visitor came from, not the page. */
export function referrerSite(value: unknown, ownHost: string | null): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol) || url.host === ownHost) return null;
    return url.hostname.replace(/^www\./, '').slice(0, 100);
  } catch {
    return null;
  }
}

/** Broad families only. A full user agent string could single out a visitor. */
export function parseUserAgent(ua: string) {
  const first = (rules: [RegExp, string][]) => rules.find(([rule]) => rule.test(ua))?.[1] ?? 'Other';
  const android = /Android/i.test(ua);
  const tablet = /iPad|Tablet/i.test(ua) || (android && !/Mobile/i.test(ua));
  return {
    device: tablet ? 'tablet' : android || /iPhone|iPod|Mobile/i.test(ua) ? 'mobile' : 'desktop',
    os: first([[/iPhone|iPad|iPod/, 'iOS'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/CrOS/, 'ChromeOS'], [/Mac OS X/, 'macOS'], [/Linux/, 'Linux']]),
    browser: first([[/SamsungBrowser/, 'Samsung Internet'], [/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']]),
  };
}

/** Turns a request into a database row, or null if it should not be counted. */
export function eventRow(body: unknown, headers: Headers) {
  if (typeof body !== 'object' || body === null) return null;
  const event = body as Record<string, unknown>;
  const ua = headers.get('user-agent') ?? '';
  if (!ua || BOTS.test(ua)) return null;
  if (!EVENT_NAMES.includes(event.name as never)) return null;
  if (typeof event.visitId !== 'string' || !UUID.test(event.visitId)) return null;

  const area = (typeof event.area === 'object' && event.area !== null ? event.area : {}) as Record<string, unknown>;
  const seconds = Math.round(Number(event.seconds));
  // Vercel works the country and region out from the IP address. The address itself is not kept.
  const country = countryCode(headers.get('x-vercel-ip-country'));
  const region = headers.get('x-vercel-ip-country-region')?.toUpperCase() ?? '';
  const placement = Object.keys(SPONSORS).find((key) => key === event.placement) ?? null;
  return {
    name: event.name as string,
    visit_id: event.visitId,
    visitor_id: typeof event.visitorId === 'string' && UUID.test(event.visitorId) ? event.visitorId : null,
    country,
    region: country && /^[A-Z0-9]{1,3}$/.test(region) ? region : null,
    ...parseUserAgent(ua),
    language: headers.get('accept-language')?.match(/^[a-z]{2,3}(?=[-,;]|$)/i)?.[0].toLowerCase() ?? null,
    referrer: referrerSite(event.referrer, headers.get('host')),
    utm_source: tag(event.utmSource),
    utm_medium: tag(event.utmMedium),
    utm_campaign: tag(event.utmCampaign),
    place: text(area.name, 80),
    place_country: countryCode(area.country),
    theme: text(event.theme, 40),
    layout: text(event.layout, 40),
    size: text(event.size, 40),
    format: text(event.format, 10),
    pin: text(event.pin, 10),
    placement,
    sponsor: text(event.sponsor, 60),
    found: typeof event.found === 'boolean' ? event.found : null,
    seconds: seconds >= 1 ? Math.min(seconds, MAX_SECONDS) : null,
  };
}
