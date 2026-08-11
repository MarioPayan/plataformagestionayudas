import { NextResponse } from "next/server";
import { signIn } from "@/lib/auth";
import { ValidationError, requireEmail } from "@/lib/payload";

export const dynamic = "force-dynamic";

/**
 * Registro / inicio de sesión con correo, disponible como alternativa a Google
 * para que nadie quede por fuera del seguimiento de su aporte.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const email = requireEmail(body.email);
    const name = String(body.name ?? "").trim().slice(0, 160) || null;

    await signIn({ email, name, provider: "email" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("POST /api/auth/email", error);
    return NextResponse.json({ error: "No pudimos iniciar sesión." }, { status: 500 });
  }
}
