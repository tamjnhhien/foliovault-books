"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Format } from "@/lib/transfer";
import { localToday, plural } from "@/lib/utils";
import { commitImport, previewImport, type ImportPreview } from "@/server/actions";

const MAX_BYTES = 3_500_000;
const SHOWN = 50;

type Loaded = { name: string; text: string; format: Format; preview: ImportPreview };

export function ImportPanel() {
  const [pending, start] = useTransition();
  const [file, setFile] = useState<Loaded>();
  const [error, setError] = useState<string>();
  const [overwrite, setOverwrite] = useState(false);

  function choose(f: File | undefined) {
    if (!f) return;
    setFile(undefined);
    setError(undefined);
    const format = /\.json$/i.test(f.name) ? "json" : /\.csv$/i.test(f.name) ? "csv" : null;
    if (!format) return setError(`${f.name} is not a .json or .csv file.`);
    if (f.size > MAX_BYTES) return setError(`${f.name} is larger than 3.5 MB. Split it into smaller files.`);
    start(async () => {
      try {
        const text = await f.text();
        setFile({ name: f.name, text, format, preview: await previewImport(text, format) });
      } catch {
        setError("The file could not be checked. Check your connection and try again.");
      }
    });
  }

  function save() {
    if (!file) return;
    start(async () => {
      const r = await commitImport(file.text, file.format, overwrite, localToday()).catch(() => ({
        ok: false as const,
        error: "The import did not finish. Reload the page to see what was saved.",
      }));
      if (!r.ok) return setError(r.error);
      const { added, updated, skipped } = r.data;
      setFile(undefined);
      toast.success(
        `Import finished: ${plural(added, "book")} added` +
          (updated ? `, ${updated} updated` : "") +
          (skipped ? `, ${skipped} skipped` : ""),
      );
    });
  }

  const preview = file?.preview;
  return (
    <div className="space-y-4">
      <label className="inline-flex h-11 cursor-pointer items-center rounded-md border border-input px-4 text-sm font-medium focus-within:ring-[3px] focus-within:ring-ring/50 hover:bg-accent md:h-9">
        {pending && !file ? "Checking file…" : "Choose file"}
        <input
          type="file"
          accept=".json,.csv,application/json,text/csv"
          className="sr-only"
          disabled={pending}
          onChange={(e) => {
            choose(e.target.files?.[0]);
            // Lets the same file be chosen again after it is fixed.
            e.target.value = "";
          }}
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {file && preview && !preview.ok && (
        <div role="alert" className="rounded-lg border border-destructive/50 p-4 text-sm">
          <p className="font-medium">
            {file.name} has {plural(preview.issues.length, "problem")}. Nothing was imported.
          </p>
          <p className="mt-1 mb-3 text-muted-foreground">Fix the file and choose it again.</p>
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="pr-4 pb-1 font-normal">Where</th>
                  <th className="pr-4 pb-1 font-normal">Field</th>
                  <th className="pb-1 font-normal">Problem</th>
                </tr>
              </thead>
              <tbody className="align-top">
                {preview.issues.slice(0, SHOWN).map((i, n) => (
                  <tr key={n}>
                    <td className="py-1 pr-4 whitespace-nowrap">{i.row}</td>
                    <td className="py-1 pr-4">{i.field}</td>
                    <td className="py-1 break-words">{i.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.issues.length > SHOWN && (
              <p className="mt-2 text-muted-foreground">And {preview.issues.length - SHOWN} more.</p>
            )}
          </div>
        </div>
      )}

      {file && preview?.ok && <Preview file={file} preview={preview} />}
      {file && preview?.ok && (
        <>
          {preview.books.some((b) => b.exists) && (
            <fieldset className="text-sm">
              <legend className="mb-1 font-medium">Books already in your library</legend>
              {(
                [
                  [false, "Skip them"],
                  [true, "Replace their details and add missing quotes and notes"],
                ] as const
              ).map(([v, label]) => (
                <label key={label} className="flex min-h-11 items-center gap-2.5 md:min-h-8">
                  <input
                    type="radio"
                    name="existing"
                    className="size-4 accent-primary"
                    checked={overwrite === v}
                    onChange={() => setOverwrite(v)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          <div className="flex gap-2">
            <Button onClick={save} disabled={pending}>
              {pending ? "Importing…" : "Import"}
            </Button>
            <Button variant="ghost" onClick={() => setFile(undefined)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Preview({ file, preview }: { file: Loaded; preview: Extract<ImportPreview, { ok: true }> }) {
  const existing = preview.books.filter((b) => b.exists).length;
  const notes = preview.books.reduce((n, b) => n + b.notes, 0);
  return (
    <div className="rounded-lg border p-4 text-sm">
      <p className="font-medium">{file.name} is ready to import</p>
      <p className="mt-1 mb-3 text-muted-foreground">
        {plural(preview.books.length - existing, "new book")}, {existing} already in your library,{" "}
        {plural(notes, "quote or note", "quotes and notes")}
        {preview.shelves > 0 && `, ${plural(preview.shelves, "shelf", "shelves")}`}.
      </p>
      <ul className="max-h-72 divide-y overflow-auto">
        {preview.books.slice(0, SHOWN).map((b, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4 py-1.5">
            <span className="min-w-0 truncate">
              {b.title} <span className="text-muted-foreground">by {b.author}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">{b.exists ? "Already in library" : "New"}</span>
          </li>
        ))}
      </ul>
      {preview.books.length > SHOWN && (
        <p className="mt-2 text-muted-foreground">And {preview.books.length - SHOWN} more.</p>
      )}
    </div>
  );
}
