import layouts from '@/data/layouts.json';
import themes from '@/data/themes.json';
import { RESOLUTIONS } from '@/lib/poster/options';

/** Counts for one period, as returned by the mapposter_stats database function. */
export interface Overview {
  visits: number;
  consented_visits: number;
  visitors: number;
  returning: number;
  searches: number;
  searches_found: number;
  places: number;
  export_starts: number;
  exports: number;
  export_failures: number;
  seconds: number;
  visits_searched: number;
  visits_designed: number;
  visits_exported: number;
}

export interface DailyRow {
  day: string;
  visits: number;
  visitors: number;
  searches: number;
  exports: number;
}

/** How one sponsor did in one advertising space. */
export interface AdResult {
  placement: string;
  sponsor: string;
  views: number;
  clicks: number;
  /** Visits in which the message was seen. */
  visits: number;
}

export interface Stats {
  current: Overview;
  previous: Overview;
  first_day: string | null;
  daily: DailyRow[];
  hours: { weekday: number; hour: number; visits: number }[];
  breakdowns: Partial<Record<Section, { label: string; n: number }[]>>;
  all_countries: string[];
  ads: AdResult[];
  usage: { today: number; per_day: number; stored: number; total: number };
}

export interface Filters {
  from: string;
  to: string;
  country: string;
  device: string;
}

export type Section =
  | 'countries' | 'devices' | 'systems' | 'browsers' | 'languages' | 'referrers' | 'campaigns'
  | 'places' | 'destinations' | 'poster_places' | 'themes' | 'layouts' | 'sizes' | 'formats' | 'regions' | 'pins';

export const BREAKDOWNS: { group: string; sections: { id: Section; title: string; unit: string }[] }[] = [
  {
    group: 'Who visits',
    sections: [
      { id: 'countries', title: 'Countries', unit: 'visits' },
      { id: 'regions', title: 'Regions', unit: 'visits' },
      { id: 'languages', title: 'Languages', unit: 'visits' },
      { id: 'devices', title: 'Devices', unit: 'visits' },
      { id: 'systems', title: 'Operating systems', unit: 'visits' },
      { id: 'browsers', title: 'Browsers', unit: 'visits' },
    ],
  },
  {
    group: 'Where they come from',
    sections: [
      { id: 'referrers', title: 'Websites', unit: 'visits' },
      { id: 'campaigns', title: 'Campaign links', unit: 'visits' },
    ],
  },
  {
    group: 'What interests them',
    sections: [
      { id: 'places', title: 'Places picked', unit: 'picks' },
      { id: 'destinations', title: 'Countries of those places', unit: 'picks' },
      { id: 'poster_places', title: 'Places on posters', unit: 'posters' },
      { id: 'themes', title: 'Themes', unit: 'posters' },
      { id: 'pins', title: 'Pins', unit: 'posters' },
      { id: 'layouts', title: 'Layouts', unit: 'posters' },
      { id: 'sizes', title: 'Sizes', unit: 'posters' },
      { id: 'formats', title: 'File types', unit: 'posters' },
    ],
  },
];

const DAY_MS = 86_400_000;

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from one date to the other, counting both. */
export function countDays(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
}

/** Today in the viewer's time zone. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const formatNumber = (n: number) => n.toLocaleString('en');

export function formatDay(day: string): string {
  return new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export const percent = (part: number, whole: number) => (whole ? `${Math.round((100 * part) / whole)}%` : '–');

/** Relative change, or null when there is nothing to compare with. */
export function change(now: number, before: number): number | null {
  return before ? Math.round((100 * (now - before)) / before) : null;
}

function displayName(type: 'region' | 'language', code: string): string {
  try {
    return new Intl.DisplayNames('en', { type }).of(code) ?? code;
  } catch {
    return code;
  }
}

export const countryName = (code: string) => (code === '?' ? 'Unknown' : displayName('region', code));

const GERMAN_STATES: Record<string, string> = {
  BW: 'Baden-Württemberg', BY: 'Bavaria', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg', HE: 'Hesse',
  MV: 'Mecklenburg-Western Pomerania', NI: 'Lower Saxony', NW: 'North Rhine-Westphalia', RP: 'Rhineland-Palatinate',
  SL: 'Saarland', SN: 'Saxony', ST: 'Saxony-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thuringia',
};

/** Takes 'DE-BY'. An empty label stands for all the regions too small to show on their own. */
function regionName(label: string): string {
  if (!label) return 'Regions with fewer than 5 visits';
  const [country, code] = label.split('-');
  return `${(country === 'DE' && GERMAN_STATES[code]) || code}, ${countryName(country)}`;
}

const SPACES: Record<string, string> = {
  intro: 'Opening screen', preview: 'Below the poster', editor: 'In the settings', download: 'After a download',
};

export const spaceName = (placement: string) => SPACES[placement] ?? placement;

