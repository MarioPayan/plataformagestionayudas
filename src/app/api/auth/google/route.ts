import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { appBaseUrl, googleConfigured, randomToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const OAUTH_STATE_COOKIE = "pga_oauth_state";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/perfil";
  return value;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));

  if (!googleConfigured()) {
    return NextResponse.redirect(new URL(`/entrar?error=google&next=${encodeURIComponent(next)}`, url.origin));
  }

  const state = randomToken();
  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, `${state}|${next}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
  authUrl.searchParams.set("redirect_uri", `${appBaseUrl()}/api/auth/google/callback`);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  return NextResponse.redirect(authUrl.toString());
}
