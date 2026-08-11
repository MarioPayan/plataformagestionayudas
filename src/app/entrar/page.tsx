import Link from "next/link";
import { redirect } from "next/navigation";
import RegisterPanel from "@/components/RegisterPanel";
import { getSessionUser, googleConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Entrar · Plataforma para la Gestión de Ayudas",
};

const ERRORS: Record<string, string> = {
  google:
    "El inicio de sesión con Google no está configurado en este momento. Puedes entrar con tu correo.",
  estado: "La sesión con Google expiró. Intenta de nuevo.",
  token: "Google no confirmó tu identidad. Intenta de nuevo.",
  perfil: "No pudimos leer tu perfil de Google. Intenta con tu correo.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const user = await getSessionUser();
  const { error, next } = await searchParams;
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/perfil";

  if (user) redirect(target);

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-10 sm:px-6">
      <Link href="/" className="text-sm font-semibold text-brand-blue hover:underline">
        ← Volver al inicio
      </Link>
      <h1 className="mt-2 mb-5 text-2xl font-extrabold text-brand-dark">Entra a tu cuenta</h1>

      {error && ERRORS[error] && (
        <p className="mb-4 rounded-lg border border-brand-yellow/60 bg-brand-yellow/15 px-3 py-2 text-sm text-brand-dark">
          {ERRORS[error]}
        </p>
      )}

      <RegisterPanel
        next={target}
        title="Inicia sesión o regístrate"
        subtitle="Lo necesitas solo para hacerle seguimiento al estado de tus aportes."
      />

      {!googleConfigured() && (
        <p className="mt-4 text-xs text-muted">
          Nota para quien administra la plataforma: configura GOOGLE_CLIENT_ID y
          GOOGLE_CLIENT_SECRET para habilitar el ingreso con Google.
        </p>
      )}
    </div>
  );
}
