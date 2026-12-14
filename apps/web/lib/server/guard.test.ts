// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createGuard, MemoryBurstLimiter, MemoryDailyQuota, SESSION_COOKIE, signSession, verifySession, type GuardLimits } from "./guard";
import { D1DailyQuota } from "./guard-runtime";

const SECRET = "test-secret-test-secret-test-secret!";
const T0 = Date.UTC(2026, 11, 14, 10, 0, 0);

function setup(limits: Partial<GuardLimits> = {}) {
  let now = T0;
  const l: GuardLimits = { sessionPerMinute: 100, ipPerMinute: 100, chaptersPerSessionDay: 100, chaptersPerIpDay: 100, sessionsPerIpDay: 100, ...limits };
  const quota = new MemoryDailyQuota();
  const guard = createGuard({
    secret: SECRET,
    sessionLimiter: new MemoryBurstLimiter(l.sessionPerMinute, 60_000, () => now),
    ipLimiter: new MemoryBurstLimiter(l.ipPerMinute, 60_000, () => now),
    quota,
    limits: l,
    now: () => now,
  });
  return { guard, quota, tick: (ms: number) => (now += ms) };
}

const req = (headers: Record<string, string> = {}, url = "https://readixy.app/api/books/11/chapters/0") =>
  new Request(url, { headers: { host: "readixy.app", "sec-fetch-site": "same-origin", "cf-connecting-ip": "203.0.113.7", ...headers } });

async function newSession(guard: ReturnType<typeof setup>["guard"], headers: Record<string, string> = {}) {
  const res = await guard.issue(req(headers, "https://readixy.app/api/session"));
  expect(res.status).toBe(204);
  const cookie = res.headers.get("set-cookie")!;
  expect(cookie).toMatch(/HttpOnly; SameSite=Strict; Secure$/);
  return cookie.split(";")[0]; // "rx_s=<token>"
}

