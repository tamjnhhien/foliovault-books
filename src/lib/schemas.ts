import { z } from "zod";
import { NOTE_TYPES, STATUSES, type FieldErrors } from "./types";

/** Form fields and CSV cells arrive as strings; blank means "not set". */
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const blankToUndefined = (v: unknown) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v);

const toNumber = (v: unknown) => {
  const b = blankToNull(v);
  return typeof b === "string" ? Number(b.trim()) : (b ?? null);
};

const whole = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`)
    .max(max, `${label} must be at most ${max.toLocaleString("en-GB")}`);

const optionalWhole = (label: string, min: number, max: number) =>
  z.preprocess(toNumber, whole(label, min, max).nullable());

const countFromZero = (label: string, max: number) => z.preprocess((v) => toNumber(v) ?? 0, whole(label, 0, max));

const optionalText = (label: string, max: number) =>
  z.preprocess(
    (v) => blankToNull(v) ?? null,
    z
      .string({ error: `${label} must be text` })
      .trim()
      .max(max, `${label} is longer than ${max} characters`)
      .nullable(),
  );

const requiredText = (label: string, max: number) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is longer than ${max} characters`);

export const dateSchema = z.iso.date("Use a real date in the form YYYY-MM-DD");
const optionalDate = z.preprocess((v) => blankToNull(v) ?? null, dateSchema.nullable());

export function normalizeIsbn(raw: string): string {
  return raw.replace(/[\s-]/g, "").toUpperCase();
}

export function isValidIsbn(isbn: string): boolean {
  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum = [...isbn].reduce((n, c, i) => n + (c === "X" ? 10 : Number(c)) * (10 - i), 0);
    return sum % 11 === 0;
  }
  if (/^\d{13}$/.test(isbn)) {
    const sum = [...isbn].reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0);
    return sum % 10 === 0;
  }
  return false;
}

const isbnSchema = z.preprocess(
  (v) => {
    const b = blankToNull(v) ?? null;
    return typeof b === "string" ? normalizeIsbn(b) : typeof b === "number" ? String(b) : b;
  },
  z
    .string({ error: "ISBN must be text" })
    .refine(isValidIsbn, "ISBN is not valid. Check for a mistyped digit, or a spreadsheet that rounded it")
    .nullable(),
);

const listName = (label: string, max: number) =>
  requiredText(label, max).refine((s) => !s.includes(";"), `${label} can't contain ";"`);

const uniqueList = (items: string[]) => {
  const seen = new Set<string>();
  return items.filter((s) => {
    const k = s.toLowerCase();
    return seen.has(k) ? false : seen.add(k);
  });
};

/** Accepts an array, or text separated by commas or semicolons. */
const tagsSchema = z.preprocess(
  (v) =>
    typeof v === "string"
      ? v
          .split(/[;,]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : (v ?? []),
  z.array(listName("Tag", 40)).max(20, "Use at most 20 tags").transform(uniqueList),
);

const sourceUrl = z.preprocess(
  (v) => blankToNull(v) ?? null,
  z
    .url({ protocol: /^https?$/, error: "Source must be a full web address starting with http:// or https://" })
    .max(500, "Source is longer than 500 characters")
    .nullable(),
);

const bookShape = {
  title: requiredText("Title", 300),
  author: requiredText("Author", 200),
  genre: z.preprocess(
    blankToUndefined,
    z.string().trim().max(60, "Genre is longer than 60 characters").default("Uncategorized"),
  ),
  tags: tagsSchema,
  isbn: isbnSchema,
  publishedYear: optionalWhole("Year", -3000, 2200),
  description: optionalText("Description", 5000),
  sourceUrl,
  status: z.preprocess(
    (v) => {
      const b = blankToUndefined(v);
      return typeof b === "string"
        ? b
            .trim()
            .toUpperCase()
            .replace(/[\s-]+/g, "_")
        : b;
    },
    z.enum(STATUSES, { error: `Status must be one of ${STATUSES.join(", ")}` }).default("WANT_TO_READ"),
  ),
  totalPages: z.preprocess(toNumber, whole("Total pages", 1, 50_000)),
  currentPage: countFromZero("Current page", 50_000),
  totalChapters: optionalWhole("Total chapters", 1, 2000),
  currentChapter: countFromZero("Current chapter", 9999),
  rating: optionalWhole("Rating", 1, 5),
  startedAt: optionalDate,
  finishedAt: optionalDate,
};

type Checked = {
  totalPages: number;
  currentPage: number;
  totalChapters: number | null;
  currentChapter: number;
  startedAt: string | null;
  finishedAt: string | null;
};

function checkConsistency(b: Checked, ctx: z.RefinementCtx) {
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (b.currentPage > b.totalPages) issue("currentPage", `Current page is past the last page (${b.totalPages})`);
  if (b.totalChapters && b.currentChapter > b.totalChapters)
    issue("currentChapter", `Current chapter is past the last chapter (${b.totalChapters})`);
  if (b.startedAt && b.finishedAt && b.finishedAt < b.startedAt)
    issue("finishedAt", "Finish date is before the start date");
}

export const bookSchema = z.object(bookShape).superRefine(checkConsistency);
export type BookInput = z.infer<typeof bookSchema>;

const pageRef = optionalWhole("Page", 0, 50_000);

export const noteSchema = z.object({
  type: z.enum(NOTE_TYPES, { error: "Type must be QUOTE or NOTE" }),
  content: requiredText("Text", 10_000),
  page: pageRef,
});
export type NoteInput = z.infer<typeof noteSchema>;

export const shelfSchema = z.object({
  name: listName("Shelf name", 60),
  description: optionalText("Description", 300),
});

export const idSchema = z.string().min(1).max(64);
export const statusSchema = z.enum(STATUSES);
export const ratingSchema = z.number().int().min(1).max(5).nullable();
export const progressSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pages"), delta: z.number().int().min(-1000).max(1000) }),
  z.object({ kind: z.literal("chapters"), delta: z.number().int().min(-10).max(10) }),
  z.object({ kind: z.literal("page"), value: z.number().int().min(0).max(50_000) }),
]);

export const importBookSchema = z
  .object({
    ...bookShape,
    notes: z
      .array(noteSchema.extend({ createdAt: z.iso.datetime({ offset: true }).optional() }))
      .max(2000)
      .default([]),
    shelves: z.array(listName("Shelf name", 60)).max(100).default([]).transform(uniqueList),
  })
  .superRefine(checkConsistency);
export type ImportBook = z.infer<typeof importBookSchema>;

export const importShelfSchema = shelfSchema;
export type ImportShelf = z.infer<typeof importShelfSchema>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const i of error.issues) out[i.path.join(".") || "form"] ??= i.message;
  return out;
}
