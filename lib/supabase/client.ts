import { createBrowserClient } from '@supabase/ssr';

/** Conexión desde el navegador. Devuelve null si faltan las variables. */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  return createBrowserClient(url, key);
}
