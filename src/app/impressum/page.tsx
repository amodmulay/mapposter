import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Impressum | MapPoster',
  description: 'Anbieterkennzeichnung nach § 5 DDG. Legal notice and contact details for MapPoster.',
  alternates: { canonical: `${SITE_URL}/impressum` },
};

const email = <a className="underline" href="mailto:admin@amodmulay.com">admin@amodmulay.com</a>;

export default function ImpressumPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-10 text-sm leading-relaxed text-slate-700 [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-black">
      <Link className="underline" href="/">Back to MapPoster</Link>
      <h1 className="text-2xl font-bold text-black">Impressum</h1>

      <div lang="de" className="flex flex-col gap-4">
        <h2>Angaben gemäß § 5 DDG</h2>
        <address className="not-italic">
          LST Amod Mulay<br />
          Pippinger Str. 105<br />
          81247 München<br />
          Deutschland
        </address>
        <h2>Kontakt</h2>
        <p>E-Mail: {email}</p>
      </div>

      <h2>Legal notice (English)</h2>
      <p>
        Information according to § 5 DDG (German Digital Services Act). Provider: LST Amod Mulay, Pippinger Str. 105,
        81247 München, Germany. Email: {email}. See also the <Link className="underline" href="/privacy">privacy page</Link>.
      </p>
    </main>
  );
}
