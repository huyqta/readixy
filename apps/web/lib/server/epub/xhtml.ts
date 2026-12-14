import { Parser } from "htmlparser2";
import { splitSentences, type Paragraph } from "@readixy/content-schema";

/**
 * Chuyển XHTML một chương EPUB thành danh sách đoạn văn của Readixy.
 * - Khối: p, h1–h6, blockquote, li, pre, figcaption, dt, dd
 * - <section epub:type="footnotes"> → đoạn type "note"
 * - <p class="asterism"> hoặc <hr> → type "separator"
 * - Thơ kiểu Gutenberg <div class="poetry"><div class="stanza"><div class="i0">dòng</div>… → một khối "poem",
 *   mỗi dòng con xuống dòng, giữa các khổ một dòng trống (trước đây chữ ngoài thẻ khối bị bỏ mất)
 * - Chữ nằm thẳng trong khối chứa (<div>, <td>, <body>…) ngoài mọi thẻ khối → một khối "ẩn" như trình duyệt
 *   (Gutenberg đặt kịch thơ trong <div class="pgmonospaced"> không có <p> — trước đây mất trắng)
 * - Số chú thích trong <sup> → chữ số nhỏ (¹ ²); <br> → xuống dòng
 * Định dạng inline (in nghiêng…) hiện bị bỏ — văn bản thuần là đủ cho đọc & tra từ.
 */
export interface ParseOptions {
  lang: "en" | "vi";
  /** tiền tố id đoạn, ổn định theo vị trí chương trong spine */
  idPrefix: string;
  /** bỏ tiêu đề đầu chương nếu trùng tên chương trong mục lục */
  dropLeadingHeading?: string;
}

const BLOCKS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "li", "pre", "figcaption", "dt", "dd"]);
const SUPERSCRIPT: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const SKIP = new Set(["script", "style", "head", "title"]);
/** thẻ cấp khối không thuộc BLOCKS: mở/đóng chúng kết thúc khối ẩn đang gom (như trình duyệt) */
const CONTAINERS = new Set(["div", "section", "article", "aside", "header", "footer", "nav", "main", "figure", "table", "tr", "td", "th", "ul", "ol", "dl", "hr", "body"]);
const POEM_CLASS = /\b(poetry|poem|verse|stanza)\b/;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

function clean(text: string): string {
  return text
    .split("\n")
    .map((l) => l.replace(/[\s ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n") // giữ 1 dòng trống giữa các khổ thơ
    .trim();
}

export function xhtmlToParagraphs(xhtml: string, opts: ParseOptions): Paragraph[] {
  const out: Paragraph[] = [];
  const stack: { name: string; footnotes: boolean; stanza: boolean }[] = [];
  let block: { type: Paragraph["type"]; text: string; depth: number; implicit?: boolean } | null = null;
  let skipDepth = 0;
  let supDepth = 0;
  let preDepth = 0;

  const inFootnotes = () => stack.some((s) => s.footnotes);
  const push = (type: Paragraph["type"], raw: string) => {
    const text = clean(raw);
    if (type === "separator") {
      out.push({ id: `${opts.idPrefix}p${out.length + 1}`, type });
      return;
    }
    if (!text) return;
    if (type === "heading" && out.length === 0 && opts.dropLeadingHeading && norm(text) === norm(opts.dropLeadingHeading)) return;
    out.push({
      id: `${opts.idPrefix}p${out.length + 1}`,
      type,
      [opts.lang]: text,
      sentences: { [opts.lang]: splitSentences(text) },
    } as Paragraph);
  };

  const parser = new Parser(
    {
      onopentag(name, attrs) {
        const footnotes = /\bfootnotes?\b|\bendnotes?\b/.test(attrs["epub:type"] ?? "") || /doc-endnotes|doc-footnotes/.test(attrs.role ?? "");
        const cls = attrs.class ?? "";
        stack.push({ name, footnotes, stanza: /\bstanza\b/.test(cls) });
        if (SKIP.has(name)) skipDepth++;
        if (name === "sup") supDepth++;
        if (name === "pre") preDepth++;
        const poemDiv = name === "div" && POEM_CLASS.test(cls);
        // khối ẩn kết thúc khi gặp một khối thật hoặc khối chứa con
        if (block?.implicit && (BLOCKS.has(name) || CONTAINERS.has(name))) {
          push(block.type, block.text);
          block = null;
        }
        if (name === "br" && block) block.text += "\n";
        if (name === "hr" && !block) push("separator", "");
        if (block || !(BLOCKS.has(name) || poemDiv)) return;
        let type: Paragraph["type"] = "text";
        if (/^h[1-6]$/.test(name)) type = "heading";
        else if (name === "blockquote") type = "quote";
        else if (/\basterism\b/.test(attrs.class ?? "")) type = "separator";
        else if (POEM_CLASS.test(cls)) type = "poem";
        if (inFootnotes() && (type === "text" || type === "heading")) type = "note"; // cả tiêu đề "Chú thích"
        block = { type, text: "", depth: stack.length };
      },
      ontext(text) {
        if (skipDepth) return;
        if (!block) {
          // bảng (thường là mục lục/chỉ mục bằng <td>) giữ như cũ: không lấy
          if (!stack.length || !text.trim() || stack.some((e) => e.name === "td" || e.name === "th")) return;
          // khối ẩn thuộc khối chứa gần nhất (không phải <span>/<i> bao quanh chữ)
          let depth = stack.length;
          while (depth > 1 && !CONTAINERS.has(stack[depth - 1].name)) depth--;
          block = { type: inFootnotes() ? "note" : "text", text: "", depth, implicit: true };
        }
        // Như trình duyệt: xuống dòng trong mã nguồn chỉ là khoảng trắng (Gutenberg ngắt dòng ~72 ký tự).
        // Ngắt dòng thật chỉ đến từ <br> (thơ) hoặc nội dung trong <pre>.
        const t = preDepth ? text : text.replace(/[ \t\r\n\f]+/g, " ");
        block.text += supDepth ? t.replace(/\d/g, (d) => SUPERSCRIPT[d]) : t;
      },
      onclosetag(name) {
        if (block && stack.length === block.depth) {
          push(block.type, block.text);
          block = null;
        } else if (block?.type === "poem" && stack.length > block.depth && (name === "div" || name === "p")) {
          // hết một dòng thơ; hết một khổ → thêm dòng trống (clean() gộp \n thừa)
          block.text += stack[stack.length - 1]?.stanza ? "\n\n" : "\n";
        }
        if (SKIP.has(name)) skipDepth--;
        if (name === "sup") supDepth--;
        if (name === "pre") preDepth--;
        stack.pop();
      },
    },
    { decodeEntities: true, recognizeSelfClosing: true, lowerCaseTags: true },
  );
  parser.write(xhtml);
  parser.end();
  return out;
}
