# SPEC 04 — Conexión con Supabase y login real

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-02
> **Objetivo:** Conectar Arcade Vault con Supabase para que cualquier jugador pueda crear una cuenta real, confirmar su correo, entrar y seguir conectado al recargar.

---

## Por qué existe esta spec

Hoy el login es simulado: acepta cualquier dato y olvida al usuario al recargar. Esta spec lo reemplaza por cuentas reales y prepara la base para guardar puntuaciones más adelante.

El proyecto de Supabase ya está enlazado en `.mcp.json`. Al 2026-12-02 no tiene tablas en `public` ni migraciones.

---

## Alcance

**Entra:**

- **Conexión** con Supabase desde el navegador y desde el servidor. La sesión se guarda en cookies.
- **Crear cuenta** con nombre de jugador, correo y contraseña.
- **Confirmar el correo** con un enlace. Al pulsarlo, el jugador entra y llega a `/games`.
- **Iniciar sesión** con correo y contraseña.
- **Cerrar sesión** con el botón del nombre, como hoy. Solo afecta a ese navegador.
- **Seguir conectado** al recargar la página.
- **Tabla `profiles`** con un nombre único por jugador.
- **Menú:** muestra un hueco animado mientras la app averigua si hay sesión.
- **Login:** los botones de Google y GitHub se ven desactivados, con el texto `PRONTO`.
- **Invitados:** pueden ver y jugar todo. `JUGAR COMO INVITADO` cierra la sesión, si la hay, y lleva a `/games`, como hoy.

**Fuera de alcance (para specs futuras):**

- Tiempo real (Realtime) y Edge Functions.
- Guardar puntuaciones y mostrar rankings reales.
- Pasar el catálogo de juegos a la base de datos.
- Recuperar la contraseña.
- Entrar con Google o GitHub.
- Cambiar de nombre, borrar la cuenta o tener una página de perfil.
- Páginas que exijan iniciar sesión.
- Reenviar el correo de confirmación.
- Enviar los correos de Supabase con Resend o un dominio propio.
- Supabase local y tests automatizados.

---

## Modelo de datos

### Tabla `profiles`

Cada cuenta tiene un perfil. La base de datos lo crea sola al registrarse.

```sql
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[A-Z0-9_]{3,10}$'),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;

create policy "profiles_select_public"
  on public.profiles for select
  to anon, authenticated
  using (true);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, upper(new.raw_user_meta_data ->> 'username'));
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

- Cualquiera puede **leer** los nombres. El correo no está en esta tabla.
- Nadie puede crear, cambiar ni borrar perfiles desde la app.
- Si el nombre no es válido o ya existe, la cuenta no se crea.

### Datos en la app

```ts
// lib/auth.ts
export const AUTH_LIMITS = {
  username: 10,
  email: 120,
  passwordMin: 12,
  passwordMaxBytes: 72,
} as const;
export const USERNAME_REGEX = /^[A-Z0-9_]{3,10}$/;

export type SignUpInput = { username: string; email: string; password: string };
export type SignInInput = { email: string; password: string };

// Devuelven los datos limpios o un error en español.
export function validateSignUp(
  raw: SignUpInput,
): { ok: true; data: SignUpInput } | { ok: false; detail: string };
export function validateSignIn(
  raw: SignInInput,
): { ok: true; data: SignInInput } | { ok: false; detail: string };

