"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUi } from "@/lib/store";
import { BookForm } from "./book-form";

const SHORTCUTS: [string, string[]][] = [
  ["Open the command palette", ["Ctrl or ⌘", "K"]],
  ["Add a book", ["N"]],
  ["Go to Library", ["G", "L"]],
  ["Go to Dashboard", ["G", "D"]],
  ["Switch light or dark mode", ["Shift", "D"]],
  ["Show this list", ["?"]],
];

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm border bg-surface px-1.5 font-sans text-xs text-muted-foreground">
      {children}
    </kbd>
  );
}

export function GlobalDialogs() {
  const router = useRouter();
  const { panel, open } = useUi();
  const close = (isOpen: boolean) => !isOpen && open(null);

  return (
    <>
      <Dialog open={panel === "add"} onOpenChange={close}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a book</DialogTitle>
            <DialogDescription>Title, author and page count are enough to start.</DialogDescription>
          </DialogHeader>
          <BookForm
            onDone={(id) => {
              open(null);
              toast.success("Book added", { action: { label: "Open", onClick: () => router.push(`/library/${id}`) } });
            }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={panel === "shortcuts"} onOpenChange={close}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>They pause while you type in a field.</DialogDescription>
          </DialogHeader>
          <dl className="divide-y text-sm">
            {SHORTCUTS.map(([label, keys]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                <dt>{label}</dt>
                <dd className="flex gap-1">
                  {keys.map((k) => (
                    <Kbd key={k}>{k}</Kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  );
}
