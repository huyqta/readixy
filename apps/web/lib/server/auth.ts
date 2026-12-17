import { cookies } from "next/headers";

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
}

export const AUTH_COOKIE = "rx_u";
export const OAUTH_STATE_COOKIE = "rx_oauth_state";
const AUTH_TTL_S = 30 * 24 * 3600;
const DEV_SECRET = "readixy-dev-auth-secret-do-not-use-in-prod";

const enc = new TextEncoder();
const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const fromB64url = (s: string) => {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function getAuthEnv() {
  let env: Record<string, unknown> = {};
  if (process.env.CONTENT_SOURCE === "cloudflare") {
    try {
      const { getCloudflareContext } = await import("@opennextjs/cloudflare");
      env = (await getCloudflareContext({ async: true })).env as unknown as Record<string, unknown>;
    } catch {
      // Fallback to process.env outside Cloudflare runtime
    }
  }
  const str = (k: string) => (typeof env[k] === "string" && env[k] ? (env[k] as string) : process.env[k]);
  const secret = str("AUTH_SECRET") || str("READER_SESSION_SECRET") || (process.env.NODE_ENV !== "production" ? DEV_SECRET : "");
  return {
    secret,
    googleClientId: str("GOOGLE_CLIENT_ID"),
    googleClientSecret: str("GOOGLE_CLIENT_SECRET"),
    db: env.CATALOG_DB as
      | {
          prepare(sql: string): {
            bind(...v: unknown[]): {
              all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
              first<T = Record<string, unknown>>(): Promise<T | null>;
              run(): Promise<unknown>;
            };
          };
        }
      | undefined,
  };
}

async function hmacKey(secret: string) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signUserToken(user: AuthUser, secret: string, nowS = Math.floor(Date.now() / 1000)): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ ...user, exp: nowS + AUTH_TTL_S })));
  const sig = b64url(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(payload)));
  return `${payload}.${sig}`;
}

export async function verifyUserToken(token: string, secret: string, nowS = Math.floor(Date.now() / 1000)): Promise<AuthUser | null> {
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !secret) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromB64url(sig), enc.encode(payload));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as AuthUser & { exp?: number };
    if (!data.id || !data.email || (data.exp ?? 0) < nowS) return null;
    return { id: data.id, email: data.email, name: data.name, avatarUrl: data.avatarUrl };
  } catch {
    return null;
  }
}

export async function getAuthContext() {
  return getAuthEnv();
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const { secret } = await getAuthEnv();
  if (!secret) return null;
  const store = await cookies();
  const raw = store.get(AUTH_COOKIE)?.value;
  return raw ? verifyUserToken(raw, secret) : null;
}
