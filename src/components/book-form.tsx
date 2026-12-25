"use client";

import { ChevronRightIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { STATUS_LABEL, STATUSES, type BookView, type FieldErrors, type Status } from "@/lib/types";
import { localToday } from "@/lib/utils";
import { createBook, updateBook } from "@/server/actions";
import { Field } from "./form-field";

const GENRES = [
  "Classic Literature",
  "Literary Fiction",
  "Historical Fiction",
  "Science Fiction",
  "Fantasy",
  "Mystery",
  "Poetry",
  "Essays & Craft",
  "Memoir",
  "Biography",
  "History",
  "Philosophy",
  "Psychology",
  "Science",
];

/** Fields inside "More details". The section opens when one of them has an error. */
const EXTRA = [
  "totalChapters",
  "currentPage",
  "currentChapter",
  "rating",
  "startedAt",
  "finishedAt",
  "isbn",
  "publishedYear",
  "tags",
  "sourceUrl",
  "description",
];

export function BookForm({ book, onDone }: { book?: BookView; onDone: (id: string) => void }) {
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [status, setStatus] = useState<Status>(book?.status ?? "WANT_TO_READ");
  const [more, setMore] = useState(Boolean(book));

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = Object.fromEntries(new FormData(e.currentTarget));
    start(async () => {
      const today = localToday();
      const r = await (book ? updateBook(book.id, input, today) : createBook(input, today)).catch(() => ({
        ok: false as const,
        error: "Not saved. Check your connection and try again.",
        fieldErrors: undefined,
      }));
      if (r.ok) return onDone(r.data.id);
      const fields: FieldErrors = {};
      // "tags.2" belongs to the tags field.
      for (const [k, v] of Object.entries(r.fieldErrors ?? {})) fields[k.split(".")[0]] ??= v;
      setErrors(fields);
      setFormError(Object.keys(fields).length ? "Some fields need a fix before this can be saved." : r.error);
      if (Object.keys(fields).some((k) => EXTRA.includes(k))) setMore(true);
    });
  }

  const text = (name: keyof BookView, label: string, props: React.ComponentProps<"input"> = {}, hint?: string) => (
    <Field id={`book-${name}`} label={label} error={errors[name]} hint={hint}>
      {(a) => <Input name={name} defaultValue={String(book?.[name] ?? "")} autoComplete="off" {...a} {...props} />}
    </Field>
  );
  const number = { type: "number", inputMode: "numeric", min: 0, step: 1 } as const;

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      {text("title", "Title", { required: true, autoFocus: !book })}
      {text("author", "Author", { required: true })}
      <div className="grid grid-cols-[1fr_1.35fr] gap-4 sm:grid-cols-2">
        {text("totalPages", "Total pages", { ...number, min: 1, required: true })}
        <Field id="book-status" label="Status" error={errors.status}>
          {(a) => (
            <NativeSelect name="status" value={status} onChange={(e) => setStatus(e.target.value as Status)} {...a}>
              {STATUSES.map((s) => (
                <NativeSelectOption key={s} value={s}>
                  {STATUS_LABEL[s]}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>
      {text("genre", "Genre", { list: "book-genres" })}
      <datalist id="book-genres">
        {GENRES.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>

      <details className="group" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
        <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-medium md:min-h-8 [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon className="size-4 transition-transform group-open:rotate-90" /> More details
        </summary>
        <div className="grid gap-4 pt-2">
          <div className="grid grid-cols-2 gap-4">
            {status !== "FINISHED" && text("currentPage", "Current page", number)}
            {text("totalChapters", "Total chapters", { ...number, min: 1 })}
            {status !== "FINISHED" && text("currentChapter", "Current chapter", number)}
            <Field id="book-rating" label="Rating" error={errors.rating}>
              {(a) => (
                <NativeSelect name="rating" defaultValue={book?.rating ?? ""} {...a}>
                  <NativeSelectOption value="">Not rated</NativeSelectOption>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <NativeSelectOption key={n} value={n}>
                      {n} of 5
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </Field>
            {text("startedAt", "Started", { type: "date" })}
            {status === "FINISHED" && text("finishedAt", "Finished", { type: "date" })}
            {text("publishedYear", "Year published", { type: "number", inputMode: "numeric" })}
            {text("isbn", "ISBN")}
          </div>
          <Field id="book-tags" label="Tags" error={errors.tags} hint="Separate tags with commas">
            {(a) => <Input name="tags" defaultValue={book?.tags.join(", ")} autoComplete="off" {...a} />}
          </Field>
          {text("sourceUrl", "Source", { type: "url", placeholder: "https://" }, "Where these details come from")}
          <Field id="book-description" label="Description" error={errors.description}>
            {(a) => <Textarea name="description" rows={3} defaultValue={book?.description ?? ""} {...a} />}
          </Field>
        </div>
      </details>

      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <Button type="submit" disabled={pending} className="justify-self-end max-md:w-full">
        {pending ? "Saving…" : book ? "Save changes" : "Add book"}
      </Button>
    </form>
  );
}
