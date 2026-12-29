'use client';

import { useState } from 'react';
import { formatNumber, percent } from '@/lib/admin/stats';

export const BLUE = '#257de0';
export const ORANGE = '#f47230';

export function Card({ title, subtitle, action, children }: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="min-w-0 rounded border border-gray-200 bg-white p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold">{title}</h3>
          {subtitle && <p className="text-xs text-slate-600">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const FIRST_ROWS = 6;

/** Ranked bars with their numbers printed, so the list is its own table. */
export function BarList({ rows, total, unit }: { rows: { name: string; n: number }[]; total: number; unit: string }) {
  const [open, setOpen] = useState(false);
  if (!rows.some((row) => row.n)) return <p className="text-sm text-slate-600">Nothing yet in this period.</p>;
  const longest = Math.max(...rows.map((row) => row.n));
  return (
    <>
      <ul className="flex flex-col gap-2.5 text-sm">
        {rows.slice(0, open ? undefined : FIRST_ROWS).map((row, index) => (
          <li key={index} title={`${row.name}: ${formatNumber(row.n)} ${unit}, ${percent(row.n, total)}`} className="group">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{row.name}</span>
              <span className="shrink-0 tabular-nums">
                {formatNumber(row.n)} <span className="inline-block w-11 text-right text-slate-600">{percent(row.n, total)}</span>
              </span>
            </div>
            <div
              aria-hidden
              className="mt-1 h-1.5 rounded-r group-hover:brightness-110"
              style={{ width: `${(100 * row.n) / longest}%`, backgroundColor: BLUE }}
            />
          </li>
        ))}
      </ul>
      {rows.length > FIRST_ROWS && (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-3 text-xs text-slate-600 underline">
          {open ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </>
  );
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
/** One hue from light to dark. The first step is for no visits. */
const STEPS = ['#f3f4f6', '#cce3fd', '#9dc8f7', '#6aabf1', '#257de0', '#0f4a96'];

export function HourGrid({ hours }: { hours: { weekday: number; hour: number; visits: number }[] }) {
  const counts = new Map(hours.map(({ weekday, hour, visits }) => [`${weekday}-${hour}`, visits]));
  const most = Math.max(0, ...counts.values());
  if (!most) return <p className="text-sm text-slate-600">Nothing yet in this period.</p>;
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-0.5 text-xs text-slate-600">
        <thead>
          <tr>
            <th className="w-10"><span className="sr-only">Weekday</span></th>
            {HOURS.map((hour) => (
              <th key={hour} scope="col" className="font-normal tabular-nums">
                <span className={hour % 3 ? 'sr-only' : ''}>{hour}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WEEKDAYS.map((name, index) => (
            <tr key={name}>
              <th scope="row" className="text-left font-normal">{name}</th>
              {HOURS.map((hour) => {
                const n = counts.get(`${index + 1}-${hour}`) ?? 0;
                return (
                  <td
                    key={hour}
                    title={`${name} ${hour}:00 to ${hour + 1}:00: ${formatNumber(n)} visits`}
                    className="h-6 rounded-sm hover:outline-2 hover:outline-slate-900"
                    style={{ backgroundColor: STEPS[Math.ceil((n / most) * (STEPS.length - 1))] }}
                  >
                    <span className="sr-only">{n}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 flex items-center gap-1 text-xs text-slate-600">
        <span className="mr-1">0</span>
        {STEPS.map((color) => <span key={color} aria-hidden className="h-3 w-6 rounded-sm" style={{ backgroundColor: color }} />)}
        <span className="ml-1">{formatNumber(most)} visits</span>
      </p>
    </div>
  );
}
