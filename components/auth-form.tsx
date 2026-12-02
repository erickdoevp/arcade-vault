"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/button";
import { useUser } from "@/components/user-provider";
import {
  AUTH_ERRORS,
  authErrorMessage,
  validateSignIn,
  validateSignUp,
  type SignInInput,
  type SignUpInput,
} from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";

const FIELD = "mb-3 flex flex-col gap-1.5";
const LABEL = "font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint";
const INPUT =
  "h-11 border border-line bg-bg px-3 font-mono outline-0 [transition:border-color_140ms,box-shadow_140ms] focus:border-cyan focus:shadow-[0_0_12px_rgba(0,245,255,0.35)]";
const TAB = "cursor-pointer border-0 p-3 font-pixel text-[9px] tracking-[0.14em]";
const TAB_ON = "bg-[rgba(0,245,255,0.08)] text-cyan [text-shadow:0_0_6px_rgba(0,245,255,0.5)]";
const TAB_OFF = "bg-transparent text-ink-dim";
const SOCIAL = "flex-col px-3! text-[9px]! opacity-60 pointer-events-none";

/** Entra con correo y contraseña. Devuelve el error para el jugador, o null. */
async function signIn(raw: SignInInput): Promise<string | null> {
  const input = validateSignIn(raw);
  if (!input.ok) return input.detail;

  const supabase = createClient();
  if (!supabase) return AUTH_ERRORS.generic;

  const { error } = await supabase.auth.signInWithPassword(input.data);
  return error ? authErrorMessage(error) : null;
}

/** Crea la cuenta. Devuelve el error para el jugador, o null. */
async function signUp(raw: SignUpInput): Promise<string | null> {
  const input = validateSignUp(raw);
  if (!input.ok) return input.detail;

  const supabase = createClient();
  if (!supabase) return AUTH_ERRORS.generic;

  const { username, email, password } = input.data;
  const isTaken = async () => {
    const { data, error } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle();
    if (error) throw error;
    return data !== null;
  };

  if (await isTaken()) return AUTH_ERRORS.usernameTaken;

  const { error } = await supabase.auth.signUp({ email, password, options: { data: { username } } });
  if (!error) return null;
  // Misma respuesta que una cuenta nueva: no revela qué correos están registrados.
  if (error.code === "user_already_exists" || error.code === "email_exists") return null;
  // Otra persona pudo quedarse con el nombre justo antes.
  const detail = authErrorMessage(error);
  if (detail === AUTH_ERRORS.generic && (await isTaken())) return AUTH_ERRORS.usernameTaken;
  return detail;
}

