import { describe, expect, it } from 'vitest';
import { axisTicks } from '@/components/admin/DailyChart';
import { addDays, adMoments, change, countDays, labelName, reportRows, toCsv } from '@/lib/admin/stats';
import { sampleStats } from '../sampleStats';

const filters = { from: '2026-12-01', to: '2026-12-10', country: '', device: '' };

describe('dashboard figures', () => {
  it('counts days across a clock change', () => {
    expect(countDays('2026-10-20', '2026-10-30')).toBe(11);
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });

  it('projects from the days since counting began', () => {
    const stats = sampleStats('2026-12-10');
    expect(adMoments({ ...stats, first_day: '2026-12-06' }, filters)[0]).toMatchObject({ views: 200, perDay: 40, next30: 1200 });
    expect(adMoments({ ...stats, first_day: '2026-01-01' }, filters)[0].perDay).toBe(20);
  });

  it('has no change figure without earlier data', () => {
    expect(change(5, 0)).toBeNull();
    expect(change(150, 100)).toBe(50);
  });

  it('names codes', () => {
    expect(labelName('places', 'Rome, IT')).toBe('Rome, Italy');
    expect(labelName('languages', 'de')).toBe('German');
    expect(labelName('themes', 'coral')).toBe('Coral');
    expect(labelName('referrers', '')).toBe('Direct or unknown');
    expect(labelName('regions', 'DE-BY')).toBe('Bavaria, Germany');
    expect(labelName('regions', 'IT-62')).toBe('62, Italy');
    expect(labelName('regions', '')).toBe('Regions with fewer than 5 visits');
    expect(labelName('pins', 'none')).toBe('No pin');
    expect(labelName('pins', 'heart')).toBe('Heart');
  });

  it('exports CSV that spreadsheets cannot run as formulas', () => {
    expect(toCsv([['=1+1', 'a "b", c', 3]])).toBe(`'=1+1,"a ""b"", c",3`);
    expect(toCsv(reportRows(sampleStats('2026-12-10'), filters))).toContain('Countries,Germany,visits,120');
    expect(toCsv(reportRows(sampleStats('2026-12-10'), filters))).toContain('Sponsor results,In the settings: Frame Shop,click rate,2.5%');
  });

  it('uses round axis steps', () => {
    expect(axisTicks(0)).toEqual([0, 1]);
    expect(axisTicks(37)).toEqual([0, 10, 20, 30, 40]);
    expect(axisTicks(1200)).toEqual([0, 500, 1000, 1500]);
  });
});
