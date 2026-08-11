import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Plataforma para la Gestión de Ayudas",
  description:
    "Iniciativa ciudadana para gestionar estratégicamente las ayudas a los lugares afectados por el terremoto del 10 de agosto en Colombia.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#183654",
};

/** Formulario para recoger retroalimentación sobre la plataforma. */
const FEEDBACK_FORM_URL = "https://forms.gle/QkHC9Qb1UeogDfT66";

/**
 * Oculta el botón "Entrar" del encabezado. Se apagó antes del lanzamiento
 * porque invitaba a crear una cuenta sin explicar para qué sirve, y las
 * cuentas todavía no aportan nada a quien solo quiere ver el mapa.
 *
 * Ponlo en `true` para volver a mostrarlo. Quien ya tenga sesión abierta
 * sigue viendo "Mi perfil" en cualquier caso, y /entrar sigue existiendo
 * para el flujo de seguimiento de aportes.
 */
const MOSTRAR_BOTON_ENTRAR = false;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  return (
    <html lang="es" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="bg-brand-dark text-white">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 no-underline">
              <span
                aria-hidden
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-yellow text-lg text-brand-dark"
              >
                🤝
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-bold sm:text-base">
                  Plataforma para la Gestión de Ayudas
                </span>
                <span className="block text-[11px] text-white/70 sm:text-xs">
                  Terremoto del 10 de agosto · Colombia
                </span>
              </span>
            </Link>

            <nav className="ml-auto flex items-center gap-3 text-sm">
              {/* En móvil se ocultaba para dejarle el espacio a "Entrar". Con el
                  botón apagado sería el único enlace del encabezado, así que se
                  muestra siempre. */}
              <Link
                href="/quiero-ayudar"
                className={`text-white/85 hover:text-white ${
                  MOSTRAR_BOTON_ENTRAR ? "hidden sm:block" : "block"
                }`}
              >
                Ver el mapa
              </Link>
              {user ? (
                <Link
                  href="/perfil"
                  className="rounded-full bg-white/12 px-3 py-1.5 font-semibold text-white hover:bg-white/20"
                >
                  Mi perfil
                </Link>
              ) : MOSTRAR_BOTON_ENTRAR ? (
                <Link
                  href="/entrar"
                  className="rounded-full bg-white/12 px-3 py-1.5 font-semibold text-white hover:bg-white/20"
                >
                  Entrar
                </Link>
              ) : null}
            </nav>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="mt-10 bg-brand-dark text-white">
          <div className="mx-auto w-full max-w-6xl space-y-3 px-4 py-7 sm:px-6">
            <p className="text-sm sm:text-base">
              ¿Tienes ideas para mejorar? Cuéntanos en{" "}
              <a
                href={FEEDBACK_FORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-brand-yellow underline decoration-2 underline-offset-2 hover:text-white"
              >
                este formulario
              </a>
              .
            </p>
            <p className="max-w-2xl text-sm font-semibold text-brand-yellow sm:text-base">
              Cuando la tierra se mueve, Colombia se une: ninguna mano que ayuda es pequeña y
              ningún pueblo queda solo.
            </p>
            <p className="text-xs text-white/60">
              Iniciativa ciudadana sin ánimo de lucro. La información publicada la aportan las
              comunidades afectadas y quienes deciden ayudar.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
