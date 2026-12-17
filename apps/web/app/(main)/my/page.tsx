import { MyLibraryView } from "@/components/library/MyLibraryView";
import { getContentSource } from "@/lib/server/content-source";

export default async function MyLibraryPage() {
  const catalog = await (await getContentSource()).listCatalog({ limit: 500 });
  return <MyLibraryView catalog={catalog} />;
}
