import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { appBaseUrl, googleConfigured, signIn } from "@/lib/auth";
import { OAUTH_STATE_COOKIE } from "../route";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const store = await cookies();
  const raw = store.get(OAUTH_STATE_COOKIE)?.value ?? "";
  store.delete(OAUTH_STATE_COOKIE);

  const [expectedState, storedNext = "/perfil"] = raw.split("|");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/entrar?error=${reason}`, url.origin));

  if (!googleConfigured()) return fail("google");
  if (!code || !state || !expectedState || state !== expectedState) return fail("estado");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: `${appBaseUrl()}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) return fail("token");
    const tokens = (await tokenResponse.json()) as { access_token?: string };
    if (!tokens.access_token) return fail("token");

    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileResponse.ok) return fail("perfil");

    const profile = (await profileResponse.json()) as {
      email?: string;
      name?: string;
      picture?: string;
    };
    if (!profile.email) return fail("perfil");

    await signIn({
      email: profile.email,
      name: profile.name ?? null,
      image: profile.picture ?? null,
      provider: "google",
    });

    return NextResponse.redirect(new URL(storedNext, url.origin));
  } catch (error) {
    console.error("Google OAuth callback", error);
    return fail("google");
  }
}
