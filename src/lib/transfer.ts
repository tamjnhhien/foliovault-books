import Papa from "papaparse";
import { z } from "zod";
import { importBookSchema, importShelfSchema, type ImportBook, type ImportShelf } from "./schemas";
import { fold } from "./search";

export const EXPORT_VERSION = 1;
export const MAX_IMPORT_BOOKS = 2000;
export type Format = "json" | "csv";

export const CSV_COLUMNS = [
  "title",
  "author",
  "genre",
  "tags",
  "isbn",
  "publishedYear",
  "description",
  "sourceUrl",
  "status",
  "totalPages",
  "currentPage",
  "totalChapters",
  "currentChapter",
  "rating",
  "startedAt",
  "finishedAt",
  "shelves",
  "notes",
] as const;
const REQUIRED_COLUMNS = ["title", "author", "totalPages"] as const;

export type ImportIssue = { row: string; field: string; message: string };
export type ParsedImport =
  { ok: true; books: ImportBook[]; shelves: ImportShelf[] } | { ok: false; issues: ImportIssue[] };

// Spreadsheets run cells that start with these characters as formulas, so
// exports prefix them with an apostrophe and imports take one off again.
const FORMULA = /^'*[=+\-@\t\r]/;
const guard = (s: string) => (FORMULA.test(s) ? `'${s}` : s);
const unguard = (s: string) => (s.startsWith("'") && FORMULA.test(s) ? s.slice(1) : s);

export function toCsv(books: ImportBook[]): string {
  const rows = books.map((b) =>
    CSV_COLUMNS.map((c) => {
      if (c === "notes") return b.notes.length ? JSON.stringify(b.notes) : "";
      const v = b[c];
      return guard(Array.isArray(v) ? v.join("; ") : v === null ? "" : String(v));
    }),
  );
  // The byte order mark makes Excel read accents correctly.
  return "\uFEFF" + Papa.unparse({ fields: [...CSV_COLUMNS], data: rows });
}

export function toJson(books: ImportBook[], shelves: ImportShelf[], exportedAt: string): string {
  return JSON.stringify({ app: "FolioVault", version: EXPORT_VERSION, exportedAt, shelves, books }, null, 2);
}

const fail = (message: string, field = "file"): ParsedImport => ({
  ok: false,
  issues: [{ row: "File", field, message }],
});

export function parseImport(text: string, format: Format): ParsedImport {
  const body = text.replace(/^\uFEFF/, "");
  if (!body.trim()) return fail("The file is empty.");
  return format === "json" ? parseJson(body) : parseCsv(body);
}

function parseJson(text: string): ParsedImport {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return fail(`This is not valid JSON. ${e instanceof Error ? e.message : ""}`.trim());
  }
  const envelope = z
    .object({
      version: z.literal(EXPORT_VERSION, { error: `Expected "version": ${EXPORT_VERSION}` }),
      books: z.array(z.unknown(), { error: 'Expected a "books" list' }),
      shelves: z.array(z.unknown(), { error: '"shelves" must be a list' }).default([]),
    })
    .safeParse(raw);
  if (!envelope.success) {
    return {
      ok: false,
      issues: envelope.error.issues.map((i) => ({
        row: "File",
        field: i.path.join(".") || "file",
        message: i.path.length ? i.message : "Expected a FolioVault JSON export",
      })),
    };
  }
  const issues: ImportIssue[] = [];
  const shelves: ImportShelf[] = [];
  envelope.data.shelves.forEach((s, i) => {
    const r = importShelfSchema.safeParse(s);
    if (r.success) shelves.push(r.data);
    else collect(issues, `Shelf ${i + 1}`, r.error);
  });
  return finish(
    envelope.data.books.map((b, i) => [`Book ${i + 1}`, b]),
    shelves,
    issues,
  );
}

function parseCsv(text: string): ParsedImport {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const headers = parsed.meta.fields ?? [];
  const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  const unknown = headers.filter((h) => !(CSV_COLUMNS as readonly string[]).includes(h));
  const issues: ImportIssue[] = [
    ...missing.map((c) => ({ row: "Header", field: c, message: `Column "${c}" is missing` })),
    ...unknown.map((h) => ({
      row: "Header",
      field: h || "(blank)",
      message: `Column "${h}" is not recognised. Rename or remove it`,
    })),
  ];
  // Without a required column every row would fail for the same reason.
  if (missing.length) return { ok: false, issues };

  const broken = new Set<number>();
  for (const e of parsed.errors) {
    // Papa reports this for one-column files; it is not a problem with the data.
    if (e.code === "UndetectableDelimiter") continue;
    issues.push({ row: e.row === undefined ? "File" : `Row ${e.row + 2}`, field: "row", message: e.message });
    if (e.row !== undefined) broken.add(e.row);
  }

  const rows = parsed.data.flatMap((r, i): [string, unknown][] => {
    // Its cells are in the wrong columns, so checking them would only mislead.
    if (broken.has(i)) return [];
    const label = `Row ${i + 2}`;
    const { notes: _notes, shelves: _shelves, ...rest } = r;
    const cells: Record<string, unknown> = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, unguard(v)]));
    if (_shelves?.trim())
      cells.shelves = unguard(_shelves)
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean);
    if (_notes?.trim()) {
      try {
        cells.notes = JSON.parse(_notes);
      } catch {
        issues.push({ row: label, field: "notes", message: "Notes must be a JSON list, as written by the CSV export" });
      }
    }
    return [[label, cells]];
  });
  return finish(rows, [], issues);
}

function collect(issues: ImportIssue[], row: string, error: z.ZodError) {
  for (const i of error.issues) issues.push({ row, field: i.path.join(".") || "row", message: i.message });
}

function finish(rows: [string, unknown][], shelves: ImportShelf[], issues: ImportIssue[]): ParsedImport {
  if (!rows.length && !shelves.length && !issues.length) return fail("The file has no books in it.");
  if (rows.length > MAX_IMPORT_BOOKS)
    return fail(`The file has ${rows.length} books. Import at most ${MAX_IMPORT_BOOKS} at a time.`);

  const books: ImportBook[] = [];
  const index = new BookIndex<{ row: string } & BookKey>();
  for (const [row, value] of rows) {
    const r = importBookSchema.safeParse(value);
    if (!r.success) {
      collect(issues, row, r.error);
      continue;
    }
    const twin = index.find(r.data);
    if (twin) issues.push({ row, field: "title", message: `"${r.data.title}" is already in this file at ${twin.row}` });
    else {
      index.add({ row, title: r.data.title, author: r.data.author, isbn: r.data.isbn });
      books.push(r.data);
    }
  }
  return issues.length ? { ok: false, issues } : { ok: true, books, shelves };
}

type BookKey = { title: string; author: string; isbn: string | null };

/**
 * Finds the same book by ISBN, else by title and author. Two books with
 * different ISBNs are different editions and never match.
 */
export class BookIndex<T extends BookKey> {
  private byIsbn = new Map<string, T>();
  private byName = new Map<string, T[]>();
  private key = (b: BookKey) => `${fold(b.title)}\u0000${fold(b.author)}`;

  constructor(items: T[] = []) {
    items.forEach((i) => this.add(i));
  }
  add(b: T) {
    if (b.isbn) this.byIsbn.set(b.isbn, b);
    const k = this.key(b);
    this.byName.set(k, [...(this.byName.get(k) ?? []), b]);
  }
  find(b: BookKey): T | undefined {
    return (
      (b.isbn ? this.byIsbn.get(b.isbn) : undefined) ?? this.byName.get(this.key(b))?.find((x) => !x.isbn || !b.isbn)
    );
  }
}
