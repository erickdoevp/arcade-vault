import type { NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Recibe el enlace del correo: activa la cuenta e inicia sesión. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');

  const confirmed =
    tokenHash !== null && type === 'email' && (await confirmEmail(tokenHash));

  return redirectTo(confirmed ? '/games' : '/login?error=confirm');
}

async function confirmEmail(tokenHash: string) {
  try {
    const supabase = await createClient();
    if (!supabase) return false;

    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: 'email',
    });
    if (error) console.error('No se pudo confirmar el correo:', error.message);
    return !error;
  } catch (error) {
    console.error('No se pudo confirmar el correo:', error);
    return false;
  }
}

/** La respuesta puede llevar cookies de sesión: nadie debe guardarla en caché. */
function redirectTo(location: string) {
  return new Response(null, {
    status: 303,
    headers: {
      Location: location,
      'Cache-Control':
        'private, no-cache, no-store, must-revalidate, max-age=0',
      Expires: '0',
      Pragma: 'no-cache',
    },
  });
}
