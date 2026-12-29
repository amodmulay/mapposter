import type { Metadata } from 'next';
import AdminApp from '@/components/admin/AdminApp';

export const metadata: Metadata = {
  title: 'Audience | MapPoster',
  robots: { index: false, follow: false },
};

/** The page itself holds no data. The database only returns figures to signed-in admins. */
export default function AdminPage() {
  return <AdminApp />;
}