export function AuthForm({ notice }: { notice?: ReactNode }) {
  const router = useRouter();
  const { logout } = useUser();
  const [tab, setTab] = useState<"in" | "up">("in");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // El aviso del enlace inválido se va con la primera acción del jugador.
  const [showNotice, setShowNotice] = useState(true);

  const changeTab = (next: "in" | "up") => {
    setTab(next);
    setError(null);
    setShowNotice(false);
    setSent(false);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    setError(null);
    setShowNotice(false);
    setPending(true);

    try {
      const failure =
        tab === "in"
          ? await signIn({ email, password: pass })
          : await signUp({ username, email, password: pass });

      if (failure) {
        setError(failure);
      } else if (tab === "in") {
        // Next puede conservar esta pantalla oculta: la contraseña no se queda en ella.
        setPass("");
        router.push("/games");
      } else {
        setPass("");
        setSent(true);
      }
    } catch (err) {
      console.error("No se pudo conectar con Supabase:", err);
      setError(AUTH_ERRORS.generic);
    } finally {
      setPending(false);
    }
  };

  const playAsGuest = async () => {
    setPending(true);
    await logout();
    setPass("");
    setPending(false);
    router.push("/games");
  };

  return (
    <div className="fade-in flex items-center justify-center px-5 py-[60px]">
      <div className="relative w-[min(440px,100%)] border border-line bg-bg-2 p-7 shadow-[0_0_30px_rgba(0,245,255,0.18)] before:pointer-events-none before:absolute before:inset-1 before:border before:border-dashed before:border-[rgba(0,245,255,0.18)] before:content-['']">
        <div className="mb-[18px] text-center">
          <div className="mx-auto mb-3 size-14 border border-white/18 [background-blend-mode:screen] bg-[linear-gradient(45deg,var(--magenta)_0_50%,transparent_50%),linear-gradient(-45deg,var(--cyan)_0_50%,transparent_50%)] shadow-[0_0_16px_rgba(0,245,255,0.55),inset_0_0_8px_rgba(255,0,110,0.5)]" />
          <h2 className="neon-cyan mx-0 mb-0 mt-1 font-pixel text-[16px] tracking-[0.1em]">ARCADE VAULT</h2>
          <div className="mono mt-1.5 text-[11px] tracking-[0.16em] text-ink-faint">ACCESO AL SISTEMA · v2.6</div>
        </div>

        {sent ? (
          <div role="status" className="slide-in my-[18px] border border-green px-4 py-6 text-center">
            <h3 className="m-0 font-pixel text-[13px] leading-normal tracking-[0.1em] text-green [text-shadow:0_0_6px_rgba(0,255,136,0.45)]">
              REVISA TU CORREO
            </h3>
            <p className="mono mx-0 mb-5 mt-3 text-[12px] leading-relaxed text-ink-dim">
              TE ENVIAMOS UN ENLACE PARA ACTIVAR TU CUENTA
            </p>
            <Button className="w-full" onClick={() => changeTab("in")}>
              INICIAR SESIÓN
            </Button>
          </div>
        ) : (
          <>
            <div className="my-[18px] grid grid-cols-2 border border-line">
              <button
                type="button"
                disabled={pending}
                className={`${TAB} ${tab === "in" ? TAB_ON : TAB_OFF}`}
                onClick={() => changeTab("in")}
              >
                INICIAR SESIÓN
              </button>
              <button
                type="button"
                disabled={pending}
                className={`${TAB} ${tab === "up" ? TAB_ON : TAB_OFF}`}
                onClick={() => changeTab("up")}
              >
                CREAR CUENTA
              </button>
            </div>

            {/* noValidate: los mensajes son los nuestros, no los del navegador. */}
            <form onSubmit={submit} noValidate>
              {tab === "up" && (
                <div className={`${FIELD} slide-in`}>
                  <label htmlFor="auth-user" className={LABEL}>
                    Usuario
                  </label>
                  <input
                    id="auth-user"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    readOnly={pending}
                    autoComplete="username"
                    placeholder="px_kai"
                    className={INPUT}
                  />
                </div>
              )}
              <div className={FIELD}>
                <label htmlFor="auth-email" className={LABEL}>
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  readOnly={pending}
                  autoComplete="email"
                  placeholder="jugador@vault.gg"
                  className={INPUT}
                />
              </div>
              <div className={FIELD}>
                <label htmlFor="auth-pass" className={LABEL}>
                  Contraseña
                </label>
                <input
                  id="auth-pass"
                  type="password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  readOnly={pending}
                  autoComplete={tab === "in" ? "current-password" : "new-password"}
                  placeholder="••••••••"
                  className={INPUT}
                />
              </div>

              {error ? (
                <p role="alert" className="mono mx-0 mb-0 mt-3 text-[12px] leading-normal text-magenta">
                  {error}
                </p>
              ) : (
                showNotice && notice
              )}

              <Button type="submit" size="lg" className="mt-2 w-full disabled:cursor-wait" disabled={pending}>
                {pending ? "CONECTANDO…" : tab === "in" ? "ENTRAR AL VAULT" : "CREAR Y JUGAR"}
              </Button>
            </form>
          </>
        )}

        <Button variant="ghost" className="mt-2.5 w-full" onClick={playAsGuest} disabled={pending}>
          JUGAR COMO INVITADO
        </Button>

        <div className="my-4 flex items-center gap-3 font-pixel text-[8px] tracking-[0.16em] text-ink-faint before:h-px before:flex-1 before:bg-line before:content-[''] after:h-px after:flex-1 after:bg-line after:content-['']">
          O CONTINÚA CON
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="ghost" className={SOCIAL} disabled>
            <span className="whitespace-pre">◆  GOOGLE</span>
            <span className="text-[8px] text-yellow">PRONTO</span>
          </Button>
          <Button variant="ghost" className={SOCIAL} disabled>
            <span className="whitespace-pre">▣  GITHUB</span>
            <span className="text-[8px] text-yellow">PRONTO</span>
          </Button>
        </div>

        <div className="mt-[18px] text-center text-[11px] tracking-[0.1em] text-ink-faint">
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}
