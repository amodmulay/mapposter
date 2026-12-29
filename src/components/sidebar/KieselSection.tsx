import { Smile } from 'lucide-react';
import { Checkbox, Section } from './controls';

interface KieselSectionProps {
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
}

export default function KieselSection({ visible, onVisibleChange }: KieselSectionProps) {
  return (
    <Section title="Mascot" icon={Smile}>
      <Checkbox label="Show Kiesel on the poster" checked={visible} onChange={onVisibleChange} />
    </Section>
  );
}
