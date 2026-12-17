import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthContext, getCurrentUser } from "@/lib/server/auth";
import type { BookShelf, UserBookEntry } from "@/lib/library-types";

const shelfSchema = z.enum(["reading", "want", "finished"]);
const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("upsert").default("upsert"),
    bookId: z.string().min(1),
    shelf: shelfSchema.optional(),
    isFavorite: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("remove"),
    bookId: z.string().min(1),
  }),
]);

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { db } = await getAuthContext();
  if (!db) return NextResponse.json({ items: [] satisfies UserBookEntry[] });

  const { results } = await db
    .prepare("SELECT book_id, shelf, is_favorite, updated_at FROM user_books WHERE user_id = ?1 ORDER BY updated_at DESC")
    .bind(user.id)
    .all<{ book_id: string; shelf: string; is_favorite: number; updated_at: number }>();

  const items: UserBookEntry[] = results.map((r) => ({
    bookId: r.book_id,
    shelf: (shelfSchema.safeParse(r.shelf).data ?? "want") as BookShelf,
    isFavorite: Boolean(r.is_favorite),
    updatedAt: Number(r.updated_at),
  }));
  return NextResponse.json({ items }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = postSchema.safeParse(raw ? { action: raw.action ?? "upsert", ...raw } : null);
  if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });

  const { db } = await getAuthContext();
  if (!db) return NextResponse.json({ ok: true, localOnly: true });

  const body = parsed.data;
  if (body.action === "remove") {
    await db.prepare("DELETE FROM user_books WHERE user_id = ?1 AND book_id = ?2").bind(user.id, body.bookId).run();
    return NextResponse.json({ ok: true });
  }

  const existing = await db
    .prepare("SELECT shelf, is_favorite FROM user_books WHERE user_id = ?1 AND book_id = ?2")
    .bind(user.id, body.bookId)
    .first<{ shelf: string; is_favorite: number }>();

  const shelf = body.shelf ?? (shelfSchema.safeParse(existing?.shelf).data ?? "want");
  const isFavorite = body.isFavorite ?? Boolean(existing?.is_favorite);
  const now = Date.now();

  await db
    .prepare(
      `INSERT INTO user_books (user_id, book_id, shelf, is_favorite, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(user_id, book_id) DO UPDATE SET shelf = excluded.shelf, is_favorite = excluded.is_favorite, updated_at = excluded.updated_at`,
    )
    .bind(user.id, body.bookId, shelf, isFavorite ? 1 : 0, now)
    .run();

  return NextResponse.json({
    item: { bookId: body.bookId, shelf, isFavorite, updatedAt: now } satisfies UserBookEntry,
  });
}
