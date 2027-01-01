import type { Metadata } from 'next';
import Link from 'next/link';
import { StatisticsSetting } from '@/components/StatisticsChoice';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy | MapPoster',
  description: 'What MapPoster counts, where it is kept, and who to contact about your data.',
  alternates: { canonical: `${SITE_URL}/privacy` },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10 text-sm leading-relaxed text-slate-700 [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-black [&_li]:ml-5 [&_li]:list-disc">
      <Link className="underline" href="/">Back to MapPoster</Link>
      <h1 className="text-2xl font-bold text-black">Privacy</h1>

      <h2>Who is responsible</h2>
      <p>
        The controller under the GDPR is LST Amod Mulay, Pippinger Str. 105, 81247 München, Germany. For questions or
        requests about your data, write to{' '}
        <a className="underline" href="mailto:admin@amodmulay.com">admin@amodmulay.com</a>. See also the{' '}
        <Link className="underline" href="/impressum">Impressum</Link>.
      </p>

      <h2>What we count</h2>
      <p>
        We count how MapPoster is used, to improve it and to show advertisers how many people it reaches. Advertisers
        only ever see totals.
      </p>
      <ul>
        <li>That the page was opened, that a search ran, that a place was picked, and that a poster was made.</li>
        <li>The city or region and country of a place you pick, and the theme, layout, size, pin style and file type of a poster.</li>
        <li>Your country and region (such as the federal state), browser language, type of device, browser and operating system.</li>
        <li>The website or campaign link that brought you here, and how long the page was on screen.</li>
        <li>That a sponsor’s message was shown on your screen or clicked.</li>
      </ul>
      <p>
        The statistics never contain your IP address, what you typed in the search box, street addresses, coordinates, or the text and
        image of your poster.
      </p>

      <h2>Counting returning visitors</h2>
      <p>
        If you allow it, we also store a random number in your browser, so that several visits count as one visitor. You
        can change this at any time. Saying no deletes the number from your browser. We also treat the Do Not Track and
        Global Privacy Control browser settings as a no.
      </p>
      <StatisticsSetting />

      <h2>Where it is kept</h2>
      <p>
        The site runs on Vercel, which handles your IP address to deliver the page. The statistics are stored with
        Supabase in Frankfurt, Germany, and are deleted after 13 months. Place searches are passed to Nominatim, and map
        images come from OpenFreeMap, which receives your IP address when your browser loads them.
      </p>
    </main>
  );
}
