/**
 * fetch cho API nội dung: lần đầu (hoặc khi phiên hết hạn) server trả 401 code "session"
 * → xin phiên đọc qua POST /api/session (cookie HttpOnly) rồi gửi lại đúng 1 lần.
 */
let session: Promise<void> | null = null;

function ensureSession(): Promise<void> {
  session ??= fetch("/api/session", { method: "POST", credentials: "same-origin" })
    .then((res) => {
      if (!res.ok) throw new Error(`Không tạo được phiên đọc (${res.status})`);
    })
    .finally(() => {
      session = null; // nhiều request 401 cùng lúc dùng chung 1 lần xin phiên
    });
  return session;
}

export async function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, { credentials: "same-origin", ...init });
  if (res.status !== 401) return res;
  const body = (await res.clone().json().catch(() => null)) as { code?: string } | null;
  if (body?.code !== "session") return res;
  await ensureSession();
  return fetch(url, { credentials: "same-origin", ...init });
}
