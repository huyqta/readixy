/**
 * Chống cào nội dung qua API. Không thể chặn 100% (người đọc phải nhận được chữ), nên mục tiêu là
 * khiến việc tải hàng loạt chậm và đắt:
 *  1. Phiên đọc ký HMAC trong cookie HttpOnly — API nội dung từ chối request không có phiên
 *     hoặc đến từ trang khác (Sec-Fetch-Site). Phiên chỉ cấp cho request cùng nguồn, có hạn mức/IP/ngày.
 *  2. Giới hạn tốc độ theo phút (phiên + IP) — chặn tải dồn dập.
 *  3. Hạn mức chương/ngày (phiên + IP) — chặn cào "chậm mà đều" kéo dài nhiều ngày.
 * IP không lưu nguyên dạng: chỉ dùng bản băm HMAC làm khoá đếm.
 * File gốc trên R2 không bao giờ đi qua đây: bucket private, app chỉ đọc qua binding.
 */

export interface BurstLimiter {
  limit(opts: { key: string }): Promise<{ success: boolean }>;
}
export interface DailyQuota {
  /** tăng các bộ đếm của ngày `day`; trả false nếu có bộ đếm vượt max */
  consume(items: { key: string; max: number }[], day: string): Promise<boolean>;
}

export interface GuardLimits {
  /** request API nội dung / phút — chỉ dùng cho bộ đếm trong bộ nhớ; trên Cloudflare số này nằm ở wrangler.jsonc */
  sessionPerMinute: number;
  ipPerMinute: number;
  chaptersPerSessionDay: number;
  chaptersPerIpDay: number;
  sessionsPerIpDay: number;
}

const num = (name: string, fallback: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

/** Một người đọc chăm chỉ ~30–50 chương/ngày; hạn mức để dư nhiều lần. Đổi được qua biến môi trường. */
export const defaultLimits = (): GuardLimits => ({
  sessionPerMinute: num("RL_SESSION_PER_MINUTE", 60),
  ipPerMinute: num("RL_IP_PER_MINUTE", 300),
  chaptersPerSessionDay: num("QUOTA_CHAPTERS_PER_SESSION_DAY", 300),
  chaptersPerIpDay: num("QUOTA_CHAPTERS_PER_IP_DAY", 3000),
  sessionsPerIpDay: num("QUOTA_SESSIONS_PER_IP_DAY", 50),
});

export interface GuardDeps {
  secret: string;
  sessionLimiter: BurstLimiter;
  ipLimiter: BurstLimiter;
  quota: DailyQuota;
  limits: GuardLimits;
  now?: () => number;
}

export const SESSION_COOKIE = "rx_s";
const SESSION_TTL_S = 7 * 24 * 3600;

/* ---------- HMAC ---------- */

const enc = new TextEncoder();
const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const keyCache = new Map<string, Promise<CryptoKey>>();
function hmacKey(secret: string) {
  let k = keyCache.get(secret);
  if (!k) {
    k = crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    keyCache.set(secret, k);
  }
  return k;
}
async function hmac(secret: string, data: string): Promise<string> {
  return b64url(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(data)));
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** token = <sid>.<hết hạn, giây epoch>.<chữ ký> */
export async function signSession(secret: string, sid: string, expiresAt: number) {
  const payload = `${sid}.${expiresAt}`;
  return `${payload}.${await hmac(secret, payload)}`;
}
export async function verifySession(secret: string, token: string | undefined, nowMs: number): Promise<string | null> {
  const m = token?.match(/^([A-Za-z0-9_-]{16,64})\.(\d{1,12})\.([A-Za-z0-9_-]+)$/);
  if (!m) return null;
  const [, sid, exp, sig] = m;
  if (Number(exp) * 1000 < nowMs) return null;
  return safeEqual(sig, await hmac(secret, `${sid}.${exp}`)) ? sid : null;
}

/* ---------- Request helpers ---------- */

function readCookie(req: Request, name: string) {
  for (const part of req.headers.get("cookie")?.split(";") ?? []) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}
const clientIp = (req: Request) =>
  req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

/** Trình duyệt hiện đại luôn gửi Sec-Fetch-Site; có mà không phải same-origin → trang khác đang nhúng/gọi. */
function crossSite(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return true;
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host !== (req.headers.get("host") ?? new URL(req.url).host);
    } catch {
      return true;
    }
  }
  return false;
}

