"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/button";

/** Aviso de fallo con reintento. Sin `onRetry`, vuelve a pedir la página al servidor. */
export function LoadError({ onRetry }: { onRetry?: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const retry = () => {
    if (onRetry) onRetry();
    else startTransition(() => router.refresh());
  };

  return (
    <div className="flex flex-col items-center gap-5 px-4 py-12 text-center">
      <p role="alert" className="pixel m-0 text-[12px] leading-[1.8] text-magenta">
        NO SE PUDO CARGAR
      </p>
      <Button onClick={retry} disabled={pending} className="disabled:cursor-wait disabled:opacity-50">
        REINTENTAR
      </Button>
    </div>
  );
}
