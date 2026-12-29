'use client';

import { Frame, LayoutTemplate, Palette, RectangleVertical } from 'lucide-react';
import layouts from '@/data/layouts.json';
import themes from '@/data/themes.json';
import type { Theme } from '@/lib/mapStyle';
import { PADDINGS, RESOLUTIONS } from '@/lib/poster/options';
import type {
  ExportFormat, PaddingId, PinIcon, PosterLabels, PosterLayout, Resolution,
} from '@/lib/poster/types';
import Kiesel from './Kiesel';
import SponsorSlot from './SponsorSlot';
import ExportSection from './sidebar/ExportSection';
import KieselSection from './sidebar/KieselSection';
import LabelSection from './sidebar/LabelSection';
import PinSection from './sidebar/PinSection';
import { ChoiceButton, OptionCard, Section } from './sidebar/controls';

export interface PosterSettings {
  theme: Theme;
  layout: PosterLayout;
  resolution: Resolution;
  padding: PaddingId;
  labels: PosterLabels;
  pinIcon: PinIcon;
  pinColor: string;
}

interface SidebarProps {
  settings: PosterSettings;
  onChange: (changes: Partial<PosterSettings>) => void;
  onLabelsChange: (changes: Partial<PosterLabels>) => void;
  onMovePlaceToCenter: () => void;
  onExport: (format: ExportFormat) => Promise<void>;
}

export default function Sidebar({ settings, onChange, onLabelsChange, onMovePlaceToCenter, onExport }: SidebarProps) {
  return (
    <aside
      aria-label="Poster settings"
      className="flex min-h-0 flex-1 flex-col border-gray-200 bg-white md:h-full md:w-96 md:flex-none md:border-r"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto p-4 md:p-6">
        <header className="hidden items-center gap-3 md:flex">
          <Kiesel className="w-12" />
          <h1 className="text-lg font-bold tracking-tight">MapPoster</h1>
        </header>

        <Section title="Poster format" icon={RectangleVertical}>
          <div className="flex flex-col gap-2">
            {RESOLUTIONS.map((resolution) => (
              <OptionCard
                key={resolution.id}
                name={resolution.name}
                description={resolution.desc}
                selected={settings.resolution.id === resolution.id}
                onSelect={() => onChange({ resolution })}
              />
            ))}
          </div>
        </Section>

        <Section title="Layout" icon={LayoutTemplate}>
          <div className="flex flex-col gap-2">
            {(layouts as PosterLayout[]).map((layout) => (
              <OptionCard
                key={layout.id}
                name={layout.name}
                description={layout.description}
                selected={settings.layout.id === layout.id}
                onSelect={() => onChange({ layout })}
              />
            ))}
          </div>
        </Section>

        <Section title="Padding" icon={Frame}>
          <div role="group" aria-label="Padding" className="grid grid-cols-5 gap-1.5">
            {PADDINGS.map((padding) => (
              <ChoiceButton
                key={padding.id}
                title={padding.desc}
                selected={settings.padding === padding.id}
                onSelect={() => onChange({ padding: padding.id })}
              >
                {padding.name}
              </ChoiceButton>
            ))}
          </div>
        </Section>

        <Section title="Theme" icon={Palette}>
          <div role="group" aria-label="Theme" className="grid grid-cols-2 gap-2">
            {(themes as Theme[]).map((theme) => (
              <button
                key={theme.id}
                type="button"
                aria-pressed={settings.theme.id === theme.id}
                onClick={() => onChange({ theme })}
                className={`rounded border p-2.5 text-left text-xs ${
                  settings.theme.id === theme.id ? 'border-black bg-gray-50 font-bold' : 'border-gray-200 bg-white'
                }`}
              >
                <span aria-hidden className="mb-2 flex gap-1">
                  {[theme.map.land, theme.map.water, theme.map.roads.major].map((color, index) => (
                    <span key={index} className="size-2.5 rounded-full border border-gray-200" style={{ backgroundColor: color }} />
                  ))}
                </span>
                {theme.name}
              </button>
            ))}
          </div>
        </Section>

        <SponsorSlot placement="editor" className="block text-slate-700" />

        <LabelSection labels={settings.labels} onChange={onLabelsChange} />

        <PinSection
          visible={settings.labels.showPin}
          onVisibleChange={(showPin) => onLabelsChange({ showPin })}
          icon={settings.pinIcon}
          onIconChange={(pinIcon) => onChange({ pinIcon })}
          color={settings.pinColor}
          onColorChange={(pinColor) => onChange({ pinColor })}
          onMoveToCenter={onMovePlaceToCenter}
        />

        <KieselSection
          visible={settings.labels.showKiesel}
          onVisibleChange={(showKiesel) => onLabelsChange({ showKiesel })}
        />
      </div>
      <ExportSection onExport={onExport} />
    </aside>
  );
}
