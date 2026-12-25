"use client";

import { CheckIcon, MoreHorizontalIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useBookProgress } from "@/hooks/use-book-progress";
import { STATUS_LABEL, STATUSES, type BookView } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import { BookCover } from "./book-cover";
import { ProgressBar } from "./progress-bar";
import { Stars } from "./rating";

type Progress = ReturnType<typeof useBookProgress>;

export function QuickProgress({ progress, className }: { progress: Progress; className?: string }) {
  const { book, change } = progress;
  if (book.status === "FINISHED") return null;
  if (book.status === "WANT_TO_READ" && book.currentPage === 0) {
    return (
      <div className={cn("flex", className)}>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={() => change({ kind: "status", status: "READING" })}
          aria-label={`Start reading ${book.title}`}
        >
          Start reading
        </Button>
      </div>
    );
  }
  return (
    <div className={cn("flex gap-2", className)}>
      <Button
        variant="outline"
        size="sm"
        className="flex-1 px-2.5"
        onClick={() => change({ kind: "pages", delta: 10 })}
        aria-label={`Add 10 pages to ${book.title}`}
      >
        +10 pages
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="flex-1 px-2.5"
        onClick={() => change({ kind: "chapters", delta: 1 })}
        aria-label={`Add 1 chapter to ${book.title}`}
      >
        +1 chapter
      </Button>
    </div>
  );
}

function StatusMenu({ progress }: { progress: Progress }) {
  const { book, change } = progress;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Change status of ${book.title}`}>
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Move to</DropdownMenuLabel>
        {STATUSES.map((s) => (
          <DropdownMenuItem key={s} disabled={s === book.status} onSelect={() => change({ kind: "status", status: s })}>
            <CheckIcon className={cn(s !== book.status && "invisible")} />
            {STATUS_LABEL[s]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const finishedLine = (b: BookView) => (b.finishedAt ? `Finished ${formatDate(b.finishedAt)}` : "Finished");

export function BookRow({ book: initial }: { book: BookView }) {
  const progress = useBookProgress(initial);
  const { book } = progress;
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,1fr)_13rem_auto] md:gap-x-4">
      <BookCover book={book} />
      <div className="min-w-0">
        <Link
          href={`/library/${book.id}`}
          className="block truncate rounded-sm py-0.5 font-medium max-md:-my-2 max-md:py-2.5 hover:underline"
        >
          {book.title}
        </Link>
        <p className="truncate text-sm text-muted-foreground">{book.author}</p>
        <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
          <span>{STATUS_LABEL[book.status]}</span>
          <span className="truncate rounded-sm bg-muted px-1.5 py-0.5">{book.genre}</span>
          <Stars value={book.rating} />
        </p>
      </div>
      <div className="md:order-last">
        <StatusMenu progress={progress} />
      </div>
      <div className="col-span-3 md:col-span-1">
        {book.status === "FINISHED" ? (
          <p className="text-xs text-muted-foreground tabular-nums">
            {finishedLine(book)}, {book.totalPages.toLocaleString("en-GB")} pages
          </p>
        ) : (
          <ProgressBar book={book} />
        )}
      </div>
      <QuickProgress progress={progress} className="col-span-3 md:col-span-1" />
      {book.status === "FINISHED" && <span className="hidden md:block" />}
    </li>
  );
}

export function BookCard({ book: initial }: { book: BookView }) {
  const progress = useBookProgress(initial);
  const { book } = progress;
  return (
    <li className="flex min-w-0 flex-col gap-2">
      <Link href={`/library/${book.id}`} aria-label={`${book.title} by ${book.author}`} className="rounded-sm">
        <BookCover book={book} size="lg" />
      </Link>
      <div className="flex items-center justify-between gap-1">
        <span className="min-w-0 text-xs text-muted-foreground">
          <span className="block truncate">{STATUS_LABEL[book.status]}</span>
          <Stars value={book.rating} />
        </span>
        <StatusMenu progress={progress} />
      </div>
      {book.status !== "FINISHED" && <ProgressBar book={book} />}
      <QuickProgress
        progress={progress}
        className="mt-auto flex-col xl:flex-row [&>button]:flex-none xl:[&>button]:flex-1"
      />
    </li>
  );
}
