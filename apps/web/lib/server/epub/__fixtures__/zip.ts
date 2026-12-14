import { deflateRawSync } from "node:zlib";
import type { ZipEntry } from "../zip-range";

/** Ghi zip tối giản (chỉ local headers, đủ cho readZipEntry) — dùng trong test. */
export function buildZip(files: Record<string, string>, opts: { extra?: number; store?: string[] } = {}) {
  const chunks: Buffer[] = [];
  const entries: Record<string, ZipEntry> = {};
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content, "utf8");
    const stored = opts.store?.includes(name);
    const data = stored ? raw : deflateRawSync(raw);
    const nameBuf = Buffer.from(name, "utf8");
    const extra = Buffer.alloc(opts.extra ?? 0);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(stored ? 0 : 8, 8);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(raw.length, 22);
    header.writeUInt16LE(nameBuf.length, 26);
    header.writeUInt16LE(extra.length, 28);
    entries[name] = {
      fileName: name,
      compressionMethod: stored ? 0 : 8,
      compressedSize: data.length,
      uncompressedSize: raw.length,
      localHeaderOffset: offset,
    };
    for (const b of [header, nameBuf, extra, data]) {
      chunks.push(b);
      offset += b.length;
    }
  }
  const bytes = new Uint8Array(Buffer.concat(chunks));
  return { bytes, entries };
}

/** R2 giả: hỗ trợ get(key, { range }) như binding thật. */
export function fakeR2(objects: Record<string, Uint8Array | string>) {
  const calls: { key: string; range?: { offset: number; length: number } }[] = [];
  return {
    calls,
    async get(key: string, options?: { range?: { offset: number; length: number } }) {
      calls.push({ key, range: options?.range });
      const obj = objects[key];
      if (obj === undefined) return null;
      const bytes = typeof obj === "string" ? new TextEncoder().encode(obj) : obj;
      const r = options?.range;
      const slice = r ? bytes.subarray(r.offset, r.offset + r.length) : bytes;
      return {
        async arrayBuffer() {
          return slice.slice().buffer;
        },
        async text() {
          return new TextDecoder().decode(slice);
        },
        async json<T>() {
          return JSON.parse(new TextDecoder().decode(slice)) as T;
        },
      };
    },
  };
}
