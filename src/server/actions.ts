"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { applyProgress, applyStatus, type ProgressChange } from "@/lib/progress";
import {
  bookSchema,
  dateSchema,
  fieldErrors,
  idSchema,
  noteSchema,
  progressSchema,
  ratingSchema,
  shelfSchema,
  statusSchema,
} from "@/lib/schemas";
import { parseImport, type Format, type ImportIssue } from "@/lib/transfer";
import { STATUSES, type ActionResult, type BookView, type ReadingState, type Status } from "@/lib/types";
import { db } from "./db";
import { toView } from "./queries";
import { bookData, findExisting, writeImport } from "./transfer";

/** Runs a mutation, refreshes every page, and turns failures into readable messages. */
async function run<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await work();
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message, fieldErrors: e.fields };
    if (e instanceof z.ZodError) {
      const fields = fieldErrors(e);
      return { ok: false, error: Object.values(fields)[0] ?? "Check the form and try again.", fieldErrors: fields };
    }
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2025" || e.code === "P2003")
        return { ok: false, error: "That item no longer exists. Reload the page." };
      if (e.code === "P2002") {
        // Only ISBN and shelf name are unique.
        return { ok: false, error: "That ISBN or shelf name is already in use." };
      }
    }
    console.error(e);
    return { ok: false, error: "The change was not saved. Check the database connection and try again." };
  }
}

class UserError extends Error {
  constructor(
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

async function assertIsbnFree(isbn: string | null, ownId?: string) {
  if (!isbn) return;
  const other = await db().book.findUnique({ where: { isbn }, select: { id: true, title: true } });
  if (other && other.id !== ownId) {
    const message = `"${other.title}" already has this ISBN`;
    throw new UserError(message, { isbn: message });
  }
}

/** Fills in what a status implies, so a finished book is always on its last page. */
function settle<T extends ReadingState>(b: T, today: string): T {
  if (b.status === "FINISHED")
    return {
      ...b,
      currentPage: b.totalPages,
      currentChapter: b.totalChapters ?? b.currentChapter,
      finishedAt: b.finishedAt ?? today,
    };
  return { ...b, finishedAt: null, startedAt: b.status === "READING" ? (b.startedAt ?? today) : b.startedAt };
}

export async function createBook(input: unknown, today: string): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const book = settle(bookSchema.parse(input), dateSchema.parse(today));
    await assertIsbnFree(book.isbn);
    return db().book.create({
      data: { ...bookData(book), activities: { create: { type: "ADDED", toStatus: book.status } } },
      select: { id: true },
    });
  });
}

export async function updateBook(id: string, input: unknown, today: string): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const book = settle(bookSchema.parse(input), dateSchema.parse(today));
    await assertIsbnFree(book.isbn, idSchema.parse(id));
    return withBook(id, async (tx, before) => {
      if (book.status !== before.status || book.currentPage !== before.currentPage) {
        await logChange(tx, before, { ...before, ...book });
      }
      return tx.book.update({ where: { id }, data: bookData(book), select: { id: true } });
    });
  });
}

export async function deleteBook(id: string): Promise<ActionResult> {
  return run(async () => {
    await db().book.delete({ where: { id: idSchema.parse(id) } });
    return undefined;
  });
}

type Tx = Prisma.TransactionClient;

