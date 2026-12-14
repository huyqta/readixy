import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/reader/Reader";
import { getContentSource } from "@/lib/server/content-source";

export async function generateMetadata({ params }: PageProps<"/read/[bookId]">): Promise<Metadata> {
  const manifest = await (await getContentSource()).getManifest((await params).bookId);
  return { title: manifest ? (manifest.title.vi ?? manifest.title.en) : "Không tìm thấy sách" };
}

export default async function ReadPage({ params, searchParams }: PageProps<"/read/[bookId]">) {
  const { bookId } = await params;
  const { c } = await searchParams;
  const manifest = await (await getContentSource()).getManifest(bookId);
  if (!manifest) notFound();
  const requested = typeof c === "string" && /^\d+$/.test(c) ? Number(c) : undefined;
  return (
    <Reader
      manifest={manifest}
      requestedChapter={requested !== undefined && requested < manifest.chapters.length ? requested : undefined}
    />
  );
}
