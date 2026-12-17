export const BOOK_SHELVES = [
  { id: "reading", label: "Đang đọc" },
  { id: "want", label: "Muốn đọc" },
  { id: "finished", label: "Đã đọc" },
] as const;

export type BookShelf = (typeof BOOK_SHELVES)[number]["id"];

export interface UserBookEntry {
  bookId: string;
  shelf: BookShelf;
  isFavorite: boolean;
  updatedAt: number;
}
