import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { AUTH_ERRORS } from "@/lib/auth";

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthForm
      notice={
        <Suspense fallback={null}>
          <ConfirmNotice searchParams={searchParams} />
        </Suspense>
      }
    />
  );
}

/** Aviso que deja `/auth/confirm` cuando el enlace del correo no sirve. */
async function ConfirmNotice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "confirm") return null;

  return (
    <p role="alert" className="mono mx-0 mb-0 mt-3 text-[12px] leading-normal text-magenta">
      {AUTH_ERRORS.link}
    </p>
  );
}
