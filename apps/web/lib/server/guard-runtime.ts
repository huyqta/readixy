import { createGuard, defaultLimits, MemoryBurstLimiter, MemoryDailyQuota, type BurstLimiter, type DailyQuota, type Guard } from "./guard";

interface D1Like {
  prepare(sql: string): { bind(...args: unknown[]): unknown };
  batch(stmts: unknown[]): Promise<{ results: Record<string, unknown>[] }[]>;
}

const UPSERT = `INSERT INTO access_quota (k, day, n) VALUES (?1, ?2, 1)
  ON CONFLICT (k, day) DO UPDATE SET n = n + 1 RETURNING n`;
const CLEANUP = `DELETE FROM access_quota WHERE day < ?1`;

/** Hạn mức ngày lưu trong D1 (bảng access_quota, migration 0002). */
export class D1DailyQuota implements DailyQuota {
  constructor(private db: D1Like) {}
  async consume(items: { key: string; max: number }[], day: string) {
    try {
      const stmts = items.map((i) => this.db.prepare(UPSERT).bind(i.key, day));
      // ~1% request dọn bộ đếm cũ hơn 2 ngày, để bảng không phình
      if (Math.random() < 0.01) {
        const old = new Date(Date.parse(day) - 2 * 86_400_000).toISOString().slice(0, 10);
        stmts.push(this.db.prepare(CLEANUP).bind(old));
      }
      const res = await this.db.batch(stmts);
      return items.every((item, i) => Number(res[i]?.results[0]?.n ?? 0) <= item.max);
    } catch (err) {
      // Lỗi hạ tầng (chưa chạy migration, D1 trục trặc) → cho đọc tiếp nhưng báo log:
      // chặn nhầm người đọc thật tệ hơn để lọt vài request.
      console.error("[guard] access_quota lỗi, tạm bỏ qua hạn mức ngày:", (err as Error).message);
      return true;
    }
  }
}

let guard: Promise<Guard> | undefined;

async function build(): Promise<Guard> {
  const limits = defaultLimits();
  if (process.env.CONTENT_SOURCE !== "cloudflare") {
    // dev / next start / test: bộ đếm trong bộ nhớ; khoá ngẫu nhiên mỗi lần khởi động là đủ
    // (khởi động lại → phiên cũ hết hạn → client tự xin phiên mới).
    const secret = process.env.READER_SESSION_SECRET ?? crypto.randomUUID();
    return createGuard({
      secret,
      sessionLimiter: new MemoryBurstLimiter(limits.sessionPerMinute),
      ipLimiter: new MemoryBurstLimiter(limits.ipPerMinute),
      quota: new MemoryDailyQuota(),
      limits,
    });
  }
  const secret = process.env.READER_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Thiếu READER_SESSION_SECRET (≥ 32 ký tự): chạy `wrangler secret put READER_SESSION_SECRET`");
  }
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { RL_SESSION?: BurstLimiter; RL_IP?: BurstLimiter; CATALOG_DB: D1Like };
  if (!e.RL_SESSION || !e.RL_IP) console.warn("[guard] thiếu binding RL_SESSION/RL_IP — dùng bộ đếm trong isolate (yếu hơn)");
  return createGuard({
    secret,
    sessionLimiter: e.RL_SESSION ?? new MemoryBurstLimiter(limits.sessionPerMinute),
    ipLimiter: e.RL_IP ?? new MemoryBurstLimiter(limits.ipPerMinute),
    quota: new D1DailyQuota(e.CATALOG_DB),
    limits,
  });
}

export function getGuard(): Promise<Guard> {
  guard ??= build().catch((err) => {
    guard = undefined;
    throw err;
  });
  return guard;
}

/** Header cho nội dung đã qua guard: chỉ trình duyệt của chính người đọc được cache, không cache chung. */
export const PRIVATE_CONTENT = "private, max-age=3600";
