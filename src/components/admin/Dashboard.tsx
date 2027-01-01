'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { setChoice } from '@/lib/analytics';
import {
  addDays, adMoments, BREAKDOWNS, change, clickRate, countDays, countryName, dailyRows, formatNumber, funnel, labelName, percent,
  reportRows, spaceName, toCsv, today, type Filters, type Stats,
} from '@/lib/admin/stats';
import { BarList, Card, HourGrid } from './charts';
import DailyChart from './DailyChart';

const PRESETS = [7, 30, 90, 365];
const control = 'rounded border border-gray-300 bg-white px-2 py-1.5 text-sm';

function saveCsv(name: string, rows: (string | number)[][]) {
  // The mark at the start makes Excel read the file as UTF-8.
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF', toCsv(rows)], { type: 'text/csv' }));
  link.download = `${name}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export default function Dashboard({ supabase, email }: { supabase: SupabaseClient; email: string }) {
  const [filters, setFilters] = useState<Filters>(() => ({ from: addDays(today(), -29), to: today(), country: '', device: '' }));
  const [result, setResult] = useState<{ filters: Filters; stats?: Stats; error?: string } | null>(null);

  useEffect(() => {
    let current = true;
    supabase
      .rpc('mapposter_stats', {
        p_from: filters.from,
        p_to: filters.to,
        p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        p_country: filters.country || null,
        p_device: filters.device || null,
      })
      .then(({ data, error }) => {
        if (!current) return;
        if (!error) {
          setChoice('off');
          setResult({ filters, stats: data as Stats });
        } else {
          setResult({
            filters,
            error: error.code === '42501' ? 'This account is not an admin.' : `The figures could not be loaded: ${error.message}`,
          });
        }
      });
    return () => {
      current = false;
    };
  }, [supabase, filters]);

  const changeFilters = (changes: Partial<Filters>) => setFilters((now) => ({ ...now, ...changes }));
  const stats = result?.stats;
  // The figures on screen belong to these filters, also while new ones load.
  const shown = result?.filters ?? filters;
  const file = `mapposter-audience-${shown.from}-to-${shown.to}`;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">MapPoster audience</h1>
        <p className="flex items-center gap-3 text-sm text-slate-600">
          {email}
          <button type="button" className="underline" onClick={() => supabase.auth.signOut({ scope: 'local' })}>Sign out</button>
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Period" className="flex gap-1">
          {PRESETS.map((days) => {
            const selected = filters.to === today() && countDays(filters.from, filters.to) === days;
            return (
              <button
                key={days}
                type="button"
                aria-pressed={selected}
                onClick={() => changeFilters({ from: addDays(today(), 1 - days), to: today() })}
                className={`rounded border px-3 py-1.5 text-sm ${selected ? 'border-black bg-black text-white' : 'border-gray-300 bg-white'}`}
              >
                {days} days
              </button>
            );
          })}
        </div>
        <input
          type="date" aria-label="From" required className={control} value={filters.from} max={filters.to} min={addDays(filters.to, -399)}
          onChange={(event) => event.target.validity.valid && changeFilters({ from: event.target.value })}
        />
        <span aria-hidden>–</span>
        <input
          type="date" aria-label="To" required className={control} value={filters.to} min={filters.from} max={today()}
          onChange={(event) => event.target.validity.valid && changeFilters({ to: event.target.value })}
        />
        <select aria-label="Country" className={control} value={filters.country} onChange={(event) => changeFilters({ country: event.target.value })}>
          <option value="">All countries</option>
          {[...new Set([...(stats?.all_countries ?? []), filters.country])].filter(Boolean).map((code) => (
            <option key={code} value={code}>{countryName(code)}</option>
          ))}
        </select>
        <select aria-label="Device" className={control} value={filters.device} onChange={(event) => changeFilters({ device: event.target.value })}>
          <option value="">All devices</option>
          <option value="desktop">Desktop</option>
          <option value="mobile">Mobile</option>
          <option value="tablet">Tablet</option>
        </select>
        <button
          type="button"
          disabled={!stats}
          onClick={() => stats && saveCsv(file, reportRows(stats, shown))}
          className="ml-auto flex items-center gap-2 rounded bg-black px-3 py-2 text-sm font-bold text-white disabled:opacity-60"
        >
          <Download aria-hidden className="size-4" /> Download report (CSV)
        </button>
      </div>

      {result?.error && <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{result.error}</p>}
      {!result && <p className="text-sm text-slate-600">Loading…</p>}
      {stats && (
        <div aria-busy={shown !== filters} className={`flex flex-col gap-6 transition-opacity ${shown !== filters ? 'opacity-50' : ''}`}>
          <Report stats={stats} filters={shown} onSaveDaily={() => saveCsv(`${file}-per-day`, dailyRows(stats))} />
        </div>
      )}
    </div>
  );
}

function Report({ stats, filters, onSaveDaily }: { stats: Stats; filters: Filters; onSaveDaily: () => void }) {
  const { current, previous, usage } = stats;
  const full = usage.today >= usage.per_day || usage.stored >= usage.total;
  const timePerVisit = (o: typeof current) => (o.visits ? Math.round(o.seconds / o.visits) : 0);
  const time = timePerVisit(current);

  return (
    <>
      {full && (
        <p role="alert" className="rounded border border-amber-300 bg-amber-50 p-4 text-sm">
          New events are not being counted, because a storage limit is reached. Raise it in the database function
          mapposter.limits.
        </p>
      )}
      <section aria-label="Overview" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Visits" value={formatNumber(current.visits)} delta={change(current.visits, previous.visits)} />
        <Tile
          label="Known visitors" value={formatNumber(current.visitors)} delta={change(current.visitors, previous.visitors)}
          note={`From the ${percent(current.consented_visits, current.visits)} of visits that allowed counting`}
        />
        <Tile label="Returning visitors" value={percent(current.returning, current.visitors)} note="Share of known visitors" />
        <Tile label="Posters downloaded" value={formatNumber(current.exports)} delta={change(current.exports, previous.exports)} />
        <Tile
          label="Time on screen" value={`${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`}
          delta={change(time, timePerVisit(previous))} note="Minutes per visit"
        />
      </section>

      <Card title="Visits and posters per day" action={<CsvButton onClick={onSaveDaily} />}>
        <DailyChart rows={stats.daily} />
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Room for ads" subtitle="Views an ad would have had at each moment.">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-right text-xs text-slate-600 [&>th]:pb-2 [&>th]:font-normal">
                <th scope="col" className="text-left">Moment</th>
                <th scope="col">Views</th>
                <th scope="col">Per day</th>
                <th scope="col">Next 30 days*</th>
              </tr>
            </thead>
            <tbody>
              {adMoments(stats, filters).map((moment) => (
                <tr key={moment.name} className="border-t border-gray-200 text-right [&>td]:py-2">
                  <th scope="row" className="py-2 text-left font-normal">
                    {moment.name}
                    <span className="block text-xs text-slate-600">{moment.note}</span>
                  </th>
                  <td>{formatNumber(moment.views)}</td>
                  <td>{moment.perDay.toLocaleString('en', { maximumFractionDigits: 1 })}</td>
                  <td>{formatNumber(moment.next30)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-600">* If visits continue at the average of this period.</p>
        </Card>
        <Card title="From visit to poster" subtitle="Visits that reached each step">
          <BarList rows={funnel(current).map(({ name, n }) => ({ name, n }))} total={current.visits} unit="visits" />
        </Card>
      </div>

      <Card title="Sponsor results">
        {stats.ads.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="text-right text-xs text-slate-600 [&>th]:pb-2 [&>th]:pl-3 [&>th]:font-normal">
                  <th scope="col" className="!pl-0 text-left">Space</th>
                  <th scope="col" className="text-left">Sponsor</th>
                  <th scope="col">Views</th>
                  <th scope="col">Visits reached</th>
                  <th scope="col">Clicks</th>
                  <th scope="col">Click rate</th>
                </tr>
              </thead>
              <tbody>
                {stats.ads.map((ad) => (
                  <tr key={`${ad.placement} ${ad.sponsor}`} className="border-t border-gray-200 text-right [&>td]:py-2 [&>td]:pl-3">
                    <th scope="row" className="py-2 text-left font-normal">{spaceName(ad.placement)}</th>
                    <td className="text-left">{ad.sponsor}</td>
                    <td>{formatNumber(ad.views)}</td>
                    <td>{formatNumber(ad.visits)}</td>
                    <td>{formatNumber(ad.clicks)}</td>
                    <td>{clickRate(ad)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-600">No sponsor has been shown in this period.</p>
        )}
      </Card>

      <Card title="When people visit" subtitle="Visits by weekday and hour, in your time zone">
        <HourGrid hours={stats.hours} />
      </Card>

      {BREAKDOWNS.map(({ group, sections }) => (
        <section key={group} aria-label={group} className="flex flex-col gap-3">
          <h2 className="text-base font-bold">{group}</h2>
          <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-3">
            {sections.map(({ id, title, unit }) => {
              const rows = stats.breakdowns[id] ?? [];
              return (
                <Card key={id} title={title} subtitle={unit[0].toUpperCase() + unit.slice(1)}>
                  <BarList
                    rows={rows.map(({ label, n }) => ({ name: labelName(id, label), n }))}
                    total={rows.reduce((sum, { n }) => sum + n, 0)}
                    unit={unit}
                  />
                </Card>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}

function CsvButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-xs text-slate-600 underline">CSV per day</button>
  );
}

function Tile({ label, value, delta, note }: { label: string; value: string; delta?: number | null; note?: string }) {
  return (
    <div className="rounded border border-gray-200 bg-white p-4">
      <p className="text-xs text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {typeof delta === 'number' && (
        <p className="mt-1 text-xs text-slate-600">
          <span className={delta > 0 ? 'text-green-800' : delta < 0 ? 'text-red-700' : ''}>
            {delta > 0 ? '▲ +' : delta < 0 ? '▼ ' : ''}{delta}%
          </span>{' '}
          vs the period before
        </p>
      )}
      {note && <p className="mt-1 text-xs text-slate-600">{note}</p>}
    </div>
  );
}
