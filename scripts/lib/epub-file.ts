/**
 * Đọc EPUB nằm trọn trong bộ nhớ (file local hoặc object tải về): central directory → entry → nội dung.
 * Thuần TypeScript (không gọi `unzip`), chạy được cả trên Windows.
 */
import { readZipEntry, type ZipEntry } from "../../apps/web/lib/server/epub/zip-range.ts";
import { xhtmlToParagraphs } from "../../apps/web/lib/server/epub/xhtml.ts";
import type { Paragraph } from "../../packages/content-schema/src/index.ts";
import { stripGutenbergBoilerplate } from "./gutenberg.ts";

const EOCD_SIG = 0x06054b50;
const CDH_SIG = 0x02014b50;

export function zipEntries(buf: Uint8Array): Map<string, ZipEntry> {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // EOCD nằm trong 64KB cuối (comment tối đa 65535 byte)
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === EOCD_SIG) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Không phải file zip/EPUB hợp lệ (không thấy EOCD)");
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const out = new Map<string, ZipEntry>();
  const dec = new TextDecoder();
  for (let k = 0; k < count; k++) {
    if (view.getUint32(p, true) !== CDH_SIG) throw new Error("Central directory hỏng");
    const nameLen = view.getUint16(p + 28, true), extraLen = view.getUint16(p + 30, true), commentLen = view.getUint16(p + 32, true);
    const fileName = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    out.set(fileName, {
      fileName,
      compressionMethod: view.getUint16(p + 10, true),
      compressedSize: view.getUint32(p + 20, true),
      uncompressedSize: view.getUint32(p + 24, true),
      localHeaderOffset: view.getUint32(p + 42, true),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

export class EpubFile {
  private entries: Map<string, ZipEntry>;
  constructor(private buf: Uint8Array) {
    this.entries = zipEntries(buf);
  }
  has(path: string) {
    return this.entries.has(path);
  }
  async text(path: string): Promise<string> {
    const e = this.entries.get(path);
    if (!e) throw new Error(`EPUB thiếu ${path}`);
    const read = async (offset: number, length: number) => this.buf.subarray(offset, Math.min(this.buf.byteLength, offset + length));
    return new TextDecoder().decode(await readZipEntry(read, e));
  }
}

export interface SpineDoc {
  href: string;
  /** đoạn văn của file (đã bỏ boilerplate Gutenberg nếu là bản gốc) */
  paras: Paragraph[];
}
export interface EpubContent {
  title?: string;
  author?: string;
  language?: string;
  docs: SpineDoc[];
}

const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
const decodeXml = (s: string) =>
  s
    // thực thể dạng số (&#x27; &#8217;) — tên sách trong OPF bản dịch hay có
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").trim();

/** Đọc metadata + toàn bộ file trong spine theo thứ tự, mỗi file thành danh sách đoạn. */
export async function readEpub(buf: Uint8Array, lang: "en" | "vi"): Promise<EpubContent> {
  const epub = new EpubFile(buf);
  const container = await epub.text("META-INF/container.xml");
  const opfPath = /full-path="([^"]+)"/.exec(container)?.[1];
  if (!opfPath) throw new Error("container.xml không chỉ tới file OPF");
  const base = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const opf = await epub.text(opfPath);

  const items = new Map<string, string>();
  for (const m of opf.matchAll(/<item\b[^>]*>/g)) {
    const id = attr(m[0], "id"), href = attr(m[0], "href");
    if (id && href) items.set(id, decodeURIComponent(href));
  }
  const docs: SpineDoc[] = [];
  for (const m of opf.matchAll(/<itemref\b[^>]*>/g)) {
    const href = items.get(attr(m[0], "idref") ?? "");
    if (!href || !epub.has(base + href)) continue;
    const raw = await epub.text(base + href);
    const html = lang === "en" ? stripGutenbergBoilerplate(raw) : raw;
    docs.push({ href, paras: xhtmlToParagraphs(html, { lang, idPrefix: "x" }) });
  }
  const meta = (tag: string) => {
    const v = new RegExp(`<dc:${tag}\\b[^>]*>([\\s\\S]*?)</dc:${tag}>`).exec(opf)?.[1];
    return v ? decodeXml(v) : undefined;
  };
  return { title: meta("title"), author: meta("creator"), language: meta("language"), docs };
}
