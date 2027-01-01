import { KIESEL_BODY, KIESEL_FACES, KIESEL_INK, KIESEL_VIEW_BOX, type KieselMood } from '@/lib/kiesel';

interface KieselProps {
  mood?: KieselMood;
  color?: string;
  faceColor?: string;
  className?: string;
}

/** Always decorative, so the text beside it has to say what is going on. */
export default function Kiesel({ mood = 'content', color = KIESEL_INK, faceColor = '#ffffff', className }: KieselProps) {
  return (
    <svg aria-hidden data-kiesel={mood} viewBox={`0 0 ${KIESEL_VIEW_BOX.width} ${KIESEL_VIEW_BOX.height}`} className={className}>
      <path d={KIESEL_BODY} fill={color} />
      {KIESEL_FACES[mood].map(({ path, lineWidth }) =>
        lineWidth
          ? <path key={path} d={path} fill="none" stroke={faceColor} strokeWidth={lineWidth} strokeLinecap="round" />
          : <path key={path} d={path} fill={faceColor} />,
      )}
    </svg>
  );
}
