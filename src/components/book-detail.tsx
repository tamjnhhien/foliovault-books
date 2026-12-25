"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { useBookProgress } from "@/hooks/use-book-progress";
import { STATUS_LABEL, STATUSES, type BookView, type ShelfOption, type Status } from "@/lib/types";
import { deleteBook, setOnShelf } from "@/server/actions";
import { BookCover } from "./book-cover";
import { BookForm } from "./book-form";
import { QuickProgress } from "./book-item";
import { ConfirmButton } from "./confirm-button";
import { ProgressBar } from "./progress-bar";
import { RatingInput } from "./rating";

export function BookTracker({ book: initial }: { book: BookView }) {
  const progress = useBookProgress(initial);
  const { book, change } = progress;
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-5 sm:grid-cols-[10rem_1fr] sm:gap-8">
      <div>
        <BookCover book={book} size="lg" />
      </div>
      <div className="flex min-w-0 flex-col gap-4 max-sm:contents">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl leading-tight font-medium break-words sm:text-3xl">{book.title}</h1>
          <p className="mt-1 text-muted-foreground">{book.author}</p>
          <div className="mt-2">
            <RatingInput bookId={book.id} value={book.rating} />
          </div>
        </div>
        <div className="space-y-3 max-sm:col-span-2 sm:max-w-md">
          <ProgressBar book={book} />
          {(book.totalChapters || book.currentChapter > 0) && (
            <p className="text-xs text-muted-foreground tabular-nums">
              Chapter {book.currentChapter}
              {book.totalChapters ? ` of ${book.totalChapters}` : ""}
            </p>
          )}
          <QuickProgress progress={progress} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="status" className="mb-1.5">
                Status
              </Label>
              <NativeSelect
                id="status"
                value={book.status}
                onChange={(e) => change({ kind: "status", status: e.target.value as Status })}
              >
                {STATUSES.map((s) => (
                  <NativeSelectOption key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            {/* Remounts when the saved page changes, so the field always shows it. */}
            <PageForm
              key={initial.currentPage}
              page={initial.currentPage}
              total={initial.totalPages}
              onSave={(value) => change({ kind: "page", value })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function PageForm({ page, total, onSave }: { page: number; total: number; onSave: (n: number) => void }) {
  const [value, setValue] = useState(String(page));
  const n = Number(value);
  const valid = value.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= total;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && n !== page) onSave(n);
      }}
    >
      <Label htmlFor="page" className="mb-1.5">
        I&apos;m on page
      </Label>
      <div className="flex gap-2">
        <Input
          id="page"
          type="number"
          inputMode="numeric"
          min={0}
          max={total}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={!valid || undefined}
          aria-describedby={valid ? undefined : "page-error"}
        />
        <Button type="submit" variant="outline" disabled={!valid || n === page}>
          Save
        </Button>
      </div>
      {!valid && (
        <p id="page-error" className="mt-1 text-xs text-destructive">
          Enter 0 to {total}
        </p>
      )}
    </form>
  );
}

export function BookActions({ book }: { book: BookView }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
        Edit
      </Button>
      <ConfirmButton
        trigger={
          <Button variant="ghost" size="sm">
            Delete
          </Button>
        }
        title={`Delete ${book.title}?`}
        description="This also deletes its quotes, notes and reading history. It can't be undone."
        action="Delete book"
        run={() => deleteBook(book.id)}
        onDone={() => {
          toast("Book deleted");
          router.replace("/library");
        }}
      />
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit book</DialogTitle>
            <DialogDescription className="sr-only">Change the details of {book.title}.</DialogDescription>
          </DialogHeader>
          <BookForm
            book={book}
            onDone={() => {
              setEditing(false);
              toast.success("Changes saved");
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ShelfPicker({ bookId, shelves, on }: { bookId: string; shelves: ShelfOption[]; on: string[] }) {
  const [pending, start] = useTransition();
  return (
    <fieldset disabled={pending}>
      {shelves.map((s) => (
        <label key={s.id} className="flex min-h-11 items-center gap-2.5 text-sm md:min-h-8">
          <input
            type="checkbox"
            className="size-4 accent-primary"
            checked={on.includes(s.id)}
            onChange={(e) => {
              const checked = e.target.checked;
              start(async () => {
                const r = await setOnShelf(s.id, bookId, checked);
                if (!r.ok) toast.error(r.error);
              });
            }}
          />
          {s.name}
        </label>
      ))}
    </fieldset>
  );
}
