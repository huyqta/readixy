/**
 * Sinh dữ liệu MẪU cho môi trường dev (samples/books, samples/dictionary).
 * Văn bản tiếng Anh: public domain (Aesop — bản Townsend 1867; Jane Austen 1813, trích chương 1).
 * Bản tiếng Việt: dịch minh họa cho dev, KHÔNG phải bản dịch phát hành.
 * Dùng: pnpm tsx scripts/build-samples.ts
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { BookManifest, Chapter, DictBundle, DictEntry } from "../packages/content-schema/src/index.ts";
import { splitSentences } from "../packages/content-schema/src/sentences.ts";

type Pair = [en: string, vi: string];
interface SampleBook {
  meta: Omit<BookManifest, "schema_version" | "chapters" | "word_count">;
  chapters: { title: { en: string; vi: string }; paragraphs: Pair[] }[];
}

const books: SampleBook[] = [
  {
    meta: {
      book_id: "aesop-fables-sample",
      gutenberg_id: 21,
      title: { en: "Aesop's Fables (Sample)", vi: "Truyện ngụ ngôn Aesop (Bản mẫu)" },
      author: "Aesop",
      cefr_level: "A2",
      categories: ["fiction/fable/classic"],
      translation: { lang: "vi", translator: "Readixy (dev sample)", license: "sample" },
    },
    chapters: [
      {
        title: { en: "The Fox and the Grapes", vi: "Cáo và chùm nho" },
        paragraphs: [
          [
            "A famished Fox saw some clusters of ripe black grapes hanging from a trellised vine. She resorted to all her tricks to get at them, but wearied herself in vain, for she could not reach them.",
            "Một cô Cáo đói lả nhìn thấy mấy chùm nho đen chín mọng treo lủng lẳng trên giàn. Cáo dùng đủ mọi mưu mẹo để với tới, nhưng chỉ tự làm mình mệt lử, vì không tài nào chạm được.",
          ],
          [
            "At last she turned away, hiding her disappointment and saying: “The Grapes are sour, and not ripe as I thought.”",
            "Cuối cùng Cáo quay đi, giấu nỗi thất vọng và nói: “Nho còn chua, chẳng chín như mình tưởng.”",
          ],
        ],
      },
      {
        title: { en: "The Hare and the Tortoise", vi: "Thỏ và Rùa" },
        paragraphs: [
          [
            "A Hare one day ridiculed the short feet and slow pace of the Tortoise, who replied, laughing: “Though you be swift as the wind, I will beat you in a race.”",
            "Một hôm, Thỏ chế giễu đôi chân ngắn và dáng đi chậm chạp của Rùa. Rùa cười đáp: “Dù anh nhanh như gió, tôi vẫn sẽ thắng anh trong một cuộc đua.”",
          ],
          [
            "The Hare, believing her assertion to be simply impossible, assented to the proposal; and they agreed that the Fox should choose the course and fix the goal.",
            "Thỏ tin rằng lời khẳng định ấy là điều không thể, nên nhận lời ngay; hai bên thỏa thuận để Cáo chọn đường đua và cắm đích.",
          ],
          [
            "On the day appointed for the race the two started together. The Tortoise never for a moment stopped, but went on with a slow but steady pace straight to the end of the course.",
            "Đến ngày đã hẹn, cả hai cùng xuất phát. Rùa không dừng lại lấy một khắc, cứ chậm mà chắc tiến thẳng tới cuối đường đua.",
          ],
          [
            "The Hare, lying down by the wayside, fell fast asleep. At last waking up, and moving as fast as he could, he saw the Tortoise had reached the goal, and was comfortably dozing after her fatigue.",
            "Thỏ thì nằm nghỉ bên vệ đường rồi ngủ say. Khi tỉnh dậy và chạy hết tốc lực, Thỏ thấy Rùa đã về đích và đang thong thả chợp mắt sau chặng đường mệt nhọc.",
          ],
          ["Slow but steady wins the race.", "Chậm mà chắc thì thắng cuộc."],
        ],
      },
      {
        title: { en: "The Ants and the Grasshopper", vi: "Đàn Kiến và Châu Chấu" },
        paragraphs: [
          [
            "The Ants were spending a fine winter's day drying grain collected in the summertime. A Grasshopper, perishing with famine, passed by and earnestly begged for a little food.",
            "Vào một ngày đông đẹp trời, đàn Kiến đang phơi chỗ thóc gom được từ mùa hè. Một chú Châu Chấu đói lả đi ngang qua và tha thiết xin một chút thức ăn.",
          ],
          [
            "The Ants inquired of him, “Why did you not treasure up food during the summer?” He replied, “I had not leisure enough. I passed the days in singing.”",
            "Đàn Kiến hỏi: “Sao mùa hè anh không để dành thức ăn?” Châu Chấu đáp: “Tôi chẳng có thời gian rảnh. Tôi mải ca hát suốt ngày.”",
          ],
          [
            "They then said in derision: “If you were foolish enough to sing all the summer, you must dance supperless to bed in the winter.”",
            "Đàn Kiến bèn chế nhạo: “Nếu anh dại dột ca hát suốt mùa hè, thì mùa đông anh đành nhảy múa rồi nhịn đói đi ngủ thôi.”",
          ],
        ],
      },
    ],
  },
  {
    meta: {
      book_id: "pride-and-prejudice-sample",
      gutenberg_id: 1342,
      title: { en: "Pride and Prejudice (Sample)", vi: "Kiêu hãnh và Định kiến (Bản mẫu)" },
      author: "Jane Austen",
      cefr_level: "B2",
      categories: ["fiction/classic/romance"],
      translation: { lang: "vi", translator: "Readixy (dev sample)", license: "sample" },
    },
    chapters: [
      {
        title: { en: "Chapter 1", vi: "Chương 1" },
        paragraphs: [
          [
            "It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.",
            "Ai cũng thừa nhận một chân lý rằng một người đàn ông độc thân có tài sản lớn ắt hẳn đang cần một người vợ.",
          ],
          [
            "However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.",
            "Dù cảm nghĩ hay quan điểm của người đàn ông ấy chẳng mấy ai biết khi anh ta mới đến một vùng, chân lý này đã in sâu trong đầu các gia đình quanh đó đến mức anh ta được xem là tài sản chính đáng của cô con gái nào đó trong nhà họ.",
          ],
          [
            "“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”",
            "“Ông Bennet thân mến,” một hôm bà vợ nói với ông, “ông đã nghe tin trang viên Netherfield cuối cùng cũng có người thuê chưa?”",
          ],
          ["Mr. Bennet replied that he had not.", "Ông Bennet đáp rằng ông chưa nghe."],
          [
            "“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”",
            "“Có người thuê rồi đấy,” bà đáp lại; “vì bà Long vừa ghé qua đây và kể cho tôi nghe hết mọi chuyện.”",
          ],
          ["Mr. Bennet made no answer.", "Ông Bennet không trả lời."],
          [
            "“Do you not want to know who has taken it?” cried his wife impatiently.",
            "“Ông không muốn biết ai đã thuê sao?” bà vợ sốt ruột kêu lên.",
          ],
          [
            "“You want to tell me, and I have no objection to hearing it.”",
            "“Bà muốn kể cho tôi, và tôi chẳng phản đối việc nghe đâu.”",
          ],
          ["This was invitation enough.", "Thế là đủ để bà bắt đầu."],
          [
            "“Why, my dear, you must know, Mrs. Long says that Netherfield is taken by a young man of large fortune from the north of England; that he came down on Monday in a chaise and four to see the place, and was so much delighted with it, that he agreed with Mr. Morris immediately; that he is to take possession before Michaelmas, and some of his servants are to be in the house by the end of next week.”",
            "“Ông nhà ơi, ông phải biết là bà Long bảo Netherfield được một chàng trai trẻ giàu có ở miền bắc nước Anh thuê; rằng anh ta đến hôm thứ Hai trên cỗ xe bốn ngựa để xem chỗ ấy, và thích đến nỗi đồng ý ngay với ông Morris; rằng anh ta sẽ dọn vào trước lễ Thánh Michael, và vài người hầu sẽ có mặt ở nhà vào cuối tuần sau.”",
          ],
          ["“What is his name?”", "“Anh ta tên gì?”"],
          ["“Bingley.”", "“Bingley.”"],
          ["“Is he married or single?”", "“Anh ta đã có vợ hay còn độc thân?”"],
          [
            "“Oh! Single, my dear, to be sure! A single man of large fortune; four or five thousand a year. What a fine thing for our girls!”",
            "“Ồ! Độc thân chứ, ông nhà! Một người độc thân giàu có; bốn năm nghìn bảng mỗi năm. Thật tốt cho các con gái nhà mình!”",
          ],
        ],
      },
    ],
  },
];

/** Sách chỉ có bản dịch tiếng Việt — mô phỏng dữ liệu EPUB hiện tại trên R2 (chưa có tiếng Anh song song). */
const viOnlyChapter: Chapter = {
  schema_version: 1,
  book_id: "vi-only-sample",
  index: 0,
  paragraphs: [
    { id: "s1p1", type: "text", vi: "Đây là một chương mẫu chỉ có bản tiếng Việt, giống các sách EPUB hiện có trên kho.¹" },
    { id: "s1p2", type: "separator" },
    { id: "s1p3", type: "text", vi: "Khi có văn bản tiếng Anh song song, sách sẽ tự bật chế độ đọc song ngữ và tra từ." },
    { id: "s1p4", type: "heading", vi: "Chú thích" },
    { id: "s1p5", type: "note", vi: "[1] Ví dụ về chú thích cuối chương." },
  ].map((p) => (p.vi ? { ...p, sentences: { vi: splitSentences(p.vi) } } : p)) as Chapter["paragraphs"],
};
const viOnlyManifest: BookManifest = {
  schema_version: 1,
  book_id: "vi-only-sample",
  title: { vi: "Sách chỉ có tiếng Việt (Bản mẫu)" },
  author: "Readixy",
  languages: ["vi"],
  categories: [],
  translation: { lang: "vi", translator: "Readixy (dev sample)", license: "sample" },
  chapters: [{ index: 0, id: "s1", title: { vi: "Chương mẫu" }, path: "chapters/0.json" }],
};

