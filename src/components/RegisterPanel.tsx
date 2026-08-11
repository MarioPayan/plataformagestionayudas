"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  next?: string;
  title?: string;
  subtitle?: string;
};

/**
 * Registro / inicio de sesión para hacerle seguimiento al aporte.
 * Google es la vía principal; el correo queda como alternativa.
 */
export default function RegisterPanel({
  next = "/perfil",
  title = "Regístrate para hacerle seguimiento a tu aporte",
  subtitle = "Con tu cuenta podrás marcar cuándo entregaste la ayuda.",
}: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitEmail = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "No pudimos iniciar sesión.");
      router.push(next);
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Ocurrió un error.");
      setLoading(false);
    }
  };

  return (
    <div className="card p-5">
      <h3 className="text-lg font-extrabold text-brand-dark">{title}</h3>
      <p className="mt-1 text-sm text-muted">{subtitle}</p>

      <a
        href={`/api/auth/google?next=${encodeURIComponent(next)}`}
        className="btn btn-ghost mt-4 w-full !border-line"
      >
        <span aria-hidden className="text-lg">
          🔵
        </span>
        Continuar con Google
      </a>

      <div className="my-4 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />o con tu correo<span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={submitEmail} className="space-y-3">
        <div>
          <label className="field-label" htmlFor="reg-nombre">
            Nombre <span className="font-normal text-muted">(opcional)</span>
          </label>
          <input
            id="reg-nombre"
            className="field"
            type="text"
            maxLength={160}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="reg-correo">
            Correo electrónico
          </label>
          <input
            id="reg-correo"
            className="field"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        {error && <p className="text-sm text-brand-red">{error}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? "Entrando…" : "Entrar y ver mi aporte"}
        </button>
      </form>
    </div>
  );
}
