'use client';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import Dashboard from './Dashboard';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;
function getClient(): SupabaseClient | null {
  if (!url || !key) return null;
  return (client ??= createClient(url, key, { auth: { storageKey: 'mapposter.admin' } }));
}

type Account = 'loading' | 'signed-out' | { email: string };

export default function AdminApp() {
  const [account, setAccount] = useState<Account>('loading');

  useEffect(() => {
    // Also reports the stored session once at the start.
    const listener = getClient()?.auth.onAuthStateChange((_event, session) => {
      setAccount((current) => {
        const email = session?.user.email ?? '';
        // Tokens refresh every hour. Keep the same object, so that nothing reloads.
        if (session && typeof current === 'object' && current.email === email) return current;
        return session ? { email } : 'signed-out';
      });
    });
    return () => listener?.data.subscription.unsubscribe();
  }, []);

  const supabase = getClient();
  if (!supabase) return <Message>The dashboard needs its Supabase settings. See the README.</Message>;
  if (account === 'loading') return <Message>Loading…</Message>;
  if (account === 'signed-out') return <SignIn supabase={supabase} />;
  return <Dashboard supabase={supabase} email={account.email} />;
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="p-10 text-center text-sm text-slate-600">{children}</p>;
}

function SignIn({ supabase }: { supabase: SupabaseClient }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signIn = async (form: FormData) => {
    setBusy(true);
    setError('');
    const { error: failure } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('password')),
    });
    if (failure) setError(failure.message);
    setBusy(false);
  };

  const field = 'rounded border border-gray-300 bg-white px-3 py-2 text-base font-normal';
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <form
        className="flex w-full max-w-sm flex-col gap-4 rounded border border-gray-200 bg-white p-6"
        onSubmit={(event) => {
          event.preventDefault();
          signIn(new FormData(event.currentTarget));
        }}
      >
        <h1 className="text-lg font-bold">MapPoster audience</h1>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Email
          <input name="email" type="email" autoComplete="username" required className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold">
          Password
          <input name="password" type="password" autoComplete="current-password" required className={field} />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={busy} className="rounded bg-black py-2.5 text-sm font-bold text-white disabled:opacity-60">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
