import { addDays, type Overview, type Stats } from '@/lib/admin/stats';

const overview: Overview = {
  visits: 200, consented_visits: 80, visitors: 60, returning: 15, searches: 150, searches_found: 140, places: 120,
  export_starts: 55, exports: 50, export_failures: 5, seconds: 30_000, visits_searched: 110, visits_designed: 90, visits_exported: 45,
};

/** Ten days of made-up figures, in the shape that mapposter_stats returns. */
export function sampleStats(lastDay: string): Stats {
  return {
    current: overview,
    previous: { ...overview, visits: 100, exports: 100 },
    first_day: addDays(lastDay, -9),
    daily: Array.from({ length: 10 }, (_, i) => ({ day: addDays(lastDay, i - 9), visits: 11 + 2 * i, visitors: 6, searches: 15, exports: 5 })),
    hours: [{ weekday: 1, hour: 20, visits: 30 }, { weekday: 6, hour: 10, visits: 12 }],
    breakdowns: {
      countries: [{ label: 'DE', n: 120 }, { label: 'IT', n: 80 }],
      devices: [{ label: 'mobile', n: 150 }, { label: 'desktop', n: 50 }],
      places: [{ label: 'Rome, IT', n: 70 }, { label: 'Hamburg, DE', n: 50 }],
      themes: [{ label: 'coral', n: 50 }],
      regions: [{ label: 'DE-BY', n: 60 }, { label: '', n: 3 }],
      pins: [{ label: 'heart', n: 30 }, { label: 'none', n: 20 }],
    },
    all_countries: ['DE', 'IT'],
    ads: [{ placement: 'editor', sponsor: 'Frame Shop', views: 80, clicks: 2, visits: 60 }],
    usage: { today: 100, per_day: 20_000, stored: 900, total: 400_000 },
  };
}
