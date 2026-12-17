import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE, getAuthContext, OAUTH_STATE_COOKIE, signUserToken, type AuthUser } from "@/lib/server/auth";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  const store = await cookies();
  const rawState = store.get(OAUTH_STATE_COOKIE)?.value;

  let nextPath = "/my";
  let validState = false;
  if (rawState && stateParam) {
    try {
      const parsed = JSON.parse(rawState) as { nonce?: string; next?: string };
      validState = Boolean(parsed.nonce && parsed.nonce === stateParam);
      if (parsed.next && parsed.next.startsWith("/") && !parsed.next.startsWith("//")) nextPath = parsed.next;
    } catch {
      validState = false;
    }
  }

  if (!code || !validState) {
    return NextResponse.redirect(new URL("/?auth_error=invalid_state", url.origin));
  }

  const { secret, googleClientId, googleClientSecret, db } = await getAuthContext();
  if (!secret || !googleClientId || !googleClientSecret) {
    return NextResponse.redirect(new URL("/?auth_error=not_configured", url.origin));
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: googleClientId,
      client_secret: googleClientSecret,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    return NextResponse.redirect(new URL("/?auth_error=token_exchange", url.origin));
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    return NextResponse.redirect(new URL("/?auth_error=missing_token", url.origin));
  }

  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokenJson.access_token}` },
  });
  if (!infoRes.ok) {
    return NextResponse.redirect(new URL("/?auth_error=userinfo", url.origin));
  }
  const info = (await infoRes.json()) as { sub?: string; email?: string; name?: string; picture?: string };
  if (!info.sub || !info.email) {
    return NextResponse.redirect(new URL("/?auth_error=invalid_profile", url.origin));
  }

  const user: AuthUser = {
    id: info.sub,
    email: info.email,
    name: info.name,
    avatarUrl: info.picture,
  };

  if (db) {
    const now = Date.now();
    await db
      .prepare(
        `INSERT INTO users (id, email, name, avatar_url, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?5)
         ON CONFLICT(id) DO UPDATE SET email = excluded.email, name = excluded.name, avatar_url = excluded.avatar_url, updated_at = excluded.updated_at`,
      )
      .bind(user.id, user.email, user.name ?? null, user.avatarUrl ?? null, now)
      .run();
  }

  const token = await signUserToken(user, secret);
  const res = NextResponse.redirect(new URL(nextPath, url.origin));
  res.cookies.delete(OAUTH_STATE_COOKIE);
  res.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: url.protocol === "https:",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
  return res;
}
