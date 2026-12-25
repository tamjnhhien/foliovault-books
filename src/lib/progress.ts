import type { ReadingState, Status } from "./types";

export type ProgressChange =
  { kind: "pages"; delta: number } | { kind: "chapters"; delta: number } | { kind: "page"; value: number };

export function percent(b: Pick<ReadingState, "currentPage" | "totalPages">): number {
  if (b.totalPages <= 0) return 0;
  const raw = (b.currentPage / b.totalPages) * 100;
  // Never show 100% before the last page, or 0% once started.
  if (raw > 0 && raw < 1) return 1;
  return Math.min(100, Math.floor(raw));
}

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, n));

/**
 * Moves the bookmark. Reading a "want to read" or "on hold" book starts it;
 * reaching the last page finishes it. A chapter moves the page forward to the
 * estimated end of that chapter when the chapter count is known.
 */
export function applyProgress<T extends ReadingState>(book: T, change: ProgressChange, today: string): T {
  let { currentPage, currentChapter } = book;
  const { totalPages, totalChapters } = book;

  if (change.kind === "pages") currentPage = clamp(currentPage + change.delta, totalPages);
  else if (change.kind === "page") currentPage = clamp(change.value, totalPages);
  else {
    currentChapter = clamp(currentChapter + change.delta, totalChapters ?? 9999);
    if (totalChapters) {
      currentPage = Math.max(currentPage, Math.round((currentChapter / totalChapters) * totalPages));
    }
  }

  if (currentPage === book.currentPage && currentChapter === book.currentChapter) return book;

  const finished = currentPage >= totalPages;
  if (finished && totalChapters) currentChapter = totalChapters;

  return {
    ...book,
    currentPage,
    currentChapter,
    status: finished ? "FINISHED" : "READING",
    startedAt: book.startedAt ?? today,
    finishedAt: finished ? (book.finishedAt ?? today) : null,
  };
}

/** Changes status and keeps page and dates consistent with it. */
export function applyStatus<T extends ReadingState>(book: T, status: Status, today: string): T {
  if (status === book.status) return book;
  const leavingFinished = book.status === "FINISHED";
  const next: T = { ...book, status, finishedAt: null };

  if (status === "FINISHED") {
    next.currentPage = book.totalPages;
    next.currentChapter = book.totalChapters ?? book.currentChapter;
    next.startedAt = book.startedAt ?? today;
    next.finishedAt = today;
    return next;
  }
  if (leavingFinished) {
    // Re-reading starts again from the first page.
    next.currentPage = 0;
    next.currentChapter = 0;
    next.startedAt = null;
  }
  if (status === "READING") next.startedAt = next.startedAt ?? today;
  if (status === "WANT_TO_READ") next.startedAt = null;
  return next;
}
