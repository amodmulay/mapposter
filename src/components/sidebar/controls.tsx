import type { LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { COLORS } from '@/lib/poster/options';

export function Section({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
        <Icon aria-hidden className="size-3.5" />
        {title}
      </h2>
      {children}
    </section>
  );
}

interface OptionCardProps {
  name: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}

export function OptionCard({ name, description, selected, onSelect }: OptionCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-left ${
        selected ? 'border-black bg-gray-50' : 'border-gray-200 bg-white'
      }`}
    >
      <span>
        <span className="block text-xs font-bold text-black">{name}</span>
        <span className="block text-xs text-slate-500">{description}</span>
      </span>
      <span
        aria-hidden
        className={`size-3.5 shrink-0 rounded-full border-2 ${selected ? 'border-black bg-black ring-2 ring-white ring-inset' : 'border-gray-300'}`}
      />
    </button>
  );
}

interface ChoiceButtonProps {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
  label?: string;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function ChoiceButton({ selected, onSelect, children, label, title, className = '', style }: ChoiceButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      title={title}
      onClick={onSelect}
      style={style}
      className={`rounded border px-1 py-2 text-xs ${
        selected ? 'border-black bg-black text-white' : 'border-gray-200 bg-white text-slate-700'
      } ${className}`}
    >
      {children}
    </button>
  );
}

interface ColorSwatchesProps {
  /** Names the thing being coloured, such as "Title colour". */
  label: string;
  value: string | null;
  onChange: (color: string | null) => void;
  /** Adds a first choice that follows the theme. */
  allowTheme?: boolean;
}

export function ColorSwatches({ label, value, onChange, allowTheme = false }: ColorSwatchesProps) {
  const ring = (selected: boolean) => (selected ? 'ring-2 ring-black ring-offset-2' : 'ring-1 ring-gray-300');
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2.5 py-1">
      {allowTheme && (
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => onChange(null)}
          className={`h-6 rounded-full px-2 text-xs text-slate-700 ${ring(value === null)}`}
        >
          Theme
        </button>
      )}
      {COLORS.map((color) => (
        <button
          key={color.value}
          type="button"
          aria-label={color.name}
          aria-pressed={value === color.value}
          title={color.name}
          onClick={() => onChange(color.value)}
          className={`size-6 rounded-full ${ring(value === color.value)}`}
          style={{ backgroundColor: color.value }}
        />
      ))}
    </div>
  );
}

const fieldLabel = 'text-xs font-bold text-slate-500';

export function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={fieldLabel}>{label}</span>
      <input
        type="text"
        value={value}
        maxLength={120}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 md:text-sm"
      />
    </label>
  );
}

interface SliderProps {
  label: string;
  /** Full name for screen readers, when the label is short. */
  name?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

export function Slider({ label, name, value, min, max, onChange }: SliderProps) {
  return (
    <label className="flex flex-col gap-1">
      <span className={`flex justify-between ${fieldLabel}`}>
        {label}
        <span className="font-normal">{value}</span>
      </span>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-black"
      />
    </label>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-black"
      />
      {label}
    </label>
  );
}
