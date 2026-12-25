import type { Metadata } from "next";
import Link from "next/link";
import { NotesList } from "@/components/notes";
import { EmptyState, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { getNotes } from "@/server/queries";

export const metadata: Metadata = { title: "Quotes and notes" };

export default async function NotesPage() {
  const notes = await getNotes();
  return (
    <>
      <PageHeader title="Quotes and notes" />
      {notes.length ? (
        <NotesList notes={notes.map(({ id, type, content, page, book }) => ({ id, type, content, page, book }))} />
      ) : (
        <EmptyState
          title="No quotes or notes yet"
          action={
            <Button asChild>
              <Link href="/library">Go to Library</Link>
            </Button>
          }
        >
          Open a book and save a line you want to remember. It will show up here.
        </EmptyState>
      )}
    </>
  );
}