const deny = (status: number, code: string, message: string, headers: Record<string, string> = {}) =>
  Response.json({ error: message, code }, { status, headers: { "Cache-Control": "no-store", ...headers } });

const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const secondsToUtcMidnight = (ms: number) => Math.ceil((Date.UTC(...ymd(ms)) + 86_400_000 - ms) / 1000);
function ymd(ms: number): [number, number, number] {
  const d = new Date(ms);
  return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()];
}

/* ---------- Guard ---------- */

export function createGuard(deps: GuardDeps) {
  const now = deps.now ?? Date.now;
  const ipKey = (req: Request) => hmac(deps.secret, `ip:${clientIp(req)}`).then((h) => h.slice(0, 22));

  return {
    /**
     * Kiểm tra request tới API nội dung. Trả về Response lỗi nếu bị chặn, null nếu cho qua.
     * `chapter: true` → tính vào hạn mức chương/ngày.
     */
    async check(req: Request, opts: { chapter?: boolean } = {}): Promise<Response | null> {
      if (crossSite(req)) return deny(403, "origin", "Không cho phép truy cập từ trang khác");
      const sid = await verifySession(deps.secret, readCookie(req, SESSION_COOKIE), now());
      if (!sid) return deny(401, "session", "Cần phiên đọc");
      const ip = await ipKey(req);
      const [s, i] = await Promise.all([deps.sessionLimiter.limit({ key: `s:${sid}` }), deps.ipLimiter.limit({ key: `ip:${ip}` })]);
      if (!s.success || !i.success) return deny(429, "rate", "Quá nhiều yêu cầu, thử lại sau ít phút", { "Retry-After": "60" });
      if (opts.chapter) {
        const ok = await deps.quota.consume(
          [
            { key: `c:s:${sid}`, max: deps.limits.chaptersPerSessionDay },
            { key: `c:ip:${ip}`, max: deps.limits.chaptersPerIpDay },
          ],
          utcDay(now()),
        );
        if (!ok) {
          return deny(429, "quota", "Đã đạt giới hạn số chương trong ngày", { "Retry-After": String(secondsToUtcMidnight(now())) });
        }
      }
      return null;
    },

    /** POST /api/session: cấp (hoặc giữ) phiên đọc cho trang Readixy. */
    async issue(req: Request): Promise<Response> {
      if (crossSite(req)) return deny(403, "origin", "Không cho phép truy cập từ trang khác");
      if (await verifySession(deps.secret, readCookie(req, SESSION_COOKIE), now())) {
        return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
      }
      const ip = await ipKey(req);
      const ok = await deps.quota.consume([{ key: `sess:ip:${ip}`, max: deps.limits.sessionsPerIpDay }], utcDay(now()));
      if (!ok) return deny(429, "quota", "Quá nhiều phiên mới từ địa chỉ này hôm nay");
      const sid = b64url(crypto.getRandomValues(new Uint8Array(16)));
      const exp = Math.floor(now() / 1000) + SESSION_TTL_S;
      const token = await signSession(deps.secret, sid, exp);
      const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
      return new Response(null, {
        status: 204,
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": `${SESSION_COOKIE}=${token}; Path=/api; Max-Age=${SESSION_TTL_S}; HttpOnly; SameSite=Strict${secure}`,
        },
      });
    },
  };
}

export type Guard = ReturnType<typeof createGuard>;

/* ---------- Bộ đếm trong bộ nhớ (dev, `next start`, test) ---------- */

export class MemoryBurstLimiter implements BurstLimiter {
  private windows = new Map<string, { start: number; n: number }>();
  constructor(
    private max: number,
    private periodMs = 60_000,
    private now: () => number = Date.now,
  ) {}
  async limit({ key }: { key: string }) {
    const t = this.now();
    const w = this.windows.get(key);
    if (!w || t - w.start >= this.periodMs) {
      if (this.windows.size > 10_000) this.windows.clear(); // tránh phình bộ nhớ
      this.windows.set(key, { start: t, n: 1 });
      return { success: true };
    }
    w.n++;
    return { success: w.n <= this.max };
  }
}

export class MemoryDailyQuota implements DailyQuota {
  private counts = new Map<string, number>();
  async consume(items: { key: string; max: number }[], day: string) {
    let ok = true;
    for (const { key, max } of items) {
      const k = `${day}|${key}`;
      const n = (this.counts.get(k) ?? 0) + 1;
      this.counts.set(k, n);
      if (n > max) ok = false;
    }
    return ok;
  }
}
