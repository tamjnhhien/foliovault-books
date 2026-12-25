import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookRow } from "@/components/book-item";
import { EmptyState, PageHeader } from "@/components/page";
import { DeleteShelfButton, ShelfBooksButton, ShelfDialogButton } from "@/components/shelves";
import { getBooks, getShelf, toView } from "@/server/queries";

export async function generateMetadata({ params }: PageProps<"/shelves/[id]">): Promise<Metadata> {
  return { title: (await getShelf((await params).id))?.name ?? "Shelf not found" };
}

export default async function ShelfPage({ params }: PageProps<"/shelves/[id]">) {
  const [shelf, books] = await Promise.all([getShelf((await params).id), getBooks()]);
  if (!shelf) notFound();
  const { id, name, description } = shelf;
  return (
    <>
      <Link
        href="/shelves"
        className="mb-2 inline-flex min-h-11 items-center rounded-sm text-sm text-muted-foreground hover:text-foreground md:min-h-8"
      >
        Shelves
      </Link>
      <PageHeader title={name} description={description ?? undefined}>
        <ShelfBooksButton shelfId={id} books={books} on={shelf.books.map((b) => b.bookId)} />
        <ShelfDialogButton shelf={{ id, name, description }} />
        <DeleteShelfButton shelf={{ id, name, description }} />
      </PageHeader>
      {shelf.books.length ? (
        <ul className="divide-y">
          {shelf.books.map(({ book }) => (
            <BookRow key={book.id} book={toView(book)} />
          ))}
        </ul>
      ) : (
        <EmptyState title="This shelf is empty">Use Choose books to put books from your library here.</EmptyState>
      )}
    </>
  );
}
