'use client';

import { useEffect, useRef, useState } from 'react';
import { formatDay, formatNumber, type DailyRow } from '@/lib/admin/stats';
import { BLUE, ORANGE } from './charts';

const SERIES = [
  { key: 'visits', name: 'Visits', color: BLUE },
  { key: 'exports', name: 'Posters', color: ORANGE },
] as const;

const HEIGHT = 240;
const MARGIN = { top: 12, right: 12, bottom: 24, left: 44 };

/** Whole-number steps of 1, 2 or 5 times a power of ten, at most five of them. */
export function axisTicks(most: number): number[] {
  const raw = Math.max(1, most) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw)!);
  return Array.from({ length: Math.ceil(Math.max(1, most) / step) + 1 }, (_, index) => index * step);
}

export default function DailyChart({ rows }: { rows: DailyRow[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, entry.contentRect.width)));
    observer.observe(boxRef.current!);
    return () => observer.disconnect();
  }, []);

  const ticks = axisTicks(Math.max(...rows.flatMap((row) => SERIES.map(({ key }) => row[key]))));
  const plotWidth = width - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (index: number) => MARGIN.left + (rows.length > 1 ? (index / (rows.length - 1)) * plotWidth : plotWidth / 2);
  const y = (value: number) => MARGIN.top + plotHeight * (1 - value / ticks[ticks.length - 1]);
  const labelEvery = Math.ceil(rows.length / Math.max(2, Math.floor(plotWidth / 80)));

  // A shorter period can load while the pointer rests on a later day.
  const index = active === null ? null : Math.min(active, rows.length - 1);
  const nearest = (clientX: number) => {
    const left = clientX - boxRef.current!.getBoundingClientRect().left - MARGIN.left;
    return Math.max(0, Math.min(rows.length - 1, Math.round((left / plotWidth) * (rows.length - 1))));
  };
  const move = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setActive(Math.max(0, Math.min(rows.length - 1, (index ?? rows.length - 1) + step)));
  };

  return (
    <>
      <ul className="mb-2 flex gap-4 text-xs text-slate-600">
        {SERIES.map(({ key, name, color }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4" style={{ backgroundColor: color }} /> {name}
          </li>
        ))}
      </ul>
      <div ref={boxRef} className="relative">
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label="Line chart of visits and posters per day. The table below has the same numbers."
          tabIndex={0}
          className="block max-w-full touch-pan-y"
          onPointerMove={(event) => setActive(nearest(event.clientX))}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((now) => now ?? rows.length - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={move}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick ? '#e7e7e7' : '#c2c2c2'} />
              <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end" fontSize={11} fill="#666666">{formatNumber(tick)}</text>
            </g>
          ))}
          {rows.map((row, i) =>
            i % labelEvery === 0 && (
              <text
                key={row.day} x={x(i)} y={HEIGHT - 6} fontSize={11} fill="#666666"
                textAnchor={i === 0 && rows.length > 1 ? 'start' : i === rows.length - 1 && i > 0 ? 'end' : 'middle'}
              >
                {formatDay(row.day)}
              </text>
            ))}
          {index !== null && <line x1={x(index)} x2={x(index)} y1={MARGIN.top} y2={MARGIN.top + plotHeight} stroke="#c2c2c2" />}
          {SERIES.map(({ key, color }) => (
            <g key={key}>
              <polyline
                points={rows.map((row, i) => `${x(i)},${y(row[key])}`).join(' ')}
                fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
              />
              <circle
                cx={x(index ?? rows.length - 1)} cy={y(rows[index ?? rows.length - 1][key])} r={4}
                fill={color} stroke="#ffffff" strokeWidth={2}
              />
            </g>
          ))}
        </svg>
        {index !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 rounded border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
            style={x(index) > width / 2 ? { right: width - x(index) + 10 } : { left: x(index) + 10 }}
          >
            <p className="mb-1 whitespace-nowrap text-slate-600">{formatDay(rows[index].day)}</p>
            {SERIES.map(({ key, name, color }) => (
              <p key={key} className="flex items-center gap-1.5 whitespace-nowrap">
                <span aria-hidden className="h-0.5 w-3" style={{ backgroundColor: color }} />
                <strong>{formatNumber(rows[index][key])}</strong> <span className="text-slate-600">{name}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-slate-600 underline">Show as a table</summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full text-right tabular-nums [&_td]:py-1">
            <thead className="sticky top-0 bg-white text-xs text-slate-600">
              <tr>
                <th scope="col" className="text-left font-normal">Day</th>
                {['Visits', 'Known visitors', 'Searches', 'Posters'].map((name) => (
                  <th key={name} scope="col" className="font-normal">{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.toReversed().map((row) => (
                <tr key={row.day} className="border-t border-gray-100">
                  <th scope="row" className="text-left font-normal">{formatDay(row.day)}</th>
                  <td>{formatNumber(row.visits)}</td>
                  <td>{formatNumber(row.visitors)}</td>
                  <td>{formatNumber(row.searches)}</td>
                  <td>{formatNumber(row.exports)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