describe("guard", () => {
  it("không có phiên → 401 code session; có phiên → cho qua", async () => {
    const { guard } = setup();
    const denied = await guard.check(req());
    expect(denied?.status).toBe(401);
    expect(await denied?.json()).toMatchObject({ code: "session" });
    const cookie = await newSession(guard);
    expect(await guard.check(req({ cookie }), { chapter: true })).toBeNull();
  });

  it("token sửa tay hoặc hết hạn → 401", async () => {
    const { guard, tick } = setup();
    const cookie = await newSession(guard);
    const forged = cookie.replace(/\.(\d+)\./, (_, exp) => `.${Number(exp) + 999999}.`);
    expect((await guard.check(req({ cookie: forged })))?.status).toBe(401);
    tick(8 * 24 * 3600 * 1000);
    expect((await guard.check(req({ cookie })))?.status).toBe(401);
  });

  it("verifySession: chữ ký sai khoá → null", async () => {
    const token = await signSession("other-secret", "abcdefghijklmnop", T0 / 1000 + 60);
    expect(await verifySession(SECRET, token, T0)).toBeNull();
    expect(await verifySession("other-secret", token, T0)).toBe("abcdefghijklmnop");
  });

  it("request từ trang khác (Sec-Fetch-Site / Origin) → 403, kể cả khi xin phiên", async () => {
    const { guard } = setup();
    const cookie = await newSession(guard);
    expect((await guard.check(req({ cookie, "sec-fetch-site": "cross-site" })))?.status).toBe(403);
    expect((await guard.check(req({ cookie, "sec-fetch-site": "same-site" })))?.status).toBe(403);
    expect((await guard.issue(req({ origin: "https://evil.example" }, "https://readixy.app/api/session"))).status).toBe(403);
  });

  it("vượt giới hạn theo phút → 429 rate, hết phút thì đọc tiếp", async () => {
    const { guard, tick } = setup({ sessionPerMinute: 2 });
    const cookie = await newSession(guard);
    expect(await guard.check(req({ cookie }))).toBeNull();
    expect(await guard.check(req({ cookie }))).toBeNull();
    const r = await guard.check(req({ cookie }));
    expect(r?.status).toBe(429);
    expect(await r?.json()).toMatchObject({ code: "rate" });
    tick(61_000);
    expect(await guard.check(req({ cookie }))).toBeNull();
  });

  it("hạn mức chương/ngày theo phiên; đổi phiên không lách được hạn mức theo IP", async () => {
    const { guard } = setup({ chaptersPerSessionDay: 2, chaptersPerIpDay: 3 });
    const a = await newSession(guard);
    expect(await guard.check(req({ cookie: a }), { chapter: true })).toBeNull();
    expect(await guard.check(req({ cookie: a }), { chapter: true })).toBeNull();
    const over = await guard.check(req({ cookie: a }), { chapter: true });
    expect(over?.status).toBe(429);
    expect(await over?.json()).toMatchObject({ code: "quota" });
    expect(Number(over?.headers.get("retry-after"))).toBe(14 * 3600); // tới 0h UTC
    // manifest/từ điển không tính vào hạn mức chương
    expect(await guard.check(req({ cookie: a }))).toBeNull();
    const b = await newSession(guard);
    expect((await guard.check(req({ cookie: b }), { chapter: true }))?.status).toBe(429); // IP đã dùng 3
    const otherIp = await newSession(guard, { "cf-connecting-ip": "198.51.100.1" });
    expect(await guard.check(req({ cookie: otherIp, "cf-connecting-ip": "198.51.100.1" }), { chapter: true })).toBeNull();
  });

  it("giới hạn số phiên mới mỗi IP mỗi ngày; IP không lưu nguyên dạng", async () => {
    const { guard, quota } = setup({ sessionsPerIpDay: 2 });
    await newSession(guard);
    await newSession(guard);
    expect((await guard.issue(req({}, "https://readixy.app/api/session"))).status).toBe(429);
    const keys = [...(quota as unknown as { counts: Map<string, number> }).counts.keys()];
    expect(keys.some((k) => k.includes("203.0.113.7"))).toBe(false);
  });

  it("đã có phiên hợp lệ thì không cấp phiên mới", async () => {
    const { guard } = setup();
    const cookie = await newSession(guard);
    const res = await guard.issue(req({ cookie }, "https://readixy.app/api/session"));
    expect(res.status).toBe(204);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(cookie.startsWith(`${SESSION_COOKIE}=`)).toBe(true);
  });
});

describe("D1DailyQuota", () => {
  const fakeDb = (counts: Map<string, number>, fail = false) => ({
    prepare: (sql: string) => ({ bind: (...args: unknown[]) => ({ sql, args }) }),
    async batch(stmts: { sql: string; args: unknown[] }[]) {
      if (fail) throw new Error("no such table: access_quota");
      return stmts.map(({ sql, args }) => {
        if (!sql.startsWith("INSERT")) return { results: [] };
        const k = `${args[1]}|${args[0]}`;
        counts.set(k, (counts.get(k) ?? 0) + 1);
        return { results: [{ n: counts.get(k) }] };
      });
    },
  });

  it("đếm theo khoá + ngày, vượt max → false", async () => {
    const q = new D1DailyQuota(fakeDb(new Map()));
    expect(await q.consume([{ key: "a", max: 1 }], "2026-12-14")).toBe(true);
    expect(await q.consume([{ key: "a", max: 1 }], "2026-12-14")).toBe(false);
    expect(await q.consume([{ key: "a", max: 1 }], "2026-12-15")).toBe(true);
  });

  it("D1 lỗi (chưa migrate) → cho qua thay vì chặn người đọc", async () => {
    const q = new D1DailyQuota(fakeDb(new Map(), true));
    expect(await q.consume([{ key: "a", max: 0 }], "2026-12-14")).toBe(true);
  });
});
