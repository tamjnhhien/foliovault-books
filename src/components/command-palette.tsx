"use client";

import {
  FilterIcon,
  HomeIcon,
  KeyboardIcon,
  LibraryIcon,
  PlusIcon,
  QuoteIcon,
  RowsIcon,
  SettingsIcon,
  SunMoonIcon,
  XIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { percent } from "@/lib/progress";
import { fold, searchBooks } from "@/lib/search";
import { useUi } from "@/lib/store";
import { STATUS_LABEL, STATUSES, type BookView, type ShelfOption, type Status } from "@/lib/types";
import { useToggleTheme } from "./hotkeys";

export function CommandPalette({ books, shelves }: { books: BookView[]; shelves: ShelfOption[] }) {
  const { panel, open } = useUi();
  return (
    <CommandDialog
      open={panel === "palette"}
      onOpenChange={(o) => open(o ? "palette" : null)}
      title="Search and commands"
      description="Search your books, or pick a command."
      className="top-[12%] translate-y-0 sm:max-w-xl"
      showCloseButton={false}
      shouldFilter={false}
    >
      {/* Mounted only while open, so every visit starts with an empty search. */}
      <PaletteBody books={books} shelves={shelves} />
    </CommandDialog>
  );
}

function PaletteBody({ books, shelves }: { books: BookView[]; shelves: ShelfOption[] }) {
  const router = useRouter();
  const open = useUi((s) => s.open);
  const toggleTheme = useToggleTheme();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Status | null>(null);

  const go = (href: string) => () => {
    open(null);
    router.push(href);
  };
  const words = fold(query).split(/\s+/).filter(Boolean);
  const matches = (label: string) => words.every((w) => fold(label).includes(w));

  const commands = [
    { label: "Add a book", icon: PlusIcon, keys: "N", run: () => open("add") },
    { label: "Go to Dashboard", icon: HomeIcon, keys: "G D", run: go("/") },
    { label: "Go to Library", icon: LibraryIcon, keys: "G L", run: go("/library") },
    { label: "Go to Shelves", icon: RowsIcon, run: go("/shelves") },
    { label: "Go to Quotes and notes", icon: QuoteIcon, run: go("/notes") },
    { label: "Go to Settings, export, import", icon: SettingsIcon, run: go("/settings") },
    {
      label: "Switch light or dark mode",
      icon: SunMoonIcon,
      keys: "Shift D",
      run: () => {
        toggleTheme();
        open(null);
      },
    },
    { label: "Keyboard shortcuts", icon: KeyboardIcon, keys: "?", run: () => open("shortcuts") },
  ].filter((c) => !scope && matches(c.label));
  const filters = STATUSES.filter((s) => !scope && matches(`Filter by ${STATUS_LABEL[s]}`));
  const shelfHits = scope || !words.length ? [] : shelves.filter((s) => matches(s.name)).slice(0, 5);
  const bookHits = searchBooks(scope ? books.filter((b) => b.status === scope) : books, query).slice(
    0,
    words.length || scope ? 30 : 6,
  );

  const bookGroup = bookHits.length > 0 && (
    <CommandGroup heading={words.length || scope ? "Books" : "Recent books"}>
      {bookHits.map((b) => (
        <CommandItem key={b.id} value={`book-${b.id}`} onSelect={go(`/library/${b.id}`)}>
          <span className="min-w-0 flex-1">
            <span className="block truncate">{b.title}</span>
            <span className="block truncate text-xs text-muted-foreground">{b.author}</span>
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {b.status === "READING" ? `${percent(b)}%` : STATUS_LABEL[b.status]}
          </span>
        </CommandItem>
      ))}
    </CommandGroup>
  );

  return (
    <>
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={scope ? `Search in ${STATUS_LABEL[scope]}` : "Search title, author, genre, ISBN or tag"}
        onKeyDown={(e) => {
          if (e.key === "Backspace" && !query && scope) setScope(null);
        }}
      />
      {scope && (
        <button
          type="button"
          onClick={() => setScope(null)}
          className="mx-3 mt-2 flex min-h-11 items-center gap-1.5 self-start rounded-md bg-secondary px-2.5 text-xs md:min-h-7"
        >
          {STATUS_LABEL[scope]} <XIcon className="size-3" />
          <span className="sr-only">Remove filter</span>
        </button>
      )}
      <CommandList className="pb-2">
        <CommandEmpty>Nothing matches. Try fewer words.</CommandEmpty>
        {words.length > 0 || scope ? bookGroup : null}
        {shelfHits.length > 0 && (
          <CommandGroup heading="Shelves">
            {shelfHits.map((s) => (
              <CommandItem key={s.id} value={`shelf-${s.id}`} onSelect={go(`/shelves/${s.id}`)}>
                <RowsIcon /> {s.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {commands.length > 0 && (
          <CommandGroup heading="Commands">
            {commands.map((c) => (
              <CommandItem key={c.label} value={c.label} onSelect={c.run}>
                <c.icon /> {c.label}
                {c.keys && <CommandShortcut className="tracking-normal max-md:hidden">{c.keys}</CommandShortcut>}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {words.length > 0 || scope ? null : bookGroup}
        {filters.length > 0 && (
          <CommandGroup heading="Filter books">
            {filters.map((s) => (
              <CommandItem
                key={s}
                value={`filter-${s}`}
                onSelect={() => {
                  setScope(s);
                  setQuery("");
                }}
              >
                <FilterIcon /> Filter by {STATUS_LABEL[s]}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </>
  );
}
