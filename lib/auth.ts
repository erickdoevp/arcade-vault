export const AUTH_LIMITS = {
  username: 10,
  email: 120,
  passwordMin: 12,
  passwordMaxBytes: 72,
} as const;

export const USERNAME_REGEX = /^[A-Z0-9_]{3,10}$/;

export type SignUpInput = { username: string; email: string; password: string };
export type SignInInput = { email: string; password: string };

export const AUTH_ERRORS = {
  missing: 'FALTAN CAMPOS OBLIGATORIOS',
  username: 'USUARIO: 3 A 10 LETRAS (A-Z), NÚMEROS O _',
  email: 'CORREO ELECTRÓNICO NO VÁLIDO',
  passwordShort: 'LA CONTRASEÑA DEBE TENER AL MENOS 12 CARACTERES',
  passwordLong: 'LA CONTRASEÑA ES DEMASIADO LARGA',
  usernameTaken: 'ESE NOMBRE YA ESTÁ OCUPADO',
  credentials: 'CORREO O CONTRASEÑA INCORRECTOS',
  unconfirmed: 'CONFIRMA TU CORREO ANTES DE ENTRAR',
  rateLimit: 'DEMASIADOS INTENTOS. ESPERA UN MOMENTO.',
  link: 'EL ENLACE NO ES VÁLIDO O YA CADUCÓ',
  generic: 'NO SE PUDO CONECTAR. INTÉNTALO DE NUEVO.',
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email: string) {
  return email.length <= AUTH_LIMITS.email && EMAIL_RE.test(email);
}

/** Limpia y valida el registro. Devuelve los datos o el primer error en español. */
export function validateSignUp(
  raw: SignUpInput,
): { ok: true; data: SignUpInput } | { ok: false; detail: string } {
  const data: SignUpInput = {
    username: raw.username.trim().toUpperCase(),
    email: raw.email.trim(),
    password: raw.password,
  };

  if (!data.username || !data.email || !data.password) {
    return { ok: false, detail: AUTH_ERRORS.missing };
  }
  if (!USERNAME_REGEX.test(data.username)) {
    return { ok: false, detail: AUTH_ERRORS.username };
  }
  if (!isValidEmail(data.email)) {
    return { ok: false, detail: AUTH_ERRORS.email };
  }
  if (data.password.length < AUTH_LIMITS.passwordMin) {
    return { ok: false, detail: AUTH_ERRORS.passwordShort };
  }
  // En bytes: las letras con tilde ocupan más de uno.
  if (
    new TextEncoder().encode(data.password).length >
    AUTH_LIMITS.passwordMaxBytes
  ) {
    return { ok: false, detail: AUTH_ERRORS.passwordLong };
  }

  return { ok: true, data };
}

/** Limpia y valida el inicio de sesión. */
export function validateSignIn(
  raw: SignInInput,
): { ok: true; data: SignInInput } | { ok: false; detail: string } {
  const data: SignInInput = { email: raw.email.trim(), password: raw.password };

  if (!data.email || !data.password) {
    return { ok: false, detail: AUTH_ERRORS.missing };
  }
  if (!isValidEmail(data.email)) {
    return { ok: false, detail: AUTH_ERRORS.email };
  }

  return { ok: true, data };
}

/** Traduce un error de Supabase Auth al mensaje que ve el jugador. */
export function authErrorMessage(error: { code?: string; status?: number }) {
  if (error.status === 429) return AUTH_ERRORS.rateLimit;

  switch (error.code) {
    case 'invalid_credentials':
      return AUTH_ERRORS.credentials;
    case 'email_not_confirmed':
      return AUTH_ERRORS.unconfirmed;
    case 'email_address_invalid':
      return AUTH_ERRORS.email;
    case 'weak_password':
      return AUTH_ERRORS.passwordShort;
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return AUTH_ERRORS.rateLimit;
    default:
      return AUTH_ERRORS.generic;
  }
}
