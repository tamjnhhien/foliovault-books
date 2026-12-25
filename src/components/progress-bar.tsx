import { percent } from "@/lib/progress";
import type { BookView } from "@/lib/types";

export function ProgressBar({ book }: { book: BookView }) {
  const value = percent(book);
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
      <div
        role="progressbar"
        aria-label={`Progress in ${book.title}`}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-9 text-right font-medium text-foreground">{value}%</span>
      <span className="whitespace-nowrap">
        {book.currentPage.toLocaleString("en-GB")} / {book.totalPages.toLocaleString("en-GB")}
      </span>
    </div>
  );
}