// components/user-provider.tsx
type User = { id: string; name: string } | null;
type UserContextValue = {
  user: User;
  loading: boolean;
  logout: () => Promise<void>;
};
```

- El nombre y el correo se recortan. El nombre pasa a mayúsculas. La contraseña no se modifica.
- El máximo de 72 se mide en bytes, porque las letras con tilde ocupan más de uno.
- Iniciar sesión solo exige que los campos no estén vacíos y que el correo tenga formato válido.
- Desaparece la función `login(name)`.

### Variables de entorno

| Variable                               | Obligatoria | Valor                            |
| -------------------------------------- | ----------- | -------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Sí          | URL del proyecto                 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí          | Clave pública `sb_publishable_…` |

Estas dos claves pueden verse en el navegador: los permisos de la base de datos protegen los datos. **No se usa ninguna clave secreta de Supabase.**

---

## Pantallas y mensajes

| Situación              | Qué ve el jugador                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Pestaña INICIAR SESIÓN | Correo y contraseña.                                                                                                            |
| Pestaña CREAR CUENTA   | Usuario, correo y contraseña.                                                                                                   |
| Enviando               | Botón desactivado con `CONECTANDO…`. Los campos no se pueden editar.                                                            |
| Cuenta creada          | Reemplaza el formulario: `REVISA TU CORREO` y `TE ENVIAMOS UN ENLACE PARA ACTIVAR TU CUENTA`. Un botón vuelve a INICIAR SESIÓN. |
| Sesión iniciada        | Va a `/games` y el menú muestra su nombre.                                                                                      |
| Error                  | Mensaje magenta sobre el botón. Conserva lo escrito y usa `role="alert"`.                                                       |

Mensajes de error:

| Causa                                       | Texto                                             |
| ------------------------------------------- | ------------------------------------------------- |
| Campo vacío                                 | `FALTAN CAMPOS OBLIGATORIOS`                      |
| Nombre no válido                            | `USUARIO: 3 A 10 LETRAS (A-Z), NÚMEROS O _`       |
| Correo no válido o de más de 120 caracteres | `CORREO ELECTRÓNICO NO VÁLIDO`                    |
| Contraseña corta                            | `LA CONTRASEÑA DEBE TENER AL MENOS 12 CARACTERES` |
| Contraseña larga                            | `LA CONTRASEÑA ES DEMASIADO LARGA`                |
| Nombre ocupado                              | `ESE NOMBRE YA ESTÁ OCUPADO`                      |
| Correo o contraseña incorrectos             | `CORREO O CONTRASEÑA INCORRECTOS`                 |
| Correo sin confirmar                        | `CONFIRMA TU CORREO ANTES DE ENTRAR`              |
| Demasiados intentos                         | `DEMASIADOS INTENTOS. ESPERA UN MOMENTO.`         |
| Enlace inválido o caducado                  | `EL ENLACE NO ES VÁLIDO O YA CADUCÓ`              |
| Cualquier otro fallo                        | `NO SE PUDO CONECTAR. INTÉNTALO DE NUEVO.`        |

Si el correo ya tiene una cuenta, se muestra la misma pantalla `REVISA TU CORREO`. Así nadie puede averiguar qué correos están registrados.

---

## Archivos

**Nuevos:**

- `supabase/migrations/<versión>_create_profiles.sql`: el SQL de arriba.
- `lib/supabase/client.ts`: conexión desde el navegador.
- `lib/supabase/server.ts`: conexión desde el servidor.
- `lib/supabase/proxy.ts`: renueva la sesión guardada en cookies.
- `lib/supabase/database.types.ts`: tipos generados desde la base de datos.
- `proxy.ts`: ejecuta la renovación en cada visita, salvo en archivos estáticos e imágenes.
- `lib/auth.ts`: reglas de validación y mensajes de error.
- `app/auth/confirm/route.ts`: recibe el enlace del correo.

**Modificados:**

- `components/user-provider.tsx`: lee la sesión real y el perfil.
- `components/auth-form.tsx`: formulario real, errores y botones desactivados.
- `components/nav.tsx`: hueco animado y cierre de sesión real.
- `components/game-player.tsx`: usa el nombre real aunque la sesión tarde en cargar.
- `app/login/page.tsx`: muestra el aviso de enlace inválido, dentro de `<Suspense>`.
- `app/globals.css`: solo si el hueco animado necesita una animación nueva.
- `package.json` y `package-lock.json`: añaden `@supabase/supabase-js` y `@supabase/ssr` (0.10.0 o superior).
- `README.md`: variables y ajustes del panel.

`components/hall-of-fame.tsx` no cambia: sigue leyendo `user.name` y sus marcas siguen siendo simuladas.

---

## Plan de implementación

1. **Preparar el panel (lo hace el usuario).** En Supabase, sección Authentication:
   - Activar la confirmación de correo.
   - Poner 12 como mínimo de contraseña.
   - Poner `http://localhost:3000` como Site URL.
   - En la plantilla «Confirm signup», usar `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` como enlace.
