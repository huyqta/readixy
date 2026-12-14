/**
 * Bỏ phần "boilerplate" của Project Gutenberg (header metadata + giấy phép cuối sách) khỏi HTML một file
 * trong EPUB gốc. Bản dịch không có phần này, để lại sẽ thành hàng chục đoạn EN không có cặp.
 *
 * EPUB ebookmaker mới (2023+):  <div id="pg-header"> … <div id="pg-start-separator">*** START …</div>
 *                               … <div id="pg-end-separator">*** END …</div> <div id="pg-footer"> …
 * EPUB cũ: marker "*** START OF …" / "*** END OF …" nằm trong <p> — xử lý ở mức khối (isMarker).
 */
export function stripGutenbergBoilerplate(html: string): string {
  let out = html;
  const startSep = out.search(/<div[^>]*\bid="pg-start-separator"/);
  if (startSep >= 0) {
    const header = out.search(/<div[^>]*\bid="pg-header"/);
    const close = out.indexOf("</div>", startSep);
    const from = header >= 0 && header < startSep ? header : startSep;
    if (close >= 0) out = out.slice(0, from) + out.slice(close + "</div>".length);
  } else {
    // header không kèm separator (hiếm) → bỏ riêng header
    out = cutDivById(out, "pg-header");
  }
  const end = out.search(/<div[^>]*\bid="(pg-end-separator|pg-footer)"/);
  if (end >= 0) {
    const body = out.lastIndexOf("</body>");
    out = out.slice(0, end) + (body > end ? out.slice(body) : "");
  }
  return out;
}

function cutDivById(html: string, id: string): string {
  const start = html.search(new RegExp(`<div[^>]*\\bid="${id}"`));
  if (start < 0) return html;
  // đếm cặp <div> để tìm thẻ đóng tương ứng
  const re = /<\/?div\b[^>]*>/g;
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0][1] === "/" ? -1 : 1;
    if (depth === 0) return html.slice(0, start) + html.slice(m.index + m[0].length);
  }
  return html;
}

export const START_MARKER = /\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG/i;
export const END_MARKER = /\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG/i;
