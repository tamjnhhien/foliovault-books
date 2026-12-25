import { readFileSync } from "node:fs";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  commitImport,
  createBook,
  createNote,
  createShelf,
  deleteBook,
  previewImport,
  setOnShelf,
  setRating,
  undoActivity,
  updateBook,
  updateProgress,
} from "@/server/actions";
import { db } from "@/server/db";
import { loadExport } from "@/server/transfer";
import { toCsv, toJson } from "@/lib/transfer";
import { empty, testDatabaseUrl } from "../test-db";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const TODAY = "2026-12-25";
const example = (name: string) => readFileSync(new URL(`../../examples/${name}`, import.meta.url), "utf8");

async function add(fields: Record<string, unknown> = {}) {
  const r = await createBook({ title: "Emma", author: "Jane Austen", totalPages: "100", ...fields }, TODAY);
  if (!r.ok) throw new Error(r.error);
  return r.data.id;
}
const find = (id: string) => db().book.findUniqueOrThrow({ where: { id } });

beforeEach(() => empty(testDatabaseUrl("foliovault_test")));
afterAll(() => db().$disconnect());

describe("book guards", () => {
  it("rejects bad input by field and saves nothing", async () => {
    const r = await createBook({ title: " ", author: "A", totalPages: "0" }, TODAY);
    expect(!r.ok && Object.keys(r.fieldErrors ?? {})).toEqual(["title", "totalPages"]);
    expect(await db().book.count()).toBe(0);
  });
  it("rejects an ISBN that another book has, but lets a book keep its own", async () => {
    const id = await add({ isbn: "978-0-14-143951-8" });
    const twin = await createBook({ title: "B", author: "B", totalPages: 9, isbn: "9780141439518" }, TODAY);
    expect(!twin.ok && twin.fieldErrors?.isbn).toContain("Emma");
    const same = await updateBook(
      id,
      { title: "Emma", author: "J. Austen", totalPages: 100, isbn: "9780141439518" },
      TODAY,
    );
    expect(same.ok).toBe(true);
  });
  it("puts a finished book on its last page", async () => {
    const book = await find(await add({ status: "FINISHED" }));
    expect(book.currentPage).toBe(100);
    expect(book.finishedAt?.toISOString().slice(0, 10)).toBe(TODAY);
  });
  it("reports missing books instead of crashing", async () => {
    expect((await deleteBook("nope")).ok).toBe(false);
    expect((await setRating("nope", 3)).ok).toBe(false);
    expect((await updateProgress("nope", { kind: "pages", delta: 10 }, TODAY)).ok).toBe(false);
  });
  it("rejects ratings outside 1 to 5", async () => {
    const id = await add();
    expect((await setRating(id, 6)).ok).toBe(false);
    expect((await find(id)).rating).toBeNull();
  });
});

describe("progress", () => {
  it("counts every tap when they arrive together", async () => {
    const id = await add({ status: "READING" });
    await Promise.all(Array.from({ length: 5 }, () => updateProgress(id, { kind: "pages", delta: 10 }, TODAY)));
    expect((await find(id)).currentPage).toBe(50);
  });
  it("stops at the last page, finishes the book, and can be undone", async () => {
    const id = await add({ status: "READING", currentPage: 95 });
    const r = await updateProgress(id, { kind: "pages", delta: 10 }, TODAY);
    expect(r.ok && r.data.book).toMatchObject({ currentPage: 100, status: "FINISHED" });
    expect((await undoActivity(id, r.ok ? r.data.activityId! : "")).ok).toBe(true);
    expect(await find(id)).toMatchObject({ currentPage: 95, status: "READING", finishedAt: null });
  });
});

