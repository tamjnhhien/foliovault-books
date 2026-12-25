import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookActions, BookTracker, ShelfPicker } from "@/components/book-detail";
import { BookNotes } from "@/components/notes";
import { describeActivity } from "@/lib/activity";
import { formatDate, timeAgo } from "@/lib/utils";
import { getBook, getShelves, toView } from "@/server/queries";

export async function generateMetadata({ params }: PageProps<"/library/[id]">): Promise<Metadata> {
  const book = await getBook((await params).id);
  return { title: book?.title ?? "Book not found" };
}

const requestTime = () => Date.now();

export default async function BookPage({ params }: PageProps<"/library/[id]">) {
  const [row, shelves] = await Promise.all([getBook((await params).id), getShelves()]);
  if (!row) notFound();
  const book = toView(row);
  const now = requestTime();

  const facts: [string, React.ReactNode][] = [
    [
      "Genre",
      <Link
        key="g"
        href={`/library?genre=${encodeURIComponent(book.genre)}`}
        className="underline-offset-4 hover:underline max-md:-my-3 max-md:inline-block max-md:py-3"
      >
        {book.genre}
      </Link>,
    ],
    ["Published", book.publishedYear],
    ["Length", `${book.totalPages.toLocaleString("en-GB")} pages`],
    ["Started", book.startedAt && formatDate(book.startedAt)],
    ["Finished", book.finishedAt && formatDate(book.finishedAt)],
    ["Tags", book.tags.join(", ")],
    ["ISBN", book.isbn],
    [
      "Source",
      book.sourceUrl && (
        <a
          key="s"
          href={book.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="text-primary underline underline-offset-4 max-md:-my-3 max-md:inline-block max-md:py-3"
        >
          {new URL(book.sourceUrl).hostname.replace(/^www\./, "")}
        </a>
      ),
    ],
  ];

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-2">
        <Link
          href="/library"
          className="flex min-h-11 items-center rounded-sm text-sm text-muted-foreground hover:text-foreground md:min-h-8"
        >
          Library
        </Link>
        <div className="flex gap-1">
          <BookActions book={book} />
        </div>
      </div>

      <BookTracker book={book} />

      <div className="mt-10 grid gap-10 md:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="min-w-0 space-y-10">
          {book.description && (
            <p className="max-w-prose text-sm leading-relaxed whitespace-pre-line">{book.description}</p>
          )}
          <BookNotes
            bookId={book.id}
            notes={row.notes.map(({ id, type, content, page }) => ({ id, type, content, page }))}
          />
        </div>
        <aside className="space-y-8 text-sm">
          <section aria-labelledby="details">
            <h2 id="details" className="mb-2 font-semibold">
              Details
            </h2>
            <dl className="space-y-1.5">
              {facts.map(([label, value]) =>
                value ? (
                  <div key={label} className="grid grid-cols-[5.5rem_1fr]">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="min-w-0 break-words">{value}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </section>
          <section aria-labelledby="on-shelves">
            <h2 id="on-shelves" className="mb-1 font-semibold">
              Shelves
            </h2>
            {shelves.length ? (
              <ShelfPicker bookId={book.id} shelves={shelves} on={row.shelves.map((s) => s.shelfId)} />
            ) : (
              <Link href="/shelves" className="text-primary underline underline-offset-4">
                Create your first shelf
              </Link>
            )}
          </section>
          <section aria-labelledby="history">
            <h2 id="history" className="mb-2 font-semibold">
              History
            </h2>
            <ul className="space-y-2">
              {row.activities.map((a) => (
                <li key={a.id}>
                  {describeActivity(a)}
                  <span className="block text-xs text-muted-foreground">{timeAgo(a.createdAt.toISOString(), now)}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
