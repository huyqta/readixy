import { cefrLevelSchema } from "@readixy/content-schema";
import { LibraryView } from "@/components/library/LibraryView";
import { isBookCategory } from "@/lib/categories";
import { getContentSource } from "@/lib/server/content-source";

export default async function LibraryPage({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : undefined;
  const level = cefrLevelSchema.safeParse(sp.level).data;
  const category = typeof sp.category === "string" && isBookCategory(sp.category) ? sp.category : undefined;
  const books = await (await getContentSource()).listCatalog({ q, level, category });
  return (
    <>
      <h1 className="sr-only">Thư viện</h1>
      <LibraryView books={books} q={q} level={level} category={category} />
    </>
  );
}
