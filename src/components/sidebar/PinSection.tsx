import { MapPin } from 'lucide-react';
import { PIN_ICONS } from '@/lib/poster/options';
import type { PinIcon } from '@/lib/poster/types';
import { Checkbox, ChoiceButton, ColorSwatches, Section } from './controls';

interface PinSectionProps {
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  icon: PinIcon;
  onIconChange: (icon: PinIcon) => void;
  color: string;
  onColorChange: (color: string) => void;
  onMoveToCenter: () => void;
}

export default function PinSection(props: PinSectionProps) {
  return (
    <Section title="Pin" icon={MapPin}>
      <Checkbox label="Show location pin" checked={props.visible} onChange={props.onVisibleChange} />
      <button
        type="button"
        onClick={props.onMoveToCenter}
        title="Also updates the coordinates on the poster"
        className="rounded border border-gray-200 bg-white px-3 py-2 text-xs text-slate-700"
      >
        Move place to map centre
      </button>
      {props.visible && (
        <>
          <div role="group" aria-label="Pin icon" className="flex gap-2">
            {PIN_ICONS.map((icon) => (
              <ChoiceButton
                key={icon.id}
                label={icon.name}
                selected={props.icon === icon.id}
                onSelect={() => props.onIconChange(icon.id)}
                className="size-10 text-lg"
              >
                <span aria-hidden>{icon.emoji}</span>
              </ChoiceButton>
            ))}
          </div>
          <ColorSwatches label="Pin colour" value={props.color} onChange={(color) => color && props.onColorChange(color)} />
        </>
      )}
    </Section>
  );
}
