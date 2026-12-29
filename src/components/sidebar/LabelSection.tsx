import { Type } from 'lucide-react';
import { FONTS, LABEL_LIMITS } from '@/lib/poster/options';
import type { PosterLabels } from '@/lib/poster/types';
import { Checkbox, ChoiceButton, ColorSwatches, Section, Slider, TextField } from './controls';

interface LabelSectionProps {
  labels: PosterLabels;
  onChange: (changes: Partial<PosterLabels>) => void;
}

export default function LabelSection({ labels, onChange }: LabelSectionProps) {
  return (
    <Section title="Labels" icon={Type}>
      <TextField label="Title" value={labels.title} onChange={(title) => onChange({ title })} />
      <ColorSwatches allowTheme label="Title colour" value={labels.titleColor} onChange={(titleColor) => onChange({ titleColor })} />

      <TextField label="Subtitle" value={labels.subtitle} onChange={(subtitle) => onChange({ subtitle })} />
      <ColorSwatches allowTheme label="Subtitle colour" value={labels.subtitleColor} onChange={(subtitleColor) => onChange({ subtitleColor })} />

      <Checkbox label="Show coordinates" checked={labels.showCoordinates} onChange={(showCoordinates) => onChange({ showCoordinates })} />
      {labels.showCoordinates && (
        <ColorSwatches allowTheme label="Coordinates colour" value={labels.coordsColor} onChange={(coordsColor) => onChange({ coordsColor })} />
      )}

      <div role="group" aria-label="Font" className="grid grid-cols-2 gap-1.5">
        {FONTS.map((font) => (
          <ChoiceButton
            key={font.id}
            selected={labels.fontId === font.id}
            onSelect={() => onChange({ fontId: font.id })}
            style={{ fontFamily: font.cssVariable ? `var(${font.cssVariable})` : 'serif' }}
          >
            {font.name}
          </ChoiceButton>
        ))}
      </div>
      <div className="flex gap-1.5">
        <ChoiceButton selected={labels.italic} onSelect={() => onChange({ italic: !labels.italic })} className="flex-1 italic">
          Italic
        </ChoiceButton>
        <ChoiceButton selected={labels.underline} onSelect={() => onChange({ underline: !labels.underline })} className="flex-1 underline">
          Underline
        </ChoiceButton>
      </div>

      <Slider label="Letter spacing" value={labels.letterSpacing} {...LABEL_LIMITS.letterSpacing} onChange={(letterSpacing) => onChange({ letterSpacing })} />
      <Slider label="Title size" value={labels.titleSize} {...LABEL_LIMITS.titleSize} onChange={(titleSize) => onChange({ titleSize })} />
      <Slider label="Subtitle size" value={labels.subtitleSize} {...LABEL_LIMITS.subtitleSize} onChange={(subtitleSize) => onChange({ subtitleSize })} />
    </Section>
  );
}