2. **Conectar.** Instalar los paquetes, añadir las dos variables a `.env.local` y crear `client.ts` y `server.ts`. Verificación: `npm run build` pasa.
3. **Crear la tabla.** Revisar las tablas existentes, aplicar el SQL por MCP y guardar el mismo SQL en el repo. El nombre del archivo usa la versión que devuelve `list_migrations`. Generar los tipos y revisar los avisos de seguridad. Verificación: `profiles` existe y no hay avisos sobre ella ni su función.
4. **Mantener la sesión.** Leer la guía de Proxy en `node_modules/next/dist/docs/`. Crear `proxy.ts` y `lib/supabase/proxy.ts` con `getClaims()`, aplicando también las cabeceras que entrega `setAll`. Verificación: todas las páginas cargan sin sesión.
5. **Confirmar el correo.** Crear `app/auth/confirm/route.ts`. Llama a `verifyOtp` con `token_hash` y `type: "email"`. Si funciona, redirige a `/games`; si no, a `/login?error=confirm`. Verificación: un enlace inventado muestra el aviso.
6. **Cambiar el login.** Crear `lib/auth.ts` y actualizar, en el mismo paso, `user-provider.tsx`, `auth-form.tsx`, `nav.tsx`, `game-player.tsx` y `app/login/page.tsx`. Usar `/frontend-design` para los estados nuevos. Verificación: crear cuenta, confirmar, entrar, recargar y salir.
7. **Documentar y revisar.** Actualizar `README.md`. Ejecutar `npm run lint` y `npm run build`.