describe("notes and shelves", () => {
  it("rejects a note past the last page", async () => {
    const id = await add();
    const r = await createNote(id, { type: "QUOTE", content: "x", page: "101" });
    expect(!r.ok && r.fieldErrors?.page).toBe("This book has 100 pages");
    expect(await db().readingNote.count()).toBe(0);
  });
  it("treats shelf names that differ only in case as the same", async () => {
    expect((await createShelf({ name: "Essays" })).ok).toBe(true);
    expect((await createShelf({ name: "essays" })).ok).toBe(false);
  });
  it("deletes notes and shelf links with their book, and keeps the shelf", async () => {
    const id = await add();
    const shelf = await createShelf({ name: "Essays" });
    await setOnShelf(shelf.ok ? shelf.data.id : "", id, true);
    await createNote(id, { type: "NOTE", content: "x", page: "" });
    expect((await deleteBook(id)).ok).toBe(true);
    expect([await db().readingNote.count(), await db().shelfBook.count(), await db().shelf.count()]).toEqual([0, 0, 1]);
  });
});

describe("import", () => {
  it("previews without writing", async () => {
    const r = await previewImport(example("sample-library.json"), "json");
    expect(r.ok && r.books.every((b) => !b.exists)).toBe(true);
    expect(await db().book.count()).toBe(0);
  });
  it("saves both samples, then recognises them as duplicates", async () => {
    const files = [
      ["sample-library.json", "json"],
      ["sample-library.csv", "csv"],
    ] as const;
    for (const [name, format] of files) {
      expect(await commitImport(example(name), format, false, TODAY)).toMatchObject({
        ok: true,
        data: { added: 3, skipped: 0 },
      });
    }
    for (const [name, format] of files) {
      const preview = await previewImport(example(name), format);
      expect(preview.ok && preview.books.every((b) => b.exists)).toBe(true);
      expect(await commitImport(example(name), format, false, TODAY)).toMatchObject({ data: { added: 0, skipped: 3 } });
    }
    expect([await db().book.count(), await db().shelf.count()]).toEqual([6, 2]);
  });
  it("skips or replaces duplicates, as chosen, without doubling notes", async () => {
    await commitImport(example("sample-library.json"), "json", false, TODAY);
    const changed = example("sample-library.json").replace('"totalPages": 194', '"totalPages": 210');
    const pages = async () => (await db().book.findFirstOrThrow({ where: { title: "Mrs Dalloway" } })).totalPages;
    await commitImport(changed, "json", false, TODAY);
    expect(await pages()).toBe(194);
    expect(await commitImport(changed, "json", true, TODAY)).toMatchObject({ data: { added: 0, updated: 3 } });
    expect(await pages()).toBe(210);
    expect(await db().readingNote.count()).toBe(2);
  });
  it("leaves the library alone when the file is invalid", async () => {
    await add();
    const before = await loadExport();
    expect((await commitImport(example("invalid-library.csv"), "csv", true, TODAY)).ok).toBe(false);
    expect(await loadExport()).toEqual(before);
  });
  it("rolls everything back when the database refuses a row", async () => {
    // PostgreSQL can't store a null character, which validation lets through.
    const file = (title: string) => ({ title, author: "A", totalPages: 10 });
    const text = JSON.stringify({
      version: 1,
      shelves: [{ name: "S" }],
      books: [file("Fine"), file("Bad\u0000title")],
    });
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect((await commitImport(text, "json", false, TODAY)).ok).toBe(false);
    expect([await db().book.count(), await db().shelf.count()]).toEqual([0, 0]);
  });
  it.each(["json", "csv"] as const)("restores a %s export into an empty library", async (format) => {
    await commitImport(example("sample-library.json"), "json", false, TODAY);
    await commitImport(example("sample-library.csv"), "csv", false, TODAY);
    const before = await loadExport();
    const file = format === "json" ? toJson(before.books, before.shelves, "x") : toCsv(before.books);
    await empty(testDatabaseUrl("foliovault_test"));
    expect(await commitImport(file, format, false, TODAY)).toMatchObject({ ok: true, data: { added: 6 } });
    const sorted = async () =>
      (await loadExport()).books
        .map((b) => ({ ...b, shelves: b.shelves.sort() }))
        .sort((a, b) => a.title.localeCompare(b.title));
    const expected = before.books
      .map((b) => ({ ...b, shelves: b.shelves.sort() }))
      .sort((a, b) => a.title.localeCompare(b.title));
    expect(await sorted()).toEqual(expected);
  });
});
