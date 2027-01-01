import type { Area } from './geocoding';

/*
 * Audience statistics. See /privacy for what visitors are told.
 *
 * Every event carries a random visit id that lives in memory until the page closes. A visitor id
 * is stored in the browser only after the visitor agrees. Search text, addresses, coordinates and
 * poster titles are never sent.
 */
export const EVENT_NAMES = [
  'visit', 'search', 'place', 'design', 'export_start', 'export', 'export_failed', 'engaged', 'ad_view', 'ad_click',
] as const;
export type EventName = (typeof EVENT_NAMES)[number];

export interface EventDetails {
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  area?: Area | null;
  theme?: string;
  layout?: string;
  size?: string;
  format?: string;
  pin?: string;
  placement?: string;
  sponsor?: string;
  found?: boolean;
  seconds?: number;
}

/** 'off' is set in browsers where an admin has signed in, so that they do not count themselves. */
export type Choice = 'yes' | 'no' | 'off' | null;

const CHOICE_KEY = 'mapposter.statistics';
const VISITOR_KEY = 'mapposter.visitor';
export const MAX_SECONDS = 1800;

let visitId = '';
let designed = false;
let visibleSince: number | null = null;
const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Storage is blocked.
  }
}

function asksNotToBeTracked(): boolean {
  return navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function getChoice(): Choice {
  const stored = read(CHOICE_KEY);
  if (stored === 'off') return 'off';
  if (asksNotToBeTracked()) return 'no';
  return stored === 'yes' || stored === 'no' ? stored : null;
}

export function setChoice(choice: Exclude<Choice, null>) {
  try {
    localStorage.setItem(CHOICE_KEY, choice);
    if (choice === 'yes') localStorage.setItem(VISITOR_KEY, read(VISITOR_KEY) ?? crypto.randomUUID());
    else localStorage.removeItem(VISITOR_KEY);
  } catch {
    // Storage is blocked, so there is nothing to remember.
  }
  listeners.forEach((listener) => listener());
}

export function onChoiceChange(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function track(name: EventName, details: EventDetails = {}) {
  const choice = getChoice();
  if (!visitId || choice === 'off') return;
  const visitorId = choice === 'yes' ? read(VISITOR_KEY) : null;
  const body = new Blob([JSON.stringify({ name, visitId, visitorId, ...details })], { type: 'application/json' });
  // A beacon still arrives when the page is closing, and never holds up the app.
  navigator.sendBeacon?.('/api/events', body);
}

/** Reports the first design change of a visit. */
export function trackDesign() {
  if (designed) return;
  designed = true;
  track('design');
}

function reportTime() {
  if (visibleSince === null) return;
  const seconds = Math.min(MAX_SECONDS, Math.round((performance.now() - visibleSince) / 1000));
  visibleSince = null;
  if (seconds >= 1) track('engaged', { seconds });
}

/** Counts one visit per page load. Calling it again does nothing. */
export function startVisit() {
  if (visitId) return;
  visitId = crypto.randomUUID();

  const params = new URLSearchParams(location.search);
  const param = (key: string) => params.get(key) || undefined;
  track('visit', {
    referrer: document.referrer || undefined,
    utmSource: param('utm_source'),
    utmMedium: param('utm_medium'),
    utmCampaign: param('utm_campaign'),
  });

  if (document.visibilityState === 'visible') visibleSince = performance.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') reportTime();
    else visibleSince = performance.now();
  });
}
