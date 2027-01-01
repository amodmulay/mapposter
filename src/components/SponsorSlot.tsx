'use client';

import { useEffect, useRef } from 'react';
import { SPONSORS, type Sponsor } from '@/data/sponsors';
import { track } from '@/lib/analytics';

interface SponsorSlotProps {
  placement: keyof typeof SPONSORS;
  className?: string;
}

/** An advertising space. It takes no room until src/data/sponsors.ts names a sponsor for it. */
export default function SponsorSlot({ placement, className = '' }: SponsorSlotProps) {
  const sponsor = SPONSORS[placement];
  return sponsor ? <SponsorLink placement={placement} sponsor={sponsor} className={className} /> : null;
}

/** At least half of the space is on screen, the tab is in front and nothing covers its middle. */
function inView(slot: Element): boolean {
  const { left, top, width, height } = slot.getBoundingClientRect();
  return document.visibilityState === 'visible' && slot.contains(document.elementFromPoint(left + width / 2, top + height / 2));
}

function SponsorLink({ placement, sponsor, className }: Required<SponsorSlotProps> & { sponsor: Sponsor }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const { name } = sponsor;

  // A view counts once half of the space has been visible for one second, as the MRC standard has it.
  useEffect(() => {
    const slot = ref.current;
    if (!slot) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const observer = new IntersectionObserver((entries) => {
      clearInterval(timer);
      if ((entries.at(-1)?.intersectionRatio ?? 0) < 0.5) return;
      let seen = 0;
      timer = setInterval(() => {
        seen = inView(slot) ? seen + 1 : 0;
        if (seen < 2) return;
        clearInterval(timer);
        observer.disconnect();
        track('ad_view', { placement, sponsor: name });
      }, 1000);
    }, { threshold: 0.5 });
    observer.observe(slot);
    return () => {
      clearInterval(timer);
      observer.disconnect();
    };
  }, [placement, name]);

  const click = () => track('ad_click', { placement, sponsor: name });

  return (
    <a
      ref={ref}
      href={sponsor.url}
      target="_blank"
      rel="sponsored noopener noreferrer"
      data-sponsor-slot={placement}
      onClick={click}
      // The middle button opens the link too.
      onAuxClick={(event) => event.button === 1 && click()}
      className={`rounded border border-current/20 px-4 py-2 text-center text-sm ${className || 'block'}`}
    >
      <span className="block text-xs opacity-75">Sponsored by {sponsor.name}</span>
      {sponsor.message}
    </a>
  );
}
