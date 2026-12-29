export interface Sponsor {
  name: string;
  message: string;
  url: string;
}

/**
 * The advertising space on the opening screen. It is empty, and takes no room, until there is a sponsor.
 * It is shown once per page load.
 */
export default function SponsorSlot({ sponsor }: { sponsor: Sponsor | null }) {
  if (!sponsor) return null;
  return (
    <a
      href={sponsor.url}
      target="_blank"
      rel="sponsored noopener noreferrer"
      className="block max-w-sm rounded border border-current/20 px-4 py-3 text-center text-sm"
    >
      <span className="block text-xs opacity-70">Sponsored by {sponsor.name}</span>
      {sponsor.message}
    </a>
  );
}
