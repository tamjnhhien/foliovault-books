import { describe, expect, it } from "vitest";
import { isValidIsbn, type ImportBook } from "@/lib/schemas";
import { searchBooks } from "@/lib/search";
import { parseImport, toCsv, toJson } from "@/lib/transfer";

const book = (o: Partial<ImportBook> = {}): ImportBook => ({
  title: "Beloved",
  author: "Toni Morrison",
  genre: "Literary Fiction",
  tags: ["ghosts", "history"],
  isbn: "9781400033416",
  publishedYear: 1987,
  description: null,
  sourceUrl: "https://openlibrary.org/isbn/9781400033416",
  status: "READING",
  totalPages: 321,
  currentPage: 40,
  totalChapters: null,
  currentChapter: 0,
  rating: 5,
  startedAt: "2026-12-01",
  finishedAt: null,
  shelves: ["Literary Fiction", "Essays & Craft"],
  notes: [
    { type: "QUOTE", content: 'Line one, "quoted"\nLine two; với dấu', page: 3, createdAt: "2026-12-02T10:00:00.000Z" },
  ],
  ...o,
});
const awkward = book({
  title: "=SUM(A1), a novel",
  author: '\'-Đặng "X"',
  isbn: null,
  tags: [],
  shelves: [],
  notes: [],
  description: "+1\nsecond line",
  rating: null,
  publishedYear: -380,
});
const issues = (text: string, format: "json" | "csv") => {
  const r = parseImport(text, format);
  return r.ok ? [] : r.issues;
};

describe("round trip", () => {
  it("CSV keeps every field", () => {
    expect(parseImport(toCsv([book(), awkward]), "csv")).toEqual({ ok: true, books: [book(), awkward], shelves: [] });
  });
  it("JSON keeps every field and empty shelves", () => {
    const shelves = [{ name: "Empty", description: "Nothing yet" }];
    expect(parseImport(toJson([book(), awkward], shelves, "x"), "json")).toEqual({
      ok: true,
      books: [book(), awkward],
      shelves,
    });
  });
  it("CSV cells can't run as formulas", () => {
    expect(toCsv([awkward])).toContain(`"'=SUM(A1), a novel"`);
  });
});

describe("rejects bad files with a location", () => {
  it("missing and unknown columns", () => {
    expect(issues("title,writer\nA,B", "csv").map((i) => i.field)).toEqual(["author", "totalPages", "writer"]);
  });
  it("bad cells, by row and field", () => {
    const csv = "title,author,totalPages,currentPage,rating,isbn,startedAt\nA,B,abc,0,,,\nC,D,100,120,9,123,2026-02-30";
    const found = issues(csv, "csv").map((i) => `${i.row} ${i.field}`);
    expect(found).toEqual(
      expect.arrayContaining(["Row 2 totalPages", "Row 3 rating", "Row 3 isbn", "Row 3 startedAt"]),
    );
  });
  it("a page past the end", () => {
    expect(issues("title,author,totalPages,currentPage\nA,B,100,120", "csv")[0]).toMatchObject({
      row: "Row 2",
      field: "currentPage",
    });
  });
  it("rows with too many cells", () => {
    expect(issues("title,author,totalPages\nA,B,100,extra", "csv")[0].row).toBe("Row 2");
  });
  it("the same book twice", () => {
    expect(issues("title,author,totalPages\nA,B,100\na,b,90", "csv")[0].message).toContain("Row 2");
  });
  it("unsafe source links", () => {
    expect(issues("title,author,totalPages,sourceUrl\nA,B,100,javascript:alert(1)", "csv")[0].field).toBe("sourceUrl");
  });
  it.each(["", "{", "[]", '{"version":2,"books":[]}', '{"version":1,"books":{}}'])("broken JSON %j", (text) => {
    expect(issues(text, "json").length).toBeGreaterThan(0);
  });
});

it("accepts a minimal CSV and friendly statuses", () => {
  const r = parseImport("title,author,totalPages,status\nA,B,100,Want to read", "csv");
  expect(r.ok && r.books[0]).toMatchObject({ status: "WANT_TO_READ", genre: "Uncategorized", currentPage: 0 });
});

it("checks ISBN digits", () => {
  expect(isValidIsbn("9780141439518")).toBe(true);
  expect(isValidIsbn("080442957X")).toBe(true);
  expect(isValidIsbn("9780141439519")).toBe(false);
});

it("searches without accents, by ISBN and by tag", () => {
  const all = [book(), book({ title: "Nỗi buồn chiến tranh", author: "Bảo Ninh", isbn: null, tags: ["Đông Dương"] })];
  expect(searchBooks(all, "noi buon")).toHaveLength(1);
  expect(searchBooks(all, "bao ninh dong")).toHaveLength(1);
  expect(searchBooks(all, "978-1400033")[0].title).toBe("Beloved");
  expect(searchBooks(all, "zzz")).toHaveLength(0);
});
