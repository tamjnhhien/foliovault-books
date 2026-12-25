import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { BookIndex, parseImport } from "@/lib/transfer";

const example = (name: string) => readFileSync(new URL(`../../examples/${name}`, import.meta.url), "utf8");

it("sample-library.json is valid", () => {
  const r = parseImport(example("sample-library.json"), "json");
  expect(r.ok && [r.books.length, r.shelves.length, r.books[0].notes.length]).toEqual([3, 2, 2]);
});

it("sample-library.csv keeps commas, quotes, tags and line breaks", () => {
  const r = parseImport(example("sample-library.csv"), "csv");
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  expect(r.books.map((b) => b.title)).toEqual([
    "The Lion, the Witch and the Wardrobe",
    '"Repent, Harlequin!" Said the Ticktockman',
    "Dế Mèn phiêu lưu ký",
  ]);
  expect(r.books[0].tags).toEqual(["children", "portal", "winter"]);
  expect(r.books[1]).toMatchObject({ status: "ON_HOLD", shelves: ["Rainy Sundays", "To Lend Out"] });
  expect(r.books[1].notes).toHaveLength(1);
  expect(r.books[2].description).toBe("A cricket leaves home.\nHe comes back wiser.");
});

it("invalid-library.csv lists every problem at once", () => {
  const r = parseImport(example("invalid-library.csv"), "csv");
  expect(r.ok).toBe(false);
  expect(!r.ok && r.issues.map((i) => `${i.row} ${i.field}`).sort()).toEqual(
    [
      "Header stars",
      "Row 3 totalPages",
      "Row 4 currentPage",
      "Row 4 rating",
      "Row 5 title",
      "Row 6 isbn",
      "Row 6 startedAt",
      "Row 6 status",
      "Row 7 row",
      "Row 8 title",
    ].sort(),
  );
});

it("matches duplicates by ISBN, then by title and author", () => {
  const index = new BookIndex([{ id: "a", title: "Số đỏ", author: "Vũ Trọng Phụng", isbn: "9780141439518" }]);
  expect(index.find({ title: "Other title", author: "X", isbn: "9780141439518" })?.id).toBe("a");
  expect(index.find({ title: "so do", author: "vu trong phung", isbn: null })?.id).toBe("a");
  // A different ISBN is a different edition.
  expect(index.find({ title: "Số đỏ", author: "Vũ Trọng Phụng", isbn: "9780743273565" })).toBeUndefined();
});