/* Từ điển mẫu: [headword, cefr, pos, ipa(us), nghĩa Việt, forms?] — mô phỏng định dạng Oxford 5000 + MW. */
type Row = [string, DictEntry["cefr"] | null, string, string, string, string[]?];
const dictRows: Row[] = [
  ["fox", "B1", "noun", "/fɑːks/", "con cáo"],
  ["grape", "A2", "noun", "/ɡreɪp/", "quả nho"],
  ["cluster", "C1", "noun", "/ˈklʌstər/", "chùm, cụm"],
  ["ripe", "B2", "adjective", "/raɪp/", "chín (quả)"],
  ["hang", "A2", "verb", "/hæŋ/", "treo, lủng lẳng", ["hung", "hanged"]],
  ["vine", "C1", "noun", "/vaɪn/", "cây nho, dây leo"],
  ["trick", "B1", "noun", "/trɪk/", "mánh khóe, mưu mẹo"],
  ["reach", "A2", "verb", "/riːtʃ/", "với tới, đạt tới"],
  ["vain", "C1", "adjective", "/veɪn/", "vô ích (in vain: uổng công)"],
  ["sour", "B2", "adjective", "/ˈsaʊər/", "chua"],
  ["disappointment", "B2", "noun", "/ˌdɪsəˈpɔɪntmənt/", "sự thất vọng"],
  ["hide", "A2", "verb", "/haɪd/", "giấu, che giấu", ["hid", "hidden"]],
  ["turn", "A1", "verb", "/tɜːrn/", "quay, xoay; rẽ"],
  ["hare", null, "noun", "/her/", "thỏ rừng"],
  ["tortoise", null, "noun", "/ˈtɔːrtəs/", "con rùa (trên cạn)"],
  ["ridicule", "C1", "verb", "/ˈrɪdɪkjuːl/", "chế giễu, nhạo báng"],
  ["pace", "B2", "noun", "/peɪs/", "nhịp bước, tốc độ"],
  ["swift", "C1", "adjective", "/swɪft/", "nhanh, mau lẹ"],
  ["wind", "A2", "noun", "/wɪnd/", "gió"],
  ["beat", "A2", "verb", "/biːt/", "đánh bại, thắng", ["beaten"]],
  ["race", "A2", "noun", "/reɪs/", "cuộc đua"],
  ["believe", "A1", "verb", "/bɪˈliːv/", "tin, tin tưởng"],
  ["assertion", "C1", "noun", "/əˈsɜːrʃn/", "lời khẳng định"],
  ["impossible", "A2", "adjective", "/ɪmˈpɑːsəbl/", "không thể"],
  ["proposal", "B2", "noun", "/prəˈpoʊzl/", "lời đề nghị, đề xuất"],
  ["agree", "A1", "verb", "/əˈɡriː/", "đồng ý"],
  ["choose", "A1", "verb", "/tʃuːz/", "chọn", ["chose", "chosen"]],
  ["course", "A2", "noun", "/kɔːrs/", "đường đua; khóa học"],
  ["goal", "A2", "noun", "/ɡoʊl/", "đích; mục tiêu"],
  ["appoint", "B2", "verb", "/əˈpɔɪnt/", "định, chỉ định (appointed: đã hẹn)"],
  ["steady", "B2", "adjective", "/ˈstedi/", "đều đặn, vững vàng"],
  ["slow", "A1", "adjective", "/sloʊ/", "chậm"],
  ["wayside", null, "noun", "/ˈweɪsaɪd/", "vệ đường"],
  ["asleep", "B1", "adjective", "/əˈsliːp/", "đang ngủ (fall asleep: ngủ thiếp đi)"],
  ["wake", "A2", "verb", "/weɪk/", "thức dậy", ["woke", "woken"]],
  ["comfortably", "B1", "adverb", "/ˈkʌmftəbli/", "một cách thoải mái"],
  ["doze", null, "verb", "/doʊz/", "ngủ gà, chợp mắt"],
  ["fatigue", "C1", "noun", "/fəˈtiːɡ/", "sự mệt mỏi"],
  ["win", "A1", "verb", "/wɪn/", "thắng", ["won"]],
  ["ant", "A2", "noun", "/ænt/", "con kiến"],
  ["grasshopper", null, "noun", "/ˈɡræshɑːpər/", "con châu chấu"],
  ["grain", "B2", "noun", "/ɡreɪn/", "hạt ngũ cốc, thóc"],
  ["collect", "A2", "verb", "/kəˈlekt/", "thu gom, sưu tầm"],
  ["summer", "A1", "noun", "/ˈsʌmər/", "mùa hè"],
  ["winter", "A1", "noun", "/ˈwɪntər/", "mùa đông"],
  ["famine", "C1", "noun", "/ˈfæmɪn/", "nạn đói"],
  ["earnestly", null, "adverb", "/ˈɜːrnɪstli/", "một cách tha thiết"],
  ["beg", "B2", "verb", "/beɡ/", "van xin, cầu xin"],
  ["food", "A1", "noun", "/fuːd/", "thức ăn"],
  ["inquire", "C1", "verb", "/ɪnˈkwaɪər/", "hỏi, dò hỏi"],
  ["treasure", "B2", "verb", "/ˈtreʒər/", "trân trọng; (treasure up) tích trữ"],
  ["leisure", "B2", "noun", "/ˈliːʒər/", "thời gian rảnh"],
  ["sing", "A1", "verb", "/sɪŋ/", "hát", ["sang", "sung"]],
  ["derision", null, "noun", "/dɪˈrɪʒn/", "sự chế nhạo"],
  ["foolish", "B2", "adjective", "/ˈfuːlɪʃ/", "dại dột, ngốc nghếch"],
  ["dance", "A1", "verb", "/dæns/", "nhảy múa"],
  ["truth", "B1", "noun", "/truːθ/", "sự thật, chân lý"],
  ["universally", "C1", "adverb", "/ˌjuːnɪˈvɜːrsəli/", "một cách phổ biến, ai cũng"],
  ["acknowledge", "B2", "verb", "/əkˈnɑːlɪdʒ/", "thừa nhận"],
  ["single", "A2", "adjective", "/ˈsɪŋɡl/", "độc thân; đơn lẻ"],
  ["possession", "B2", "noun", "/pəˈzeʃn/", "sự sở hữu; tài sản"],
  ["fortune", "B2", "noun", "/ˈfɔːrtʃən/", "gia tài, của cải; vận may"],
  ["wife", "A1", "noun", "/waɪf/", "vợ", ["wives"]],
  ["feeling", "A2", "noun", "/ˈfiːlɪŋ/", "cảm xúc, cảm giác"],
  ["view", "A2", "noun", "/vjuː/", "quan điểm; quang cảnh"],
  ["neighbourhood", "A2", "noun", "/ˈneɪbərhʊd/", "khu vực lân cận, hàng xóm"],
  ["fix", "A2", "verb", "/fɪks/", "gắn chặt; sửa chữa"],
  ["mind", "A2", "noun", "/maɪnd/", "tâm trí"],
  ["surrounding", "B2", "adjective", "/səˈraʊndɪŋ/", "xung quanh"],
  ["family", "A1", "noun", "/ˈfæməli/", "gia đình"],
  ["rightful", null, "adjective", "/ˈraɪtfl/", "chính đáng, hợp pháp"],
  ["property", "B1", "noun", "/ˈprɑːpərti/", "tài sản"],
  ["daughter", "A1", "noun", "/ˈdɔːtər/", "con gái"],
  ["dear", "A2", "adjective", "/dɪr/", "thân mến"],
  ["hear", "A1", "verb", "/hɪr/", "nghe", ["heard"]],
  ["tell", "A1", "verb", "/tel/", "kể, nói cho biết", ["told"]],
  ["answer", "A1", "noun", "/ˈænsər/", "câu trả lời"],
  ["impatiently", "B2", "adverb", "/ɪmˈpeɪʃntli/", "một cách sốt ruột"],
  ["objection", "C1", "noun", "/əbˈdʒekʃn/", "sự phản đối"],
  ["invitation", "A2", "noun", "/ˌɪnvɪˈteɪʃn/", "lời mời"],
  ["young", "A1", "adjective", "/jʌŋ/", "trẻ"],
  ["large", "A1", "adjective", "/lɑːrdʒ/", "lớn, rộng"],
  ["north", "A1", "noun", "/nɔːrθ/", "phía bắc"],
  ["delighted", "B1", "adjective", "/dɪˈlaɪtɪd/", "vui mừng, hài lòng"],
  ["immediately", "A2", "adverb", "/ɪˈmiːdiətli/", "ngay lập tức"],
  ["servant", "B2", "noun", "/ˈsɜːrvənt/", "người hầu"],
  ["married", "A1", "adjective", "/ˈmærid/", "đã kết hôn"],
  ["girl", "A1", "noun", "/ɡɜːrl/", "cô gái, con gái"],
  ["laugh", "A2", "verb", "/læf/", "cười"],
  ["reply", "A2", "verb", "/rɪˈplaɪ/", "đáp lại, trả lời"],
  ["know", "A1", "verb", "/noʊ/", "biết", ["knew", "known"]],
  ["fall", "A2", "verb", "/fɔːl/", "ngã; rơi vào (fall asleep)", ["fell", "fallen"]],
];

