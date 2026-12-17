import { NextResponse } from "next/server";
import { getAuthContext, OAUTH_STATE_COOKIE } from "@/lib/server/auth";

export async function GET(req: Request) {
  const { googleClientId } = await getAuthContext();
  if (!googleClientId) {
    return NextResponse.json({ error: "Chưa cấu hình GOOGLE_CLIENT_ID" }, { status: 503 });
  }

  const url = new URL(req.url);
  const returnTo = url.searchParams.get("next");
  const safeNext = returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/my";

  const stateBytes = crypto.getRandomValues(new Uint8Array(16));
  const nonce = Array.from(stateBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const state = JSON.stringify({ nonce, next: safeNext });

  const redirectUri = `${url.origin}/api/auth/google/callback`;
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", googleClientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("prompt", "select_account");
  authUrl.searchParams.set("state", nonce);

  const res = NextResponse.redirect(authUrl);
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/",
    maxAge: 600,
  });
  return res;
}
