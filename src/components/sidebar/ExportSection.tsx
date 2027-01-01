import { Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import Kiesel from '@/components/Kiesel';
import SponsorSlot from '@/components/SponsorSlot';
import type { ExportFormat } from '@/lib/poster/types';
import { ChoiceButton } from './controls';

const FORMATS: ExportFormat[] = ['png', 'jpeg', 'pdf'];

export default function ExportSection({ onExport }: { onExport: (format: ExportFormat) => Promise<void> }) {
  const [format, setFormat] = useState<ExportFormat>('png');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    setError('');
    setDone(false);
    try {
      await onExport(format);
      setDone(true);
    } catch (cause) {
      console.error('Export failed:', cause);
      const reason = cause instanceof Error ? cause.message : '';
      setError(`${reason} Please try again.`.trim());
    }
    setExporting(false);
  };

  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-gray-200 bg-white p-4 md:px-6">
      <div role="group" aria-label="File format" className="grid grid-cols-3 gap-1.5">
        {FORMATS.map((option) => (
          <ChoiceButton key={option} selected={format === option} onSelect={() => setFormat(option)} className="font-bold uppercase">
            {option}
          </ChoiceButton>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div role="status">
        {done && (
          <p className="flex items-center gap-2 text-sm text-slate-700">
            <Kiesel mood="happy" className="w-9 shrink-0" />
            Your poster is ready. Check your downloads.
          </p>
        )}
      </div>
      {done && <SponsorSlot placement="download" className="block text-slate-700" />}
      <button
        type="button"
        onClick={handleExport}
        disabled={exporting}
        className="flex items-center justify-center gap-2 rounded bg-black py-3 text-sm font-bold text-white disabled:opacity-60"
      >
        {exporting ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}
        {exporting ? 'Creating poster…' : 'Get poster'}
      </button>
    </div>
  );
}
