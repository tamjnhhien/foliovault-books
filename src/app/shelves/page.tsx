import type { Metadata } from "next";
import Link from "next/link";
import { BookCover } from "@/components/book-cover";
import { EmptyState, PageHeader } from "@/components/page";
import { ShelfDialogButton } from "@/components/shelves";
import { plural } from "@/lib/utils";
import { getShelvesWithBooks } from "@/server/queries";

export const metadata: Metadata = { title: "Shelves" };

export default async function ShelvesPage() {
  const shelves = await getShelvesWithBooks();
  return (
    <>
      <PageHeader title="Shelves">{shelves.length > 0 && <ShelfDialogButton />}</PageHeader>
      {shelves.length ? (
        <ul className="divide-y">
          {shelves.map((s) => (
            <li key={s.id}>
              <Link
                href={`/shelves/${s.id}`}
                className="-mx-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-md px-3 py-4 hover:bg-accent"
              >
                <span className="min-w-0 sm:flex-1">
                  <span className="block font-medium">{s.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {s.description ?? plural(s.books.length, "book")}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  {s.books.slice(0, 5).map(({ book }) => (
                    <BookCover key={book.id} book={book} />
                  ))}
                  {s.books.length > 5 && (
                    <span className="pl-2 text-sm text-muted-foreground">+{s.books.length - 5}</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No shelves yet" action={<ShelfDialogButton />}>
          Group books your own way: Literary Fiction, Essays &amp; Craft, Summer 2027.
        </EmptyState>
      )}
    </>
  );
}
