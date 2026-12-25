import type { Metadata } from "next";
import Link from "next/link";
import { BookRow } from "@/components/book-item";
import { cloth, Ribbon } from "@/components/book-cover";
import { AddBookButton } from "@/components/open-button";
import { EmptyState, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { describeActivity } from "@/lib/activity";
import { percent } from "@/lib/progress";
import { STATUS_LABEL, type BookView } from "@/lib/types";
import { hash, plural, timeAgo } from "@/lib/utils";
import { getBooks, getRecentActivity } from "@/server/queries";

export const metadata: Metadata = { title: "Dashboard" };

const requestTime = () => Date.now();

export default async function DashboardPage() {
  const [books, activity] = await Promise.all([getBooks(), getRecentActivity()]);
  if (!books.length) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <EmptyState
          title="Your vault is empty"
          action={
            <div className="flex flex-wrap gap-2">
              <AddBookButton />
              <Button variant="outline" asChild>
                <Link href="/settings">Import a file</Link>
              </Button>
            </div>
          }
        >
          Add the book you are reading now, or bring in a list from a CSV or JSON file.
        </EmptyState>
      </>
    );
  }

  const now = requestTime();
  const reading = books.filter((b) => b.status === "READING");
  const finished = books.filter((b) => b.status === "FINISHED");
  const rated = books.filter((b) => b.rating !== null);
  const pages = books.reduce((n, b) => n + b.currentPage, 0);
  const average = rated.length ? rated.reduce((n, b) => n + b.rating!, 0) / rated.length : null;
  const begun = books
    .filter((b) => b.currentPage > 0)
    .sort((a, b) => (a.finishedAt ?? "9999").localeCompare(b.finishedAt ?? "9999"));

  const stats = [
    ["Books finished", finished.length.toLocaleString("en-GB")],
    ["Pages read", pages.toLocaleString("en-GB")],
    ["Average rating", average ? `${average.toFixed(1)} of 5` : "Not rated yet"],
    ["Reading now", reading.length.toLocaleString("en-GB")],
  ];

  return (
    <>
      <PageHeader title="Dashboard" />

      {begun.length > 0 && <SpineShelf books={begun} />}

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-10" aria-labelledby="reading">
        <h2 id="reading" className="font-semibold">
          Continue reading
        </h2>
        {reading.length ? (
          <ul className="divide-y">
            {reading.slice(0, 5).map((b) => (
              <BookRow key={b.id} book={b} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No book in progress.{" "}
            <Link href="/library?status=WANT_TO_READ" className="text-primary underline underline-offset-4">
              Pick one you want to read
            </Link>
          </p>
        )}
      </section>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <GenreChart books={books} />
        <section aria-labelledby="activity">
          <h2 id="activity" className="mb-3 font-semibold">
            Recent activity
          </h2>
          <ul className="space-y-1 text-sm">
            {activity.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/library/${a.bookId}`}
                  className="-mx-2 flex min-h-11 items-baseline justify-between gap-4 rounded-md px-2 py-1 hover:bg-accent"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{a.book.title}</span>
                    <span className="block text-muted-foreground">{describeActivity(a)}</span>
                  </span>
                  <time dateTime={a.createdAt.toISOString()} className="shrink-0 text-xs text-muted-foreground">
                    {timeAgo(a.createdAt.toISOString(), now)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

/** Every book you have opened: thickness is its length, the ribbon is how far you got. */
function SpineShelf({ books }: { books: BookView[] }) {
  return (
    <section aria-label="Books you have opened">
      <ul className="flex items-end gap-0.5 overflow-x-auto border-b-4 border-secondary px-1 pt-1">
        {books.slice(-40).map((b) => (
          <li key={b.id} className="shrink-0">
            <Link
              href={`/library/${b.id}`}
              title={`${b.title}, ${percent(b)}% of ${plural(b.totalPages, "page")}`}
              aria-label={`${b.title}, ${STATUS_LABEL[b.status]}, ${percent(b)}% read`}
              className="relative flex items-center justify-center overflow-hidden rounded-t-[3px] text-white ring-1 ring-black/10 ring-inset hover:brightness-115 focus-visible:-outline-offset-2 focus-visible:outline-white dark:ring-white/10"
              style={{
                backgroundColor: cloth(b),
                width: Math.min(92, Math.max(44, 32 + b.totalPages / 12)),
                height: 168 + (hash(b.title) % 5) * 9,
              }}
            >
              <span className="line-clamp-2 max-h-[88%] rotate-180 px-1 font-serif text-[0.9rem] leading-tight [writing-mode:vertical-rl]">
                {b.title}
              </span>
              <Ribbon value={percent(b)} className="right-1 w-1" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        Thicker spines are longer books. The ribbon hangs as far down as you have read.
      </p>
    </section>
  );
}

function GenreChart({ books }: { books: BookView[] }) {
  const counts = new Map<string, number>();
  for (const b of books) counts.set(b.genre, (counts.get(b.genre) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const rows = sorted.slice(0, 6);
  const rest = sorted.slice(6);
  const max = sorted[0][1];
  return (
    <section aria-labelledby="genres">
      <h2 id="genres" className="mb-3 font-semibold">
        Books by genre
      </h2>
      <ul className="space-y-1">
        {rows.map(([genre, n]) => (
          <li key={genre}>
            <Link
              href={`/library?genre=${encodeURIComponent(genre)}`}
              className="-mx-2 grid min-h-11 grid-cols-[9rem_1fr] items-center gap-3 rounded-md px-2 text-sm hover:bg-accent md:min-h-8"
            >
              <span className="truncate">{genre}</span>
              <Bar n={n} max={max} />
            </Link>
          </li>
        ))}
        {rest.length > 0 && (
          <li className="grid min-h-8 grid-cols-[9rem_1fr] items-center gap-3 text-sm text-muted-foreground">
            <span className="col-span-2">
              {plural(
                rest.reduce((t, [, n]) => t + n, 0),
                "book",
              )}{" "}
              in {plural(rest.length, "other genre")}
            </span>
          </li>
        )}
      </ul>
    </section>
  );
}

function Bar({ n, max }: { n: number; max: number }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-3 rounded-r-[4px] bg-primary" style={{ width: `calc((100% - 2rem) * ${n / max})` }} />
      <span className="tabular-nums">{n}</span>
    </span>
  );
}