---

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` terminan sin errores.
- [x] El archivo SQL del repo coincide con la migración aplicada en Supabase.
- [x] Supabase no muestra avisos de seguridad sobre `profiles` ni `handle_new_user`.
- [x] Crear una cuenta válida muestra `REVISA TU CORREO` y crea una fila en `profiles`.
- [x] El nombre `px_kai` se guarda como `PX_KAI`.
- [x] Los nombres `AB`, `NIÑO` y `PX KAI` muestran el error de usuario y no llaman a Supabase.
- [x] Una contraseña de 11 caracteres se rechaza al crear cuenta; una de 12 se acepta.
- [x] Supabase también rechaza una contraseña de 11 caracteres enviada sin pasar por el formulario.
- [x] Un nombre repetido muestra `ESE NOMBRE YA ESTÁ OCUPADO` y no crea otra cuenta.
- [x] Registrar un correo ya confirmado muestra `REVISA TU CORREO` y no crea otra cuenta.
- [x] Entrar sin confirmar el correo muestra `CONFIRMA TU CORREO ANTES DE ENTRAR`.
- [x] El enlace del correo inicia sesión y lleva a `/games`.
- [x] Un enlace inválido lleva a `/login` y muestra el aviso.
- [x] Una contraseña incorrecta muestra `CORREO O CONTRASEÑA INCORRECTOS`.
- [x] Durante el envío, el botón está desactivado y los campos no se pueden editar.
- [x] Al recargar, el jugador sigue conectado y nunca aparece `Iniciar Sesión` en el menú.
- [x] Con sesión, recargar `/games/caida/play` muestra el nombre del jugador en el HUD.
- [x] Pulsar el nombre cierra la sesión; al recargar sigue cerrada.
- [x] `JUGAR COMO INVITADO` cierra la sesión y lleva a `/games`.
- [x] Sin sesión se pueden abrir `/`, `/games`, `/games/caida/play`, `/hall-of-fame` y `/about`.
- [x] Google y GitHub aparecen desactivados con `PRONTO`.
- [x] Con la clave pública se puede leer `profiles`, pero no crear, cambiar ni borrar filas.
- [x] El navegador no contiene claves secretas: buscar claves completas (`sb_secret_` seguido de 10 o más letras, números, `_` o `-`) y `service_role` en `.next/static` no da resultados.
- [x] La consola no muestra errores ni avisos de hidratación.
- [x] `/login` no tiene scroll horizontal a 375 px.
- [x] `README.md` explica las variables y los ajustes del panel.

---

## Decisiones

- **Sí:** esta spec une conexión y login. Puntuaciones y catálogo van aparte para no hacerla demasiado grande.
- **Sí:** `@supabase/ssr` y cookies. Así el navegador y el servidor comparten la sesión.
- **Sí:** las acciones de entrar, registrarse y salir se hacen desde el navegador. La sesión del menú se actualiza sin pasos extra.
- **No:** Server Actions para el login. Habría que avisar al navegador de cada cambio de sesión.
- **Sí:** leer la sesión del menú en el navegador. Las páginas siguen siendo estáticas y cargan rápido.
- **Sí:** `proxy.ts`. En Next.js 16, `middleware.ts` está en desuso.
- **Sí:** `getClaims()` en el servidor. Comprueba que la sesión es auténtica; `getSession()` por sí solo no basta.
- **Sí:** correo y contraseña. Entrar con nombre exigiría una clave secreta en el servidor.
- **Sí:** confirmar el correo. Evita cuentas con correos ajenos.
- **Sí:** `token_hash` en el enlace. Funciona aunque se abra en otro dispositivo.
- **Sí:** nombre único de 3 a 10 caracteres (`A-Z`, `0-9`, `_`). Evita nombres repetidos o confusos en el ranking.
- **Sí:** 12 caracteres mínimos de contraseña. Se eligió más seguridad a cambio de algo de comodidad.
- **Sí:** la base de datos crea el perfil. No puede existir una cuenta sin nombre.
- **Sí:** proyecto remoto, SQL en el repo y cambios por MCP. No requiere Docker y deja historial.
- **No:** Google, GitHub ni recuperación de contraseña por ahora.

---

## Riesgos

| Riesgo                                                                             | Mitigación                                                                                                        |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| El correo de prueba de Supabase envía pocos mensajes y solo a miembros del equipo. | Probar con un correo del equipo. Antes de abrir al público, configurar un servicio de correo propio en otra spec. |
| Supabase no deja editar la plantilla del correo sin un servicio propio.            | Comprobarlo en el paso 1. Si ocurre, parar y acordar el cambio antes de seguir.                                   |
| Sin recuperar contraseña, quien la olvide no puede entrar.                         | Hacer esa función en una spec próxima, antes de abrir al público.                                                 |
| Una cuenta sin confirmar deja su nombre ocupado.                                   | Aceptado por ahora. Se puede borrar desde el panel.                                                               |
| Dos personas piden el mismo nombre a la vez.                                       | La base de datos acepta solo uno. Tras el fallo, la app vuelve a consultar el nombre y muestra que está ocupado.  |
| Los cambios por MCP van directo al proyecto remoto.                                | Revisar tablas antes y SQL guardado en el repo.                                                                   |
| Llamar a Supabase dentro del aviso de cambio de sesión puede bloquear la app.      | El aviso solo guarda el id. El perfil se lee después, en otro efecto.                                             |
| No se puede leer el perfil tras entrar.                                            | El menú muestra `JUGADOR`, la sesión sigue abierta y el error va a la consola.                                    |
| Faltan las variables o Supabase no responde.                                       | La app se usa como invitado y el login muestra el error general. `proxy.ts` deja pasar la visita.                 |
| El sitio se publica con Site URL en `localhost`.                                   | `README.md` indica cambiarla al publicar.                                                                         |

---

## Lo que **no** entra en esta spec

- Realtime y Edge Functions.
- Puntuaciones, rankings y catálogo en la base de datos.
- Google, GitHub y recuperación de contraseña.
- Edición de perfil y páginas privadas.
- Reenvío de confirmación y correo con dominio propio.
- Supabase local y tests automatizados.

Cada uno, si llega, va en su propia spec.
