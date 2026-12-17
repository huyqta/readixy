/**
 * Đọc MỘT file bên trong EPUB (zip) trên R2 mà không tải cả file:
 * pipeline đã lưu sẵn offset của từng entry (index.json), nên chỉ cần 1 range request
 * tới local file header + dữ liệu nén, rồi giải nén deflate-raw.
 */
export interface ZipEntry {
  fileName: string;
  /** 0 = stored, 8 = deflate */
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

/** Đọc một khoảng byte của object; trả null nếu object không tồn tại. */
export type RangeReader = (offset: number, length: number) => Promise<Uint8Array | null>;

const LOCAL_HEADER_SIG = 0x04034b50;
const LOCAL_HEADER_LEN = 30;
/** dự phòng cho extra field mà index không ghi lại */
const EXTRA_SLACK = 512;

export async function readZipEntry(read: RangeReader, entry: ZipEntry): Promise<Uint8Array> {
  const nameBytes = new TextEncoder().encode(entry.fileName).length;
  let want = LOCAL_HEADER_LEN + nameBytes + EXTRA_SLACK + entry.compressedSize;
  let buf = await read(entry.localHeaderOffset, want);
  if (!buf) throw new Error(`Không đọc được EPUB tại offset ${entry.localHeaderOffset}`);

  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (view.getUint32(0, true) !== LOCAL_HEADER_SIG) {
    throw new Error(`Sai chữ ký local header cho ${entry.fileName} — index không khớp file EPUB?`);
  }
  const start = LOCAL_HEADER_LEN + view.getUint16(26, true) + view.getUint16(28, true);
  const end = start + entry.compressedSize;
  if (end > buf.byteLength) {
    // extra field dài hơn dự phòng: đọc lại đúng độ dài cần
    want = end;
    buf = await read(entry.localHeaderOffset, want);
    if (!buf || buf.byteLength < end) throw new Error(`EPUB bị cắt cụt tại ${entry.fileName}`);
  }
  const data = buf.subarray(start, end);

  if (entry.compressionMethod === 0) return data;
  if (entry.compressionMethod !== 8) throw new Error(`Không hỗ trợ kiểu nén ${entry.compressionMethod}`);
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
