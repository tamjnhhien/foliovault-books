export const STATUSES = ["READING", "WANT_TO_READ", "FINISHED", "ON_HOLD"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  READING: "Reading",
  WANT_TO_READ: "Want to read",
  FINISHED: "Finished",
  ON_HOLD: "On hold",
};

export const NOTE_TYPES = ["QUOTE", "NOTE"] as const;
export type NoteKind = (typeof NOTE_TYPES)[number];

export type ReadingState = {
  status: Status;
  totalPages: number;
  currentPage: number;
  totalChapters: number | null;
  currentChapter: number;
  /** YYYY-MM-DD */
  startedAt: string | null;
  finishedAt: string | null;
};

/** Plain, serialisable book passed from server to client components. */
export type BookView = ReadingState & {
  id: string;
  title: string;
  author: string;
  genre: string;
  tags: string[];
  isbn: string | null;
  publishedYear: number | null;
  description: string | null;
  sourceUrl: string | null;
  rating: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ShelfOption = { id: string; name: string };

export type FieldErrors = Record<string, string>;
export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string; fieldErrors?: FieldErrors };
