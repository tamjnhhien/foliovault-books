"use client";

import { LayoutGridIcon, ListIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { percent } from "@/lib/progress";
import { searchBooks } from "@/lib/search";
import { savePreference } from "@/lib/store";
import { STATUS_LABEL, STATUSES, type BookView } from "@/lib/types";
import { cn, plural } from "@/lib/utils";
import { BookCard, BookRow } from "./book-item";
import { EmptyState } from "./page";

const SORTS: Record<string, { label: string; by: (a: BookView, b: BookView) => number }> = {
  recent: { label: "Recently updated", by: (a, b) => b.updatedAt.localeCompare(a.updatedAt) },
  title: { label: "Title", by: (a, b) => a.title.localeCompare(b.title) },
  author: { label: "Author", by: (a, b) => a.author.localeCompare(b.author) },
  progress: { label: "Progress", by: (a, b) => percent(b) - percent(a) },
  rating: { label: "Rating", by: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) },
};

export function LibraryView({ books, initialView }: { books: BookView[]; initialView: "list" | "grid" }) {
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [view, setView] = useState(initialView);

  const status = STATUSES.find((s) => s === params.get("status"));
  const genre = params.get("genre") ?? "";
  const author = params.get("author") ?? "";
  const sort = SORTS[params.get("sort") ?? ""] ? params.get("sort")! : "recent";

  /** Filters live in the URL, so they survive reloads and can be linked to. */
  function set(changes: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    window.history.replaceState(null, "", next.size ? `?${next}` : window.location.pathname);
  }

  const inScope = searchBooks(
    books.filter((b) => (!genre || b.genre === genre) && (!author || b.author === author)),
    query,
  );
  const shown = inScope.filter((b) => !status || b.status === status);
  // While searching, keep best matches first unless a sort was chosen.
  if (!query.trim() || params.get("sort")) shown.sort(SORTS[sort].by);

  const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));
  const filtered = Boolean(query || genre || author || status);

  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1fr)_9.5rem_9.5rem_11rem_auto]">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search title, author, genre, ISBN or tag"
          aria-label="Search your library"
          className="max-md:col-span-2"
        />
        <NativeSelect aria-label="Genre" value={genre} onChange={(e) => set({ genre: e.target.value })}>
          <NativeSelectOption value="">All genres</NativeSelectOption>
          {unique(books.map((b) => b.genre)).map((g) => (
            <NativeSelectOption key={g}>{g}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Author" value={author} onChange={(e) => set({ author: e.target.value })}>
          <NativeSelectOption value="">All authors</NativeSelectOption>
          {unique(books.map((b) => b.author)).map((a) => (
            <NativeSelectOption key={a}>{a}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect aria-label="Sort by" value={sort} onChange={(e) => set({ sort: e.target.value })}>
          {Object.entries(SORTS).map(([k, s]) => (
            <NativeSelectOption key={k} value={k}>
              {s.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <div role="group" aria-label="Layout" className="flex justify-end">
          {(
            [
              ["list", "List", ListIcon],
              ["grid", "Covers", LayoutGridIcon],
            ] as const
          ).map(([v, label, Icon]) => (
            <Button
              key={v}
              variant={view === v ? "secondary" : "ghost"}
              size="icon"
              aria-label={label}
              aria-pressed={view === v}
              onClick={() => {
                savePreference("fv_view", v);
                setView(v);
              }}
            >
              <Icon />
            </Button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Status" className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 md:mx-0 md:px-0">
        {[undefined, ...STATUSES].map((s) => (
          <button
            key={s ?? "all"}
            type="button"
            aria-pressed={status === s}
            onClick={() => set({ status: s ?? "" })}
            className={cn(
              "-mb-px h-11 shrink-0 border-b-2 px-2.5 text-sm whitespace-nowrap focus-visible:-outline-offset-2 md:h-9",
              status === s
                ? "border-primary font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {s ? STATUS_LABEL[s] : "All"}{" "}
            <span className="text-xs font-normal text-muted-foreground tabular-nums">
              {s ? inScope.filter((b) => b.status === s).length : inScope.length}
            </span>
          </button>
        ))}
      </div>
      <p aria-live="polite" className="sr-only">
        {plural(shown.length, "book")} shown
      </p>

      {shown.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No books match"
            action={
              filtered && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    set({ status: "", genre: "", author: "" });
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          >
            Try a shorter search, or clear the filters to see everything.
          </EmptyState>
        </div>
      ) : view === "list" ? (
        <ul className="divide-y">
          {shown.map((b) => (
            <BookRow key={b.id} book={b} />
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 pt-6 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((b) => (
            <BookCard key={b.id} book={b} />
          ))}
        </ul>
      )}
    </>
  );
}
