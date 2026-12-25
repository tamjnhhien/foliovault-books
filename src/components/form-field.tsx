import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

/** Label, control and error, wired together for screen readers. */
export function Field({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode;
}) {
  const note = error ?? hint;
  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1.5">
        {label}
      </Label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={error ? "mt-1 text-sm text-destructive" : "mt-1 text-xs text-muted-foreground"}>
          {note}
        </p>
      )}
    </div>
  );
}
