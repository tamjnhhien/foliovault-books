import Link from "next/link";
import { EmptyState } from "@/components/page";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      title="Nothing here"
      action={
        <Button asChild>
          <Link href="/library">Go to Library</Link>
        </Button>
      }
    >
      This book, shelf or page doesn&apos;t exist, or it was deleted.
    </EmptyState>
  );
}
