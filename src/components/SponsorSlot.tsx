import { SPONSORS } from '@/data/sponsors';

interface SponsorSlotProps {
  placement: keyof typeof SPONSORS;
  className?: string;
}

/** An advertising space. It takes no room until src/data/sponsors.ts names a sponsor for it. */
export default function SponsorSlot({ placement, className = '' }: SponsorSlotProps) {
  const sponsor = SPONSORS[placement];
  if (!sponsor) return null;
  return (
    <a
      href={sponsor.url}
      target="_blank"
      rel="sponsored noopener noreferrer"
      data-sponsor-slot={placement}
      className={`rounded border border-current/20 px-4 py-2 text-center text-sm ${className || 'block'}`}
    >
      <span className="block text-xs opacity-75">Sponsored by {sponsor.name}</span>
      {sponsor.message}
    </a>
  );
}