/** Locks the row first, so two quick taps never overwrite each other. */
async function withBook<T>(id: string, work: (tx: Tx, book: BookView) => Promise<T>): Promise<T> {
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "Book" WHERE id = ${idSchema.parse(id)} FOR UPDATE`;
    const book = await tx.book.findUnique({ where: { id } });
    if (!book) throw new UserError("That book no longer exists. Reload the page.");
    return work(tx, toView(book));
  });
}

const readingState = (b: BookView | ReadingState) => ({
  status: b.status,
  currentPage: b.currentPage,
  currentChapter: b.currentChapter,
  startedAt: b.startedAt,
  finishedAt: b.finishedAt,
});

const stateData = (
  b: Pick<ReadingState, "status" | "currentPage" | "currentChapter" | "startedAt" | "finishedAt">,
) => ({
  ...b,
  startedAt: b.startedAt ? new Date(b.startedAt) : null,
  finishedAt: b.finishedAt ? new Date(b.finishedAt) : null,
});

const logChange = (tx: Tx, before: BookView, after: BookView) =>
  tx.readingActivity.create({
    data: {
      bookId: before.id,
      type: after.status !== before.status ? "STATUS" : "PROGRESS",
      fromPage: before.currentPage,
      toPage: after.currentPage,
      toStatus: after.status !== before.status ? after.status : null,
      previous: readingState(before),
    },
    select: { id: true },
  });

type Moved = { book: BookView; activityId: string | null };

async function move(id: string, change: (b: BookView) => BookView): Promise<Moved> {
  return withBook(id, async (tx, before) => {
    const after = change(before);
    if (after === before) return { book: before, activityId: null };
    const log = await logChange(tx, before, after);
    const saved = await tx.book.update({ where: { id }, data: stateData(readingState(after)) });
    return { book: toView(saved), activityId: log.id };
  });
}

export async function updateProgress(id: string, change: ProgressChange, today: string): Promise<ActionResult<Moved>> {
  return run(async () => {
    const c = progressSchema.parse(change);
    const t = dateSchema.parse(today);
    return move(id, (b) => {
      if (c.kind === "page" && c.value > b.totalPages)
        throw new UserError(`This book has ${b.totalPages} pages. Enter a page from 0 to ${b.totalPages}.`);
      return applyProgress(b, c, t);
    });
  });
}

export async function setStatus(id: string, status: Status, today: string): Promise<ActionResult<Moved>> {
  return run(async () => {
    const s = statusSchema.parse(status);
    const t = dateSchema.parse(today);
    return move(id, (b) => applyStatus(b, s, t));
  });
}

const previousSchema = z.object({
  status: z.enum(STATUSES),
  currentPage: z.number(),
  currentChapter: z.number(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
});

export async function undoActivity(bookId: string, activityId: string): Promise<ActionResult> {
  return run(async () =>
    withBook(bookId, async (tx) => {
      const last = await tx.readingActivity.findFirst({
        where: { bookId, type: { in: ["PROGRESS", "STATUS"] } },
        orderBy: { createdAt: "desc" },
      });
      if (!last || last.id !== activityId || !last.previous)
        throw new UserError("Nothing to undo. This book has changed since then.");
      await tx.book.update({ where: { id: bookId }, data: stateData(previousSchema.parse(last.previous)) });
      await tx.readingActivity.delete({ where: { id: last.id } });
      return undefined;
    }),
  );
}

export async function setRating(id: string, rating: number | null): Promise<ActionResult> {
  return run(async () => {
    await db().book.update({ where: { id: idSchema.parse(id) }, data: { rating: ratingSchema.parse(rating) } });
    return undefined;
  });
}

async function checkNotePage(bookId: string, page: number | null) {
  const book = await db().book.findUnique({ where: { id: bookId }, select: { totalPages: true } });
  if (!book) throw new UserError("That book no longer exists. Reload the page.");
  if (page !== null && page > book.totalPages) {
    const message = `This book has ${book.totalPages} pages`;
    throw new UserError(message, { page: message });
  }
}

export async function createNote(bookId: string, input: unknown): Promise<ActionResult> {
  return run(async () => {
    const note = noteSchema.parse(input);
    await checkNotePage(idSchema.parse(bookId), note.page);
    await db().$transaction([
      db().readingNote.create({ data: { ...note, bookId } }),
      db().readingActivity.create({ data: { bookId, type: "NOTE", toPage: note.page } }),
    ]);
    return undefined;
  });
}

export async function updateNote(id: string, input: unknown): Promise<ActionResult> {
  return run(async () => {
    const note = noteSchema.parse(input);
    const { bookId } = await db().readingNote.findUniqueOrThrow({ where: { id: idSchema.parse(id) } });
    await checkNotePage(bookId, note.page);
    await db().readingNote.update({ where: { id }, data: note });
    return undefined;
  });
}

export async function deleteNote(id: string): Promise<ActionResult> {
  return run(async () => {
    await db().readingNote.delete({ where: { id: idSchema.parse(id) } });
    return undefined;
  });
}

async function assertShelfNameFree(name: string, ownId?: string) {
  const other = await db().shelf.findFirst({
    where: { name: { equals: name, mode: "insensitive" }, NOT: { id: ownId } },
  });
  if (other) {
    const message = `You already have a shelf called "${other.name}"`;
    throw new UserError(message, { name: message });
  }
}

export async function createShelf(input: unknown): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const shelf = shelfSchema.parse(input);
    await assertShelfNameFree(shelf.name);
    return db().shelf.create({ data: shelf, select: { id: true } });
  });
}

export async function updateShelf(id: string, input: unknown): Promise<ActionResult> {
  return run(async () => {
    const shelf = shelfSchema.parse(input);
    await assertShelfNameFree(shelf.name, idSchema.parse(id));
    await db().shelf.update({ where: { id }, data: shelf });
    return undefined;
  });
}

export async function deleteShelf(id: string): Promise<ActionResult> {
  return run(async () => {
    await db().shelf.delete({ where: { id: idSchema.parse(id) } });
    return undefined;
  });
}

export async function setOnShelf(shelfId: string, bookId: string, on: boolean): Promise<ActionResult> {
  return run(async () => {
    const key = { shelfId: idSchema.parse(shelfId), bookId: idSchema.parse(bookId) };
    if (on) await db().shelfBook.upsert({ where: { shelfId_bookId: key }, create: key, update: {} });
    else await db().shelfBook.deleteMany({ where: key });
    return undefined;
  });
}

const formatSchema = z.enum(["json", "csv"]);

export type ImportPreview =
  | { ok: true; books: { title: string; author: string; notes: number; exists: boolean }[]; shelves: number }
  | { ok: false; issues: ImportIssue[] };

/** Validates a file against the library without writing anything. */
export async function previewImport(text: string, format: Format): Promise<ImportPreview> {
  try {
    const parsed = parseImport(z.string().parse(text), formatSchema.parse(format));
    if (!parsed.ok) return parsed;
    const existing = await findExisting();
    return {
      ok: true,
      shelves: parsed.shelves.length,
      books: parsed.books.map((b) => ({
        title: b.title,
        author: b.author,
        notes: b.notes.length,
        exists: Boolean(existing.find(b)),
      })),
    };
  } catch (e) {
    console.error(e);
    return {
      ok: false,
      issues: [{ row: "File", field: "file", message: "The file could not be checked. Try again." }],
    };
  }
}

export async function commitImport(text: string, format: Format, overwrite: boolean, today: string) {
  return run(async () => {
    const t = dateSchema.parse(today);
    const parsed = parseImport(z.string().parse(text), formatSchema.parse(format));
    if (!parsed.ok) throw new UserError("The file has errors. Nothing was imported.");
    return writeImport(
      parsed.books.map((b) => settle(b, t)),
      parsed.shelves,
      z.boolean().parse(overwrite),
    );
  });
}
