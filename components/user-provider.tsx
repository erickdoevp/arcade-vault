"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type User = { id: string; name: string } | null;

type UserContextValue = {
  user: User;
  loading: boolean;
  logout: () => Promise<void>;
};

/** Nombre que se muestra si hay sesión pero no se pudo leer el perfil. */
const FALLBACK_NAME = "JUGADOR";

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  // undefined: aún no se sabe si hay sesión. null: no la hay.
  const [userId, setUserId] = useState<string | null | undefined>(isSupabaseConfigured ? undefined : null);
  const [profile, setProfile] = useState<User>(null);

  // Este aviso solo guarda el id: llamar a Supabase aquí dentro puede bloquear la app.
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    let cancelled = false;
    const loadProfile = async () => {
      let name = FALLBACK_NAME;
      try {
        const { data, error } = await supabase.from("profiles").select("username").eq("id", userId).single();
        if (error) throw error;
        name = data.username;
      } catch (error) {
        console.error("No se pudo leer el perfil:", error);
      }
      if (!cancelled) setProfile({ id: userId, name });
    };
    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Un perfil de otra cuenta (cambio de sesión) no cuenta.
  const user = userId && profile?.id === userId ? profile : null;
  const loading = userId === undefined || (userId !== null && user === null);

  const logout = async () => {
    try {
      const result = await createClient()?.auth.signOut({ scope: "local" });
      if (result?.error) throw result.error;
    } catch (error) {
      console.error("No se pudo cerrar la sesión:", error);
    }
  };

  return <UserContext value={{ user, loading, logout }}>{children}</UserContext>;
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser must be used inside <UserProvider>");
  return ctx;
}