export const clickRate = ({ clicks, views }: AdResult) => (views ? `${((100 * clicks) / views).toFixed(1)}%` : '–');

export function labelName(section: Section, label: string): string {
  const named = (items: { id: string; name: string }[]) => items.find((item) => item.id === label)?.name ?? label;
  switch (section) {
    case 'countries':
    case 'destinations':
      return countryName(label);
    case 'languages':
      return label === '?' ? 'Unknown' : displayName('language', label);
    case 'places':
    case 'poster_places':
      return label.replace(/, ([A-Z]{2})$/, (_, code) => `, ${countryName(code)}`);
    case 'referrers':
      return label || 'Direct or unknown';
    case 'devices':
      return label === '?' ? 'Unknown' : label[0].toUpperCase() + label.slice(1);
    case 'regions':
      return regionName(label);
    case 'pins':
      return label === 'none' ? 'No pin' : label[0].toUpperCase() + label.slice(1);
    case 'formats':
      return label.toUpperCase();
    case 'themes':
      return named(themes);
    case 'layouts':
      return named(layouts);
    case 'sizes':
      return named(RESOLUTIONS);
    default:
      return label === '?' ? 'Unknown' : label;
  }
}

/**
 * Moments in the app where an ad could be shown, with how often each one happened. No ads run
 * yet, so these are views an ad would have had, not views that were sold.
 */
export function adMoments(stats: Stats, filters: Filters) {
  const start = stats.first_day && stats.first_day > filters.from ? stats.first_day : filters.from;
  const days = Math.max(1, countDays(start, filters.to));
  const { visits, searches_found, export_starts, exports } = stats.current;
  return [
    { name: 'App opened', note: 'Beside the poster', views: visits },
    { name: 'Search results shown', note: 'Below the list of places', views: searches_found },
    { name: 'Poster being made', note: 'While the visitor waits', views: export_starts },
    { name: 'Poster downloaded', note: 'After the file is saved', views: exports },
  ].map((moment) => ({ ...moment, perDay: moment.views / days, next30: Math.round((30 * moment.views) / days) }));
}

export function funnel({ visits, visits_searched, visits_designed, visits_exported }: Overview) {
  return [
    { name: 'Opened the app', n: visits },
    { name: 'Picked a place', n: visits_searched },
    { name: 'Changed the design', n: visits_designed },
    { name: 'Downloaded a poster', n: visits_exported },
  ];
}

type Cell = string | number;

/** Quotes a cell. Names come from visitors, so none may start a spreadsheet formula. */
function csvCell(cell: Cell): string {
  const safe = typeof cell === 'string' && /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : String(cell);
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export const toCsv = (rows: Cell[][]) => rows.map((row) => row.map(csvCell).join(',')).join('\r\n');

/** The whole report as one table: section, item, measure, value. */
export function reportRows(stats: Stats, filters: Filters): Cell[][] {
  const rows: Cell[][] = [['Section', 'Item', 'Measure', 'Value']];
  rows.push(['Report', 'Period', 'from', filters.from], ['Report', 'Period', 'to', filters.to]);
  if (filters.country) rows.push(['Report', 'Filter', 'country', countryName(filters.country)]);
  if (filters.device) rows.push(['Report', 'Filter', 'device', filters.device]);
  for (const [key, value] of Object.entries(stats.current)) {
    rows.push(['Overview', key.replaceAll('_', ' '), 'this period', value]);
    rows.push(['Overview', key.replaceAll('_', ' '), 'period before', stats.previous[key as keyof Overview]]);
  }
  for (const { day, ...counts } of stats.daily) {
    for (const [measure, value] of Object.entries(counts)) rows.push(['Per day', day, measure, value]);
  }
  for (const moment of adMoments(stats, filters)) {
    rows.push(['Ad moments', moment.name, 'views', moment.views], ['Ad moments', moment.name, 'expected in 30 days', moment.next30]);
  }
  for (const ad of stats.ads) {
    const item = `${spaceName(ad.placement)}: ${ad.sponsor}`;
    rows.push(
      ['Sponsor results', item, 'views', ad.views], ['Sponsor results', item, 'visits reached', ad.visits],
      ['Sponsor results', item, 'clicks', ad.clicks], ['Sponsor results', item, 'click rate', clickRate(ad)],
    );
  }
  for (const { sections } of BREAKDOWNS) {
    for (const { id, title, unit } of sections) {
      for (const { label, n } of stats.breakdowns[id] ?? []) rows.push([title, labelName(id, label), unit, n]);
    }
  }
  return rows;
}

export function dailyRows(stats: Stats): Cell[][] {
  return [
    ['Day', 'Visits', 'Known visitors', 'Searches', 'Posters'],
    ...stats.daily.map((row) => [row.day, row.visits, row.visitors, row.searches, row.exports]),
  ];
}
