import "server-only";
import { cache } from "react";
import type { Book } from "@/generated/prisma/client";
import type { BookView } from "@/lib/types";
import { db } from "./db";

export const isoDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

export function toView(b: Book): BookView {
  return {
    id: b.id,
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
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

/** Shared by the page and the command palette within one request. */
export const getBooks = cache(async () => (await db().book.findMany({ orderBy: { updatedAt: "desc" } })).map(toView));

export const getShelves = cache(() =>
  db().shelf.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
);

export const getBook = cache((id: string) =>
  db().book.findUnique({
    where: { id },
    include: {
      notes: { orderBy: [{ page: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] },
      shelves: { select: { shelfId: true } },
      activities: { orderBy: { createdAt: "desc" }, take: 8 },
    },
  }),
);

export const getRecentActivity = () =>
  db().readingActivity.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
    include: { book: { select: { title: true } } },
  });

export const getShelvesWithBooks = () =>
  db().shelf.findMany({
    orderBy: { name: "asc" },
    include: { books: { orderBy: { addedAt: "asc" }, include: { book: true } } },
  });

export const getShelf = cache((id: string) =>
  db().shelf.findUnique({
    where: { id },
    include: { books: { orderBy: { addedAt: "asc" }, include: { book: true } } },
  }),
);

export const getNotes = () =>
  db().readingNote.findMany({
    orderBy: { createdAt: "desc" },
    include: { book: { select: { id: true, title: true, author: true } } },
  });
