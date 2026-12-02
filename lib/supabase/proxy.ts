import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from './database.types';

/** Si Supabase no responde en este tiempo, la visita sigue sin esperar más. */
const TIMEOUT_MS = 3000;

/** Renueva la sesión guardada en cookies. Si algo falla, deja pasar la visita. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const supabase = createServerClient<Database>(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // La página recibe las cookies nuevas en esta misma visita…
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          // …y el navegador las guarda para la siguiente.
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Evita que una caché comparta la sesión con otra persona.
          Object.entries(headers).forEach(([name, value]) =>
            response.headers.set(name, value),
          );
        },
      },
    });

    // Comprueba que la sesión es auténtica y la renueva si va a caducar.
    await Promise.race([
      supabase.auth.getClaims(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Supabase tardó demasiado en responder')),
          TIMEOUT_MS,
        );
      }),
    ]);
  } catch (error) {
    console.error('No se pudo renovar la sesión de Supabase:', error);
  } finally {
    clearTimeout(timer);
  }

  return response;
}
