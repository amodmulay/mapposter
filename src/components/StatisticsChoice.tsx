'use client';

import { useSyncExternalStore } from 'react';
import { getChoice, onChoiceChange, setChoice, type Choice } from '@/lib/analytics';

function useChoice(): Choice | undefined {
  return useSyncExternalStore(onChoiceChange, getChoice, () => undefined);
}

function Buttons({ choice }: { choice?: Choice }) {
  return (
    <span className="flex shrink-0 gap-2">
      {([['no', 'No thanks'], ['yes', 'Allow']] as const).map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={choice === undefined ? undefined : choice === value}
          onClick={() => setChoice(value)}
          className={`rounded border px-3 py-1.5 text-xs font-bold ${
            choice === value ? 'border-black bg-black text-white' : 'border-gray-300 bg-white text-slate-800'
          }`}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

/** Asks once. Both answers look the same and are equally easy to give. */
export default function StatisticsChoice() {
  if (useChoice() !== null) return null;
  return (
    <section
      aria-label="Statistics"
      className="fixed inset-x-3 top-20 z-20 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded border border-gray-200 bg-white p-3 text-xs text-slate-600 shadow-lg md:static md:w-full md:shadow-none"
    >
      <p className="min-w-0 basis-64 grow">
        May we store a random number in your browser, to count returning visitors? We share totals with advertisers, never
        data about you.{' '}
        <a className="underline" href="/privacy" target="_blank">Details</a>
      </p>
      <Buttons />
    </section>
  );
}

/** The same choice on the privacy page, where it can be changed at any time. */
export function StatisticsSetting() {
  const choice = useChoice();
  if (choice === 'off') return <p>This browser is used by the site’s owner and is not counted.</p>;
  return <Buttons choice={choice ?? null} />;
}
