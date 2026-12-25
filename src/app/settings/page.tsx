import type { Metadata } from "next";
import { ImportPanel } from "@/components/import-panel";
import { PageHeader } from "@/components/page";
import { ThemePicker } from "@/components/theme-picker";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-2xl divide-y [&>section]:py-7 [&>section:first-child]:pt-0">
        <section aria-labelledby="appearance">
          <h2 id="appearance" className="mb-3 font-semibold">
            Appearance
          </h2>
          <ThemePicker />
        </section>
        <section aria-labelledby="export">
          <h2 id="export" className="font-semibold">
            Export
          </h2>
          <p className="mt-1 mb-3 text-sm text-muted-foreground">
            Both files hold every book with its progress, rating, shelves, quotes and notes. JSON also keeps empty
            shelves and shelf descriptions. Reading history is not included.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <a href="/api/export?format=json" download>
                Export JSON
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href="/api/export?format=csv" download>
                Export CSV
              </a>
            </Button>
          </div>
        </section>
        <section aria-labelledby="import">
          <h2 id="import" className="font-semibold">
            Import
          </h2>
          <p className="mt-1 mb-3 text-sm text-muted-foreground">
            Choose a JSON or CSV file. You will see what it contains before anything is saved. A CSV needs at least the
            columns title, author and totalPages.
          </p>
          <ImportPanel />
        </section>
      </div>
    </>
  );
}
