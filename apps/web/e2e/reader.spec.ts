import { expect, test } from "@playwright/test";

test("thư viện liệt kê sách mẫu và lọc theo trình độ", async ({ page }) => {
  await page.goto("/");
  const book = (name: string) => page.getByRole("link", { name: new RegExp(name) });
  await expect(book("Truyện ngụ ngôn Aesop")).toBeVisible();
  await expect(book("Kiêu hãnh và Định kiến")).toBeVisible();
  await page.goto("/?level=B2");
  await expect(book("Kiêu hãnh và Định kiến")).toBeVisible();
  await expect(book("Truyện ngụ ngôn Aesop")).toHaveCount(0);
});

test("đọc → tra từ → học từ → Memory Highlight → ôn tập", async ({ page, isMobile }) => {
  await page.goto("/read/aesop-fables-sample");
  await expect(page.getByRole("heading", { name: "The Fox and the Grapes" })).toBeVisible();

  const viText = page.getByText("Một cô Cáo đói lả", { exact: false });
  if (isMobile) {
    // Mobile mặc định là Peek: bản dịch ẩn cho tới khi bấm VI.
    await expect(viText).toBeHidden();
    await page.getByRole("button", { name: "Xem bản dịch" }).first().click();
    await expect(viText).toBeVisible();
  } else {
    // Desktop mặc định song song: bản dịch hiện cạnh bản gốc.
    await expect(viText).toBeVisible();
  }

  // Chạm vào "grapes" (số nhiều) → từ điển trả về "grape".
  await page.locator('[data-w="grapes"]').first().click();
  const popup = page.getByRole("dialog", { name: "Nghĩa của từ grapes" });
  await expect(popup.getByText("quả nho")).toBeVisible();
  await expect(popup.getByText("A2", { exact: true })).toBeVisible();
  await popup.getByRole("button", { name: "Học từ này" }).click();
  await expect(popup.getByText("Đã lưu vào bộ thẻ")).toBeVisible();
  await popup.getByRole("button", { name: "Đóng" }).click();

  // Mọi lần xuất hiện của grape/Grapes đều được gạch chân "đang học".
  await expect(page.locator('[data-w="Grapes"]')).toHaveClass(/w-learning/);

  // Ôn tập: 1 thẻ đến hạn, chấm "Tốt" → hết hàng đợi.
  await page.goto("/review");
  await expect(page.getByText("grape", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: /Hiện nghĩa/ }).click();
  await page.getByRole("button", { name: /^Tốt/ }).click();
  await expect(page.getByText(/Xong 1 thẻ/)).toBeVisible();
});

test("ghi nhớ vị trí đọc và mở lại đúng chương", async ({ page }) => {
  await page.goto("/read/aesop-fables-sample?c=1");
  await expect(page.getByRole("heading", { name: "The Hare and the Tortoise" })).toBeVisible();
  await page.locator('[data-pid="c2p0004"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(900); // debounce lưu tiến độ
  await page.goto("/read/aesop-fables-sample");
  await expect(page.getByRole("heading", { name: "The Hare and the Tortoise" })).toBeVisible();
  await expect(page).toHaveURL(/c=1/);
  await page.goto("/");
  await expect(page.getByText("Đọc tiếp")).toBeVisible();
});

test("cài đặt: đổi theme tối và chế độ đơn ngữ tiếng Việt", async ({ page }) => {
  await page.goto("/read/pride-and-prejudice-sample");
  await page.getByRole("button", { name: "Cài đặt hiển thị" }).click();
  await page.getByRole("button", { name: "Theme Tối" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("dialog").getByRole("button", { name: "Đơn ngữ" }).click();
  await page.getByRole("button", { name: "Tiếng Việt" }).click();
  await expect(page.getByText("Ai cũng thừa nhận một chân lý")).toBeVisible();
  await expect(page.getByText("It is a truth universally acknowledged")).toHaveCount(0);
});

test("sách chỉ có tiếng Việt: hiện bản dịch, ẩn công cụ song ngữ, có chú thích & dấu ngắt", async ({ page }) => {
  await page.goto("/read/vi-only-sample");
  await expect(page.getByText("Đây là một chương mẫu chỉ có bản tiếng Việt", { exact: false })).toBeVisible();
  await expect(page.getByText("Sách này hiện chỉ có bản tiếng Việt", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Chế độ đọc")).toHaveCount(0);
  await expect(page.locator("[data-w]")).toHaveCount(0);
  await expect(page.getByText("* * *")).toBeVisible();
  await expect(page.getByText("[1] Ví dụ về chú thích cuối chương.")).toBeVisible();
  await page.getByRole("button", { name: "Cài đặt hiển thị" }).click();
  await expect(page.getByRole("dialog").getByText("Chế độ đọc")).toHaveCount(0);
});

test("API nội dung: không có phiên hoặc gọi từ trang khác thì bị chặn", async ({ request, page }) => {
  // gọi thẳng như một script cào dữ liệu
  const direct = await request.get("/api/books/aesop-fables-sample/chapters/0");
  expect(direct.status()).toBe(401);
  expect(await direct.json()).toMatchObject({ code: "session" });
  const forged = await request.get("/api/books/aesop-fables-sample/chapters/0", { headers: { "Sec-Fetch-Site": "cross-site" } });
  expect(forged.status()).toBe(403);
  const session = await request.post("/api/session", { headers: { Origin: "https://evil.example" } });
  expect(session.status()).toBe(403);
  // trong app: tự xin phiên, đọc bình thường; nội dung không cho cache chung
  const chapter = page.waitForResponse((r) => r.url().includes("/chapters/0") && r.status() === 200);
  await page.goto("/read/aesop-fables-sample");
  expect((await chapter).headers()["cache-control"]).toBe("private, max-age=3600");
  await expect(page.getByRole("heading", { name: "The Fox and the Grapes" })).toBeVisible();
});
