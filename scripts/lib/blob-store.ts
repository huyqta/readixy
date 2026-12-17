/**
 * Truy cập kho object cho script chạy trên máy người vận hành (không chạy trong app).
 *  - S3Store: R2 thật qua API tương thích S3 (khoá API do người vận hành giữ, không nằm trong repo).
 *  - DirStore: thư mục trên đĩa có cùng layout key → dùng để chạy thử / test không cần R2.
 */
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { AwsClient } from "aws4fetch";

export interface BlobStore {
  /** liệt kê toàn bộ key bắt đầu bằng prefix */
  list(prefix: string): AsyncIterable<string>;
  getText(key: string): Promise<string | null>;
  exists(key: string): Promise<boolean>;
  put(key: string, body: string, contentType: string): Promise<void>;
  describe(): string;
}

const decodeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Tách kết quả ListObjectsV2 (XML) — chỉ cần Key và token trang sau. */
export function parseListXml(xml: string): { keys: string[]; next?: string } {
  const keys = [...xml.matchAll(/<Key>([^<]*)<\/Key>/g)].map((m) => decodeXml(m[1]));
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = xml.match(/<NextContinuationToken>([^<]*)<\/NextContinuationToken>/)?.[1];
  return { keys, next: truncated && next ? decodeXml(next) : undefined };
}

const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");

export class S3Store implements BlobStore {
  private client: AwsClient;
  private base: string;
  constructor(opts: { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string }) {
    this.client = new AwsClient({ accessKeyId: opts.accessKeyId, secretAccessKey: opts.secretAccessKey, service: "s3", region: "auto" });
    this.base = `https://${opts.accountId}.r2.cloudflarestorage.com/${opts.bucket}`;
  }

  static fromEnv(): S3Store {
    const need = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"] as const;
    const missing = need.filter((k) => !process.env[k]);
    if (missing.length) throw new Error(`Thiếu biến môi trường: ${missing.join(", ")} (hoặc dùng --local <thư mục>)`);
    const e = process.env as Record<(typeof need)[number], string>;
    return new S3Store({ accountId: e.R2_ACCOUNT_ID, accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY, bucket: e.R2_BUCKET });
  }

  describe() {
    return `R2 ${this.base.split("/").pop()}`;
  }

  /** Gọi R2, thử lại khi lỗi mạng / 429 / 5xx (chạy hàng nghìn cuốn thì lỗi tạm thời là chuyện thường). */
  private async request(url: string, init: RequestInit = {}, attempt = 0): Promise<Response> {
    try {
      const res = await this.client.fetch(url, init);
      if ((res.status === 429 || res.status >= 500) && attempt < 4) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (err) {
      if (attempt >= 4) throw err;
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
      return this.request(url, init, attempt + 1);
    }
  }

  async *list(prefix: string) {
    let token: string | undefined;
    do {
      const q = new URLSearchParams({ "list-type": "2", prefix, "max-keys": "1000" });
      if (token) q.set("continuation-token", token);
      const res = await this.request(`${this.base}?${q}`);
      if (!res.ok) throw new Error(`List ${prefix}: HTTP ${res.status} ${await res.text()}`);
      const page = parseListXml(await res.text());
      yield* page.keys;
      token = page.next;
    } while (token);
  }

  async getText(key: string) {
    const res = await this.request(`${this.base}/${encodeKey(key)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GET ${key}: HTTP ${res.status}`);
    return res.text();
  }

  async exists(key: string) {
    const res = await this.request(`${this.base}/${encodeKey(key)}`, { method: "HEAD" });
    if (res.status === 404) return false;
    if (!res.ok) throw new Error(`HEAD ${key}: HTTP ${res.status}`);
    return true;
  }

  async put(key: string, body: string, contentType: string) {
    const res = await this.request(`${this.base}/${encodeKey(key)}`, { method: "PUT", body, headers: { "Content-Type": contentType } });
    if (!res.ok) throw new Error(`PUT ${key}: HTTP ${res.status} ${await res.text()}`);
  }
}

export class DirStore implements BlobStore {
  constructor(private root: string) {}
  describe() {
    return `thư mục ${this.root}`;
  }
  private path(key: string) {
    if (key.split("/").includes("..")) throw new Error(`key không hợp lệ: ${key}`);
    return join(this.root, ...key.split("/"));
  }
  async *list(prefix: string) {
    const walk = async function* (dir: string): AsyncGenerator<string> {
      for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
        const p = join(dir, e.name);
        if (e.isDirectory()) yield* walk(p);
        else yield p;
      }
    };
    for await (const p of walk(this.root)) {
      const key = relative(this.root, p).split(sep).join("/");
      if (key.startsWith(prefix)) yield key;
    }
  }
  async getText(key: string) {
    return readFile(this.path(key), "utf8").catch(() => null);
  }
  async exists(key: string) {
    return stat(this.path(key)).then(
      () => true,
      () => false,
    );
  }
  async put(key: string, body: string) {
    await mkdir(dirname(this.path(key)), { recursive: true });
    await writeFile(this.path(key), body);
  }
}
