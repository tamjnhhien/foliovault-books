import type { BookView } from "./types";

/** Lower-cases and strips accents so "marquez" finds "Márquez" and "dang" finds "Đặng". */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

type Searchable = Pick<BookView, "title" | "author" | "genre" | "tags" | "isbn">;

/** 0 = no match. Every word must match somewhere; title matches rank first. */
export function scoreBook(book: Searchable, query: string): number {
  const q = fold(query).trim();
  if (!q) return 1;
  const title = fold(book.title);
  const author = fold(book.author);
  const isbn = book.isbn ?? "";
  const rest = fold([book.genre, ...book.tags].join(" "));
  const digits = q.replace(/[\s-]/g, "");
  if (isbn && /^\d{3,}x?$/.test(digits) && isbn.toLowerCase().includes(digits)) return 90;

  let score = title.startsWith(q) ? 50 : 0;
  for (const word of q.split(/\s+/)) {
    if (title.includes(word)) score += 10;
    else if (author.includes(word)) score += 6;
    else if (rest.includes(word)) score += 3;
    else return 0;
  }
  return score;
}

export function searchBooks<T extends Searchable>(books: T[], query: string): T[] {
  if (!query.trim()) return books;
  return books
    .map((b) => [scoreBook(b, query), b] as const)
    .filter(([s]) => s > 0)
    .sort((a, b) => b[0] - a[0])
    .map(([, b]) => b);
}
