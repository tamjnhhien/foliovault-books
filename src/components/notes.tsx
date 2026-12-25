"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import Markdown from "react-markdown";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fold } from "@/lib/search";
import type { FieldErrors, NoteKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createNote, deleteNote, updateNote } from "@/server/actions";
import { ConfirmButton } from "./confirm-button";
import { Field } from "./form-field";
import { EmptyState } from "./page";

export type NoteView = {
  id: string;
  type: NoteKind;
  content: string;
  page: number | null;
  book?: { id: string; title: string; author: string };
};

function NoteForm({ bookId, note, onDone }: { bookId?: string; note?: NoteView; onDone?: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<NoteKind>(note?.type ?? "QUOTE");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, start] = useTransition();
  const uid = note?.id ?? "new";

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = { type, ...Object.fromEntries(new FormData(e.currentTarget)) };
    start(async () => {
      const r = note ? await updateNote(note.id, input) : await createNote(bookId!, input);
      if (!r.ok) {
        setErrors(r.fieldErrors ?? { content: r.error });
        return;
      }
      setErrors({});
      form.current?.reset();
      onDone?.();
    });
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-3 rounded-lg border bg-surface p-3">
      <div role="group" aria-label="Type" className="flex gap-1">
        {(["QUOTE", "NOTE"] as const).map((t) => (
          <Button
            key={t}
            type="button"
            size="sm"
            variant={type === t ? "secondary" : "ghost"}
            aria-pressed={type === t}
            onClick={() => setType(t)}
          >
            {t === "QUOTE" ? "Quote" : "Note"}
          </Button>
        ))}
      </div>
      <Field
        id={`note-content-${uid}`}
        label={type === "QUOTE" ? "Quote" : "Note"}
        error={errors.content}
        hint="Markdown works: **bold**, *italic*, lists and links"
      >
        {(a) => <Textarea name="content" rows={3} defaultValue={note?.content} className="bg-background" {...a} />}
      </Field>
      <div className="flex items-end justify-between gap-3">
        <Field id={`note-page-${uid}`} label="Page" error={errors.page} className="w-40">
          {(a) => (
            <Input
              name="page"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={note?.page ?? ""}
              className="bg-background"
              {...a}
            />
          )}
        </Field>
        <div className="flex gap-2">
          {note && (
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={pending}>
            {note ? "Save changes" : type === "QUOTE" ? "Add quote" : "Add note"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function NoteItem({ note }: { note: NoteView }) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return (
      <li className="py-4">
        <NoteForm note={note} onDone={() => setEditing(false)} />
      </li>
    );
  return (
    <li className="flex gap-2 py-4">
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "note-body max-w-prose break-words",
            note.type === "QUOTE" ? "font-serif text-lg leading-relaxed" : "text-sm leading-relaxed",
          )}
        >
          <Markdown disallowedElements={["img"]}>{note.content}</Markdown>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {note.book && (
            <>
              <Link
                href={`/library/${note.book.id}`}
                className="font-medium text-foreground hover:underline max-md:-my-3.5 max-md:inline-block max-md:min-w-11 max-md:py-3.5"
              >
                {note.book.title}
              </Link>
              {" by "}
              {note.book.author}
              {note.page !== null && ", "}
            </>
          )}
          {note.page !== null && (note.book ? `page ${note.page}` : `Page ${note.page}`)}
          {!note.book && note.page === null && (note.type === "QUOTE" ? "Quote" : "Note")}
        </p>
      </div>
      <div className="flex shrink-0 max-md:flex-col">
        <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => setEditing(true)}>
          <PencilIcon />
        </Button>
        <ConfirmButton
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label="Delete">
              <Trash2Icon />
            </Button>
          }
          title={note.type === "QUOTE" ? "Delete this quote?" : "Delete this note?"}
          description="This can't be undone."
          action="Delete"
          run={() => deleteNote(note.id)}
          onDone={() => toast("Deleted")}
        />
      </div>
    </li>
  );
}

export function BookNotes({ bookId, notes }: { bookId: string; notes: NoteView[] }) {
  return (
    <section aria-labelledby="notes">
      <h2 id="notes" className="mb-3 font-semibold">
        Quotes and notes
      </h2>
      <NoteForm bookId={bookId} />
      {notes.length > 0 ? (
        <ul className="divide-y">
          {notes.map((n) => (
            <NoteItem key={n.id} note={n} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Nothing saved from this book yet.</p>
      )}
    </section>
  );
}

const TABS = [
  ["", "All"],
  ["QUOTE", "Quotes"],
  ["NOTE", "Notes"],
] as const;

export function NotesList({ notes }: { notes: NoteView[] }) {
  const [type, setType] = useState<"" | NoteKind>("");
  const [query, setQuery] = useState("");
  const words = fold(query).split(/\s+/).filter(Boolean);
  const shown = notes.filter((n) => {
    if (type && n.type !== type) return false;
    const text = fold(`${n.content} ${n.book?.title} ${n.book?.author}`);
    return words.every((w) => text.includes(w));
  });
  return (
    <>
      <div className="mb-2 flex flex-wrap gap-2">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search text, book or author"
          aria-label="Search quotes and notes"
          className="md:max-w-sm"
        />
        <div role="group" aria-label="Type" className="flex gap-1">
          {TABS.map(([v, label]) => (
            <Button
              key={v}
              variant={type === v ? "secondary" : "ghost"}
              aria-pressed={type === v}
              onClick={() => setType(v)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <ul className="divide-y">
          {shown.map((n) => (
            <NoteItem key={n.id} note={n} />
          ))}
        </ul>
      ) : (
        <EmptyState title="Nothing matches">Try a shorter search, or switch back to All.</EmptyState>
      )}
    </>
  );
}
