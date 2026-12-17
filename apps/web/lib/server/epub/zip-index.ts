import { readZipEntry, type RangeReader, type ZipEntry } from "./zip-range";
import type { EpubIndex } from "./book-index";

const EOCD_SIG = 0x06054b50;
const CDH_SIG = 0x02014b50;
const MAX_EOCD_TAIL = 22 + 0xffff;

const attr = (tag: string, name: string) =>
  new RegExp(`\\b${name}=["']([^"']*)["']`).exec(tag)?.[1];

const decodeXml = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();

function resolvePath(baseDir: string, href: string): string {
  const [pathPart, hashPart] = href.split("#");
  const clean = decodeURIComponent(pathPart);
  const resolved = new URL(clean, `https://epub.local/${baseDir}`).pathname.slice(1);
  return hashPart ? `${resolved}#${hashPart}` : resolved;
}

function parseCentralDirectory(buf: Uint8Array, expectedCount: number): Record<string, ZipEntry> {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const entries: Record<string, ZipEntry> = {};
  const dec = new TextDecoder();
  let p = 0;
  for (let k = 0; k < expectedCount && p + 46 <= buf.byteLength; k++) {
    if (view.getUint32(p, true) !== CDH_SIG) break;
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const fileName = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    entries[fileName] = {
      fileName,
      compressionMethod: view.getUint16(p + 10, true),
      compressedSize: view.getUint32(p + 20, true),
      uncompressedSize: view.getUint32(p + 24, true),
      localHeaderOffset: view.getUint32(p + 42, true),
    };
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function readZipEntries(read: RangeReader, fileSize: number): Promise<Record<string, ZipEntry>> {
  const tailLen = Math.min(fileSize, MAX_EOCD_TAIL);
  const tailStart = fileSize - tailLen;
  const tail = await read(tailStart, tailLen);
  if (!tail) throw new Error("Không đọc được phần cuối file EPUB");

  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("File EPUB không hợp lệ (không thấy EOCD)");

  const count = view.getUint16(eocd + 10, true);
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);

  // Nếu Central Directory đã nằm gọn trong tail vừa đọc thì dùng luôn, không cần thêm range request.
  if (cdOffset >= tailStart && cdOffset + cdSize <= tailStart + tail.byteLength) {
    const rel = cdOffset - tailStart;
    return parseCentralDirectory(tail.subarray(rel, rel + cdSize), count);
  }

  const cdBuf = await read(cdOffset, cdSize);
  if (!cdBuf || cdBuf.byteLength < cdSize) throw new Error("Không đọc được Central Directory của EPUB");
  return parseCentralDirectory(cdBuf, count);
}

function parseNcxToc(ncx: string, ncxDir: string): { label: string; href: string }[] {
  const toc: { label: string; href: string }[] = [];
  const re = /<navLabel\b[^>]*>[\s\S]*?<text\b[^>]*>([\s\S]*?)<\/text>[\s\S]*?<\/navLabel>[\s\S]*?<content\b[^>]*\bsrc=["']([^"']+)["']/gi;
  for (const m of ncx.matchAll(re)) {
    const label = decodeXml(m[1].replace(/<[^>]+>/g, ""));
    if (label && m[2]) toc.push({ label, href: resolvePath(ncxDir, m[2]) });
  }
  return toc;
}

function parseNavToc(navXhtml: string, navDir: string): { label: string; href: string }[] {
  const toc: { label: string; href: string }[] = [];
  const navBlock = /<nav\b[^>]*\bepub:type=["'][^"']*\btoc\b[^"']*["'][^>]*>([\s\S]*?)<\/nav>/i.exec(navXhtml)?.[1] ?? navXhtml;
  for (const m of navBlock.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const label = decodeXml(m[2].replace(/<[^>]+>/g, ""));
    if (label && m[1]) toc.push({ label, href: resolvePath(navDir, m[1]) });
  }
  return toc;
}

/**
 * Dựng EpubIndex trực tiếp từ file EPUB trên R2 bằng range request (không cần file .index.json dựng sẵn).
 */
export async function buildEpubIndex(
  bookId: string,
  epubKey: string,
  fileSize: number,
  read: RangeReader,
): Promise<EpubIndex> {
  const entries = await readZipEntries(read, fileSize);
  const dec = new TextDecoder();
  const readText = async (path: string) => {
    const entry = entries[path];
    if (!entry) throw new Error(`EPUB thiếu ${path}`);
    return dec.decode(await readZipEntry(read, entry));
  };

  const container = await readText("META-INF/container.xml");
  const opfPath = /full-path=["']([^"']+)["']/.exec(container)?.[1];
  if (!opfPath) throw new Error("container.xml không chỉ tới file OPF");
  const base = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const opf = await readText(opfPath);

  const items = new Map<string, { href: string; mediaType?: string; properties?: string }>();
  let navHref: string | undefined;
  let ncxHref: string | undefined;
  for (const m of opf.matchAll(/<item\b[^>]*>/g)) {
    const id = attr(m[0], "id");
    const rawHref = attr(m[0], "href");
    if (!id || !rawHref) continue;
    const href = resolvePath(base, rawHref);
    const mediaType = attr(m[0], "media-type");
    const properties = attr(m[0], "properties");
    items.set(id, { href, mediaType, properties });
    if (properties?.split(/\s+/).includes("nav")) navHref = href;
    if (mediaType === "application/x-dtbncx+xml") ncxHref = href;
  }

  const spine: string[] = [];
  for (const m of opf.matchAll(/<itemref\b[^>]*>/g)) {
    const idref = attr(m[0], "idref");
    const item = idref ? items.get(idref) : undefined;
    if (item && entries[item.href]) spine.push(item.href);
  }

  const spineTocId = attr(/<spine\b[^>]*>/.exec(opf)?.[0] ?? "", "toc");
  if (!ncxHref && spineTocId) ncxHref = items.get(spineTocId)?.href;

  let toc: { label: string; href: string }[] = [];
  if (navHref && entries[navHref]) {
    const navDir = navHref.includes("/") ? navHref.slice(0, navHref.lastIndexOf("/") + 1) : "";
    toc = parseNavToc(await readText(navHref), navDir);
  }
  if (!toc.length && ncxHref && entries[ncxHref]) {
    const ncxDir = ncxHref.includes("/") ? ncxHref.slice(0, ncxHref.lastIndexOf("/") + 1) : "";
    toc = parseNcxToc(await readText(ncxHref), ncxDir);
  }

  const meta = (tag: string) => {
    const v = new RegExp(`<dc:${tag}\\b[^>]*>([\\s\\S]*?)</dc:${tag}>`, "i").exec(opf)?.[1];
    return v ? decodeXml(v.replace(/<[^>]+>/g, "")) : undefined;
  };

  return {
    bookId,
    epubKey,
    metadata: {
      title: meta("title") ?? epubKey,
      author: meta("creator"),
      language: meta("language"),
      identifier: meta("identifier"),
    },
    toc,
    spine,
    entries,
  };
}
