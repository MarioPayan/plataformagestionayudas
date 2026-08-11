import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="text-center">
        <p className="inline-block rounded-full bg-brand-yellow/25 px-3 py-1 text-xs font-bold tracking-wide text-brand-dark uppercase">
          Iniciativa ciudadana
        </p>
        <h1 className="mt-4 text-3xl leading-tight font-extrabold text-brand-dark sm:text-5xl">
          Plataforma para la Gestión de Ayudas
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-muted sm:text-lg">
          Conectamos a quienes necesitan ayuda con quienes quieren ayudar, después del terremoto
          del 10 de agosto. Cada punto en el mapa muestra qué se necesita, qué se ha comprometido
          y qué ya se entregó.
        </p>
      </section>

      <section className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 sm:gap-6">
        <Link
          href="/necesito-ayuda"
          className="card flex flex-col gap-3 border-2 border-brand-red/25 p-6 no-underline transition hover:-translate-y-0.5 hover:border-brand-red hover:shadow-lg sm:p-8"
        >
          <span aria-hidden className="text-4xl">
            🆘
          </span>
          <span className="text-2xl font-extrabold text-brand-red">Necesito ayuda</span>
          <span className="text-sm text-muted sm:text-base">
            Marca en el mapa el lugar afectado y cuéntanos qué artículos o qué monto se necesita.
          </span>
        </Link>

        <Link
          href="/quiero-ayudar"
          className="card flex flex-col gap-3 border-2 border-brand-green/25 p-6 no-underline transition hover:-translate-y-0.5 hover:border-brand-green hover:shadow-lg sm:p-8"
        >
          <span aria-hidden className="text-4xl">
            💚
          </span>
          <span className="text-2xl font-extrabold text-brand-green">Quiero ayudar</span>
          <span className="text-sm text-muted sm:text-base">
            Elige un lugar que necesita ayuda, comprométete con un aporte y haz seguimiento hasta
            entregarlo.
          </span>
        </Link>
      </section>

      <section className="mt-10 grid gap-3 text-sm text-muted sm:grid-cols-3">
        {[
          { icon: "📍", title: "1. Ubica", text: "Todo se organiza alrededor de puntos concretos en el mapa." },
          { icon: "📦", title: "2. Prioriza", text: "Se ve en tiempo real lo pendiente para no duplicar esfuerzos." },
          { icon: "✅", title: "3. Confirma", text: "Quien aporta actualiza el estado cuando la ayuda se entrega." },
        ].map((step) => (
          <div key={step.title} className="card p-4">
            <p className="text-2xl" aria-hidden>
              {step.icon}
            </p>
            <p className="mt-1 font-bold text-brand-dark">{step.title}</p>
            <p className="mt-1">{step.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
