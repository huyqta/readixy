/**
 * pnpm align:epubs --en <thư mục EPUB gốc> --vi <thư mục EPUB bản dịch> [--out out/aligned] [--only 1,13]
 *
 * Ghép từng cặp pg<ID>*.epub (gốc Gutenberg) + pg<ID>_*.epub (bản dịch) thành sách song ngữ, không dùng AI.
 * Kết quả: <out>/bilingual/<ID>/manifest.json + chapters/*.json (cùng định dạng convert:r2),
 *          <out>/report.json + <out>/report.md (điểm từng cuốn: ok / review / fail).
 * Sách "fail" không xuất file — giữ dạng chỉ tiếng Việt.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readEpub } from "./lib/epub-file.ts";
import { pairBook, type PairBookResult } from "./lib/epub-pair-book.ts";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const enDir = arg("en"), viDir = arg("vi");
const outDir = arg("out") ?? "out/aligned";
const only = arg("only")?.split(",").map((s) => s.trim());
if (!enDir || !viDir) {
  console.error("Dùng: pnpm align:epubs --en <thư mục EPUB gốc> --vi <thư mục EPUB bản dịch> [--out out/aligned] [--only 1,13]");
  process.exit(2);
}

/** pg15.epub, pg15-images.epub, pg15_moby_dick_en_vi.epub, pg2454_Vien_Dan.epub → "15" */
const idOf = (f: string) => /^pg(\d+)(?:[-_.]|$)/i.exec(f)?.[1];
const index = (dir: string) => {
  const m = new Map<string, string>();
  for (const f of readdirSync(dir)) if (f.toLowerCase().endsWith(".epub") && idOf(f)) m.set(idOf(f)!, join(dir, f));
  return m;
};
const enFiles = index(enDir), viFiles = index(viDir);
const ids = [...viFiles.keys()].filter((id) => (!only || only.includes(id))).sort((a, b) => Number(a) - Number(b));

interface Row {
  id: string;
  verdict: PairBookResult["verdict"] | "missing-en" | "error";
  reasons: string[];
  stats?: PairBookResult["stats"];
  chapters?: number;
  ms?: number;
}
const rows: Row[] = [];
for (const id of ids) {
  const enPath = enFiles.get(id);
  if (!enPath) { rows.push({ id, verdict: "missing-en", reasons: ["không có EPUB gốc"] }); continue; }
  const t0 = Date.now();
  try {
    const [en, vi] = await Promise.all([readEpub(readFileSync(enPath), "en"), readEpub(readFileSync(viFiles.get(id)!), "vi")]);
    const r = pairBook({ bookId: id, gutenbergId: Number(id), en, vi });
    if (r.manifest && r.chapters) {
      const dir = join(outDir, "bilingual", id);
      mkdirSync(join(dir, "chapters"), { recursive: true });
      r.chapters.forEach((c) => writeFileSync(join(dir, "chapters", `${c.index}.json`), JSON.stringify(c)));
      writeFileSync(join(dir, "manifest.json"), JSON.stringify(r.manifest));
    }
    rows.push({ id, verdict: r.verdict, reasons: r.reasons, stats: r.stats, chapters: r.chapters?.length, ms: Date.now() - t0 });
  } catch (e) {
    rows.push({ id, verdict: "error", reasons: [(e as Error).message] });
  }
  const r = rows[rows.length - 1];
  console.log(`pg${id}: ${r.verdict}${r.reasons.length ? " — " + r.reasons.join("; ") : ""}`);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "report.json"), JSON.stringify(rows, null, 2));
const pct = (x?: number) => (x === undefined ? "" : `${(x * 100).toFixed(1)}%`);
const md = [
  "| Sách | Kết quả | Khối EN/VI | Ghép 1-1 | Gộp/tách | Không cặp | Phủ EN | Neo khớp | Nghi lệch | Chương | Lý do |",
  "|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows.map((r) => {
    const s = r.stats;
    return `| pg${r.id} | ${r.verdict} | ${s ? `${s.enBlocks}/${s.viBlocks}` : ""} | ${s?.beads["1-1"] ?? ""} | ${s ? s.beads["1-n"] + s.beads["n-1"] : ""} | ${s ? s.beads["1-0"] + s.beads["0-1"] : ""} | ${pct(s?.enCoverage)} | ${pct(s?.anchorAgreement)} | ${s?.shiftSuspects ?? ""} | ${r.chapters ?? ""} | ${r.reasons.join("; ")} |`;
  }),
];
writeFileSync(join(outDir, "report.md"), md.join("\n") + "\n");
const count = (v: string) => rows.filter((r) => r.verdict === v).length;
console.log(`\nok ${count("ok")} · review ${count("review")} · fail ${count("fail")} · thiếu EPUB gốc ${count("missing-en")} · lỗi ${count("error")}`);
console.log(`Báo cáo: ${join(outDir, "report.md")}`);
