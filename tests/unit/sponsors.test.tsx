import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import SponsorSlot from '@/components/SponsorSlot';
import { SPONSORS } from '@/data/sponsors';

const original = { ...SPONSORS };
afterEach(() => void Object.assign(SPONSORS, original));

it('shows nothing without a sponsor, and a labelled link with one', () => {
  SPONSORS.editor = null;
  expect(renderToStaticMarkup(<SponsorSlot placement="editor" />)).toBe('');
  SPONSORS.editor = { name: 'Frame Shop', message: 'Frames for A4 and A3', url: 'https://example.com/' };
  const html = renderToStaticMarkup(<SponsorSlot placement="editor" />);
  expect(html).toContain('Sponsored by Frame Shop');
  expect(html).toContain('rel="sponsored noopener noreferrer"');
});

it('links sponsors over https', () => {
  for (const sponsor of Object.values(SPONSORS)) if (sponsor) expect(sponsor.url).toMatch(/^https:\/\//);
});
