import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "pga_session";
export const CLAIM_COOKIE = "pga_claims";
const SESSION_DAYS = 30;

export function randomToken(): string {
  return randomBytes(32).toString("hex");
}

export function googleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
};

/** Usuario autenticado a partir de la cookie de sesión, o null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    image: session.user.image,
  };
}

/** Crea (o reutiliza) el usuario, abre sesión y asocia los aportes pendientes. */
export async function signIn(profile: {
  email: string;
  name?: string | null;
  image?: string | null;
  provider: "google" | "email";
}) {
  const email = profile.email.trim().toLowerCase();

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: profile.name ?? undefined,
      image: profile.image ?? undefined,
    },
    create: {
      email,
      name: profile.name ?? null,
      image: profile.image ?? null,
      provider: profile.provider,
    },
  });

  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { token, userId: user.id, expiresAt } });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  await claimPendingContributions(user.id);

  return user;
}

export async function signOut() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { token } });
  }
  store.delete(SESSION_COOKIE);
}

/** Guarda el token de un aporte anónimo para asociarlo al iniciar sesión. */
export async function rememberClaimToken(claimToken: string) {
  const store = await cookies();
  const current = store.get(CLAIM_COOKIE)?.value;
  const tokens = current ? current.split(",").filter(Boolean) : [];
  if (!tokens.includes(claimToken)) tokens.push(claimToken);

  store.set(CLAIM_COOKIE, tokens.slice(-20).join(","), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/** Asocia al usuario los aportes que registró antes de autenticarse. */
export async function claimPendingContributions(userId: string) {
  const store = await cookies();
  const raw = store.get(CLAIM_COOKIE)?.value;
  if (!raw) return;

  const tokens = raw.split(",").filter(Boolean);
  if (tokens.length > 0) {
    await prisma.contribution.updateMany({
      where: { claimToken: { in: tokens }, userId: null },
      data: { userId },
    });
  }
  store.delete(CLAIM_COOKIE);
}

export function appBaseUrl(): string {
  return (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
