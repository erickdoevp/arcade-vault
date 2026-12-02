## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```

## Variables de entorno

El formulario de contacto de `/about` envía un correo al equipo con [Resend](https://resend.com). Crea un archivo `.env.local` en la raíz (ya está ignorado por `.gitignore`) con estas variables. Las de Resend son solo de servidor: nunca les pongas el prefijo `NEXT_PUBLIC_`.

| Variable | Obligatoria | Ejemplo |
| --- | --- | --- |
| `RESEND_API_KEY` | Sí | `re_xxxxxxxx` |
| `CONTACT_TO_EMAIL` | Sí | correo del equipo |
| `CONTACT_FROM_EMAIL` | No | `Arcade Vault <onboarding@resend.dev>` (valor por defecto) |

```bash
RESEND_API_KEY=re_xxxxxxxx
CONTACT_TO_EMAIL=equipo@ejemplo.com
# CONTACT_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>"
```

> **Aviso:** con el remitente por defecto `onboarding@resend.dev`, Resend solo entrega correos a la dirección dueña de la cuenta de Resend. Si `CONTACT_TO_EMAIL` es otra dirección, el envío falla. Para producción, verifica un dominio propio en Resend y fija `CONTACT_FROM_EMAIL` con una dirección de ese dominio.

Si falta `RESEND_API_KEY` o `CONTACT_TO_EMAIL`, el formulario muestra un error genérico y el motivo queda registrado en el log del servidor.

### Supabase

El login, el catálogo de juegos y las puntuaciones usan [Supabase](https://supabase.com). Añade estas variables a `.env.local`:

| Variable | Obligatoria | Valor |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | Clave pública `sb_publishable_…` |

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

Estas dos claves pueden verse en el navegador: los permisos de la base de datos protegen los datos. **No uses ninguna clave secreta de Supabase.**

Si faltan las variables o Supabase no responde:

- `npm run build` falla, porque lee los juegos al compilar.
- Con la web en marcha, si no hay una copia del catálogo en caché, sale `NO SE PUDO CARGAR` y un botón para reintentar. No se puede abrir ningún juego.
- El login, los rankings y el guardado de puntuaciones muestran un error.

## Ajustes del panel de Supabase

En la sección Authentication:

1. Activa la confirmación de correo.
2. Pon 12 como mínimo de contraseña.
3. Pon `http://localhost:3000` como Site URL. **Al publicar el sitio, cámbiala por su dirección real.** Si no, los enlaces del correo llevarán a `localhost`.
4. En la plantilla «Confirm signup», usa este enlace:

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
   ```

> **Aviso:** el correo de prueba de Supabase envía pocos mensajes y solo a miembros del equipo. Antes de abrir al público, configura un servicio de correo propio.

## Base de datos

Todo se crea con el SQL de `supabase/migrations/`, en orden:

| Nombre | Qué guarda o calcula |
| --- | --- |
| `profiles` | El nombre de cada jugador |
| `games` | El catálogo de juegos |
| `scores` | Cada puntuación enviada |
| `leaderboard` (vista) | La mejor marca de cada jugador y su puesto |
| `game_stats` (vista) | La mejor marca y el total de marcas de cada juego |

- Solo se guardan puntuaciones en los juegos con `scores_enabled = true`, hasta su `max_score`.
- Cada jugador debe esperar 10 segundos entre dos envíos.
- Un cambio en `games` tarda cerca de una hora en verse en la web.
- Un juego nuevo también necesita su portada y su código. Añádelo mediante una spec.

## Hola mundo