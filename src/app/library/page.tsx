import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LibraryView } from "@/components/library-view";
import { AddBookButton } from "@/components/open-button";
import { EmptyState, PageHeader } from "@/components/page";
import { getBooks } from "@/server/queries";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  const [books, jar] = await Promise.all([getBooks(), cookies()]);
  return (
    <>
      <PageHeader title="Library">
        <div className="max-md:hidden">
          <AddBookButton />
        </div>
      </PageHeader>
      {books.length ? (
        <LibraryView books={books} initialView={jar.get("fv_view")?.value === "grid" ? "grid" : "list"} />
      ) : (
        <EmptyState title="No books yet" action={<AddBookButton />}>
          Add your first book, or import a CSV or JSON file from Settings.
        </EmptyState>
      )}
    </>
  );
}
