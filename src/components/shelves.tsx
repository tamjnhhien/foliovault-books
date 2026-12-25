"use client";

import { CheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { searchBooks } from "@/lib/search";
import type { BookView, FieldErrors } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createShelf, deleteShelf, setOnShelf, updateShelf } from "@/server/actions";
import { ConfirmButton } from "./confirm-button";
import { Field } from "./form-field";

type Shelf = { id: string; name: string; description: string | null };

export function ShelfDialogButton({ shelf }: { shelf?: Shelf }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = Object.fromEntries(new FormData(e.currentTarget));
    start(async () => {
      const r = shelf ? await updateShelf(shelf.id, input) : await createShelf(input);
      if (!r.ok) {
        setErrors(r.fieldErrors ?? { name: r.error });
        return;
      }
      setErrors({});
      setOpen(false);
      if (!shelf && r.data) router.push(`/shelves/${r.data.id}`);
    });
  }

  return (
    <>
      <Button variant={shelf ? "outline" : "default"} onClick={() => setOpen(true)}>
        {shelf ? "Edit" : "New shelf"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{shelf ? "Edit shelf" : "New shelf"}</DialogTitle>
            <DialogDescription>A book can sit on as many shelves as you like.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} noValidate className="grid gap-4">
            <Field id="shelf-name" label="Name" error={errors.name}>
              {(a) => <Input name="name" defaultValue={shelf?.name} autoFocus autoComplete="off" {...a} />}
            </Field>
            <Field id="shelf-description" label="Description (optional)" error={errors.description}>
              {(a) => <Input name="description" defaultValue={shelf?.description ?? ""} autoComplete="off" {...a} />}
            </Field>
            <Button type="submit" disabled={pending} className="justify-self-end">
              {shelf ? "Save changes" : "Create shelf"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DeleteShelfButton({ shelf }: { shelf: Shelf }) {
  const router = useRouter();
  return (
    <ConfirmButton
      trigger={<Button variant="ghost">Delete</Button>}
      title={`Delete ${shelf.name}?`}
      description="The books on it stay in your library."
      action="Delete shelf"
      run={() => deleteShelf(shelf.id)}
      onDone={() => {
        toast("Shelf deleted");
        router.replace("/shelves");
      }}
    />
  );
}

/** Search the library and tick books on or off the shelf without leaving the page. */
export function ShelfBooksButton({ shelfId, books, on }: { shelfId: string; books: BookView[]; on: string[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [, start] = useTransition();
  return (
    <>
      <Button onClick={() => setOpen(true)}>Choose books</Button>
      <CommandDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          setQuery("");
        }}
        title="Choose books"
        description="Select a book to put it on this shelf or take it off."
        className="top-[12%] translate-y-0"
        showCloseButton={false}
        shouldFilter={false}
      >
        <CommandInput value={query} onValueChange={setQuery} placeholder="Search your library" />
        <CommandList className="p-2">
          <CommandEmpty>No books match.</CommandEmpty>
          {searchBooks(books, query).map((b) => {
            const checked = on.includes(b.id);
            return (
              <CommandItem
                key={b.id}
                value={b.id}
                onSelect={() =>
                  start(async () => {
                    const r = await setOnShelf(shelfId, b.id, !checked);
                    if (!r.ok) toast.error(r.error);
                  })
                }
              >
                <CheckIcon className={cn(!checked && "invisible")} />
                <span className="min-w-0 flex-1 truncate">{b.title}</span>
                <span className="truncate text-xs text-muted-foreground">{b.author}</span>
                <span className="sr-only">{checked ? "On this shelf" : "Not on this shelf"}</span>
              </CommandItem>
            );
          })}
        </CommandList>
        <div className="flex justify-end border-t p-2">
          <Button size="sm" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </CommandDialog>
    </>
  );
}
