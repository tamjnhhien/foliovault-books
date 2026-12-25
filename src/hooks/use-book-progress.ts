"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { applyProgress, applyStatus, type ProgressChange } from "@/lib/progress";
import { STATUS_LABEL, type BookView, type Status } from "@/lib/types";
import { localToday } from "@/lib/utils";
import { setStatus, undoActivity, updateProgress } from "@/server/actions";

type Change = ProgressChange | { kind: "status"; status: Status };

/**
 * The last toast per book. Each toast gets its own id: reusing the id of one
 * that is still closing would close the new one with it.
 */
const lastToast = new Map<string, string | number>();

function notify(bookId: string, show: () => string | number) {
  const previous = lastToast.get(bookId);
  if (previous !== undefined) toast.dismiss(previous);
  lastToast.set(bookId, show());
}

/** Applies reading changes instantly, saves them, and offers Undo. */
export function useBookProgress(book: BookView) {
  const [pending, start] = useTransition();
  const [current, apply] = useOptimistic(book, (b: BookView, c: Change) =>
    c.kind === "status" ? applyStatus(b, c.status, localToday()) : applyProgress(b, c, localToday()),
  );

  function change(c: Change) {
    start(async () => {
      apply(c);
      const today = localToday();
      const result = await (
        c.kind === "status" ? setStatus(book.id, c.status, today) : updateProgress(book.id, c, today)
      ).catch(() => ({ ok: false as const, error: "Not saved. Check your connection and try again." }));
      if (!result.ok) {
        notify(book.id, () => toast.error(result.error));
        return;
      }
      const { book: saved, activityId } = result.data;
      if (!activityId) return;
      notify(book.id, () =>
        toast(describe(saved, c), {
          action: {
            label: "Undo",
            onClick: async () => {
              const undone = await undoActivity(book.id, activityId);
              if (!undone.ok) toast.error(undone.error);
            },
          },
        }),
      );
    });
  }

  return { book: current, change, pending };
}

function describe(b: BookView, c: Change): string {
  if (b.status === "FINISHED") return `Finished ${b.title}`;
  if (c.kind === "status") return `${b.title} moved to ${STATUS_LABEL[b.status]}`;
  if (c.kind === "chapters") return `${b.title}: chapter ${b.currentChapter}, page ${b.currentPage}`;
  return `${b.title}: page ${b.currentPage} of ${b.totalPages}`;
}