async function main() {
  const out = join(import.meta.dirname, "..", "samples");
  for (const book of books) {
    const dir = join(out, "books", book.meta.book_id);
    await mkdir(join(dir, "chapters"), { recursive: true });
    let total = 0;
    const refs = [];
    for (const [index, ch] of book.chapters.entries()) {
      const paragraphs = ch.paragraphs.map(([en, vi], i) => ({
        id: `c${index + 1}p${String(i + 1).padStart(4, "0")}`,
        type: "text" as const,
        en,
        vi,
        sentences: { en: splitSentences(en), vi: splitSentences(vi) },
      }));
      const words = paragraphs.reduce((n, p) => n + p.en.split(/\s+/).length, 0);
      total += words;
      const chapter: Chapter = { schema_version: 1, book_id: book.meta.book_id, index, paragraphs };
      await writeFile(join(dir, "chapters", `${index}.json`), JSON.stringify(chapter, null, 2) + "\n");
      refs.push({ index, id: `ch-${index + 1}`, title: ch.title, word_count: words, path: `chapters/${index}.json` });
    }
    const manifest: BookManifest = { schema_version: 1, ...book.meta, languages: ["en", "vi"], word_count: total, chapters: refs };
    await writeFile(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  }

  const viDir = join(out, "books", viOnlyManifest.book_id);
  await mkdir(join(viDir, "chapters"), { recursive: true });
  await writeFile(join(viDir, "manifest.json"), JSON.stringify(viOnlyManifest, null, 2) + "\n");
  await writeFile(join(viDir, "chapters", "0.json"), JSON.stringify(viOnlyChapter, null, 2) + "\n");

  const entries: DictEntry[] = dictRows.map(([headword, cefr, pos, ipa, vi, forms]) => ({
    headword,
    ...(cefr ? { cefr } : {}),
    pos: [pos],
    ipa: { us: ipa },
    forms: forms ?? [],
    senses: [{ pos, vi }],
    source: "sample",
  }));
  const bundle: DictBundle = { version: "sample-1", entries };
  await mkdir(join(out, "dictionary"), { recursive: true });
  await writeFile(join(out, "dictionary", "en-vi.json"), JSON.stringify(bundle) + "\n");
  console.log(`Đã sinh ${books.length} sách, ${entries.length} mục từ điển → ${out}`);
}

await main();
