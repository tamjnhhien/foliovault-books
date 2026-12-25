import "server-only";
import { randomUUID } from "node:crypto";
import { BookIndex } from "@/lib/transfer";
import type { ImportBook, ImportShelf } from "@/lib/schemas";
import { db } from "./db";
import { isoDate } from "./queries";

export async function loadExport(): Promise<{ books: ImportBook[]; shelves: ImportShelf[] }> {
  const [books, shelves] = await Promise.all([
    db().book.findMany({
      orderBy: { createdAt: "asc" },
      include: { notes: { orderBy: { createdAt: "asc" } }, shelves: { include: { shelf: true } } },
    }),
    db().shelf.findMany({ orderBy: { name: "asc" }, select: { name: true, description: true } }),
  ]);
  return {
    shelves,
    books: books.map((b) => ({
      title: b.title,
      author: b.author,
      genre: b.genre,
      tags: b.tags,
      isbn: b.isbn,
      publishedYear: b.publishedYear,
      description: b.description,
      sourceUrl: b.sourceUrl,
      status: b.status,
      totalPages: b.totalPages,
      currentPage: b.currentPage,
      totalChapters: b.totalChapters,
      currentChapter: b.currentChapter,
      rating: b.rating,
      startedAt: isoDate(b.startedAt),
      finishedAt: isoDate(b.finishedAt),
      shelves: b.shelves.map((s) => s.shelf.name),
      notes: b.notes.map((n) => ({
        type: n.type,
        content: n.content,
        page: n.page,
        createdAt: n.createdAt.toISOString(),
      })),
    })),
  };
}

export async function findExisting() {
  return new BookIndex(await db().book.findMany({ select: { id: true, title: true, author: true, isbn: true } }));
}

const toDate = (s: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);

export function bookData({ startedAt, finishedAt, ...b }: Omit<ImportBook, "notes" | "shelves">) {
  return { ...b, startedAt: toDate(startedAt), finishedAt: toDate(finishedAt) };
}

function omitLinks(b: ImportBook): Omit<ImportBook, "notes" | "shelves"> {
  const fields: Partial<ImportBook> = { ...b };
  delete fields.notes;
  delete fields.shelves;
  return fields as Omit<ImportBook, "notes" | "shelves">;
}

/** All or nothing: any failure rolls the whole import back. */
export async function writeImport(books: ImportBook[], shelves: ImportShelf[], overwrite: boolean) {
  return db().$transaction(
    async (tx) => {
      const existing = new BookIndex(
        await tx.book.findMany({
          select: {
            id: true,
            title: true,
            author: true,
            isbn: true,
            notes: { select: { content: true, page: true, type: true } },
          },
        }),
      );
      const fresh: ReturnType<typeof bookRow>[] = [];
      const notes: {
        bookId: string;
        type: "QUOTE" | "NOTE";
        content: string;
        page: number | null;
        createdAt?: Date;
      }[] = [];
      const links: { bookId: string; shelf: string }[] = [];
      const updated = new Set<string>();
      let skipped = 0;

      function bookRow(id: string, b: ImportBook) {
        return { id, ...bookData(omitLinks(b)) };
      }

      for (const b of books) {
        const match = existing.find(b);
        if (match && (!overwrite || updated.has(match.id))) {
          skipped++;
          continue;
        }
        const id = match?.id ?? randomUUID();
        const row = bookRow(id, b);
        if (match) {
          updated.add(id);
          await tx.book.update({ where: { id }, data: { ...row, isbn: row.isbn ?? match.isbn } });
        } else fresh.push(row);

        const noteKey = (n: { type: string; page: number | null; content: string }) =>
          `${n.type}|${n.page}|${n.content}`;
        const have = new Set(match?.notes.map(noteKey));
        for (const n of b.notes) {
          if (have.has(noteKey(n))) continue;
          notes.push({ ...n, bookId: id, createdAt: n.createdAt ? new Date(n.createdAt) : undefined });
        }
        for (const shelf of b.shelves) links.push({ bookId: id, shelf });
      }

      await tx.book.createMany({ data: fresh });
      await tx.readingActivity.createMany({
        data: fresh.map((b) => ({ bookId: b.id, type: "ADDED" as const, toStatus: b.status })),
      });
      await tx.readingNote.createMany({ data: notes });

      // Shelf names match without regard to case, so "Essays" joins "essays".
      const shelfIds = new Map(
        (await tx.shelf.findMany({ select: { id: true, name: true } })).map((s) => [s.name.toLowerCase(), s.id]),
      );
      const wanted = [...shelves, ...links.map((l) => ({ name: l.shelf, description: null }))];
      for (const s of wanted) {
        if (shelfIds.has(s.name.toLowerCase())) continue;
        const created = await tx.shelf.create({ data: s });
        shelfIds.set(s.name.toLowerCase(), created.id);
      }
      await tx.shelfBook.createMany({
        data: links.map((l) => ({ bookId: l.bookId, shelfId: shelfIds.get(l.shelf.toLowerCase())! })),
        skipDuplicates: true,
      });
      return { added: fresh.length, updated: updated.size, skipped };
    },
    { timeout: 45_000, maxWait: 10_000 },
  );
}
