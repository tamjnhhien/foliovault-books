"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { EmptyState } from "@/components/page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <EmptyState
      title="This page could not load"
      action={
        <Button
          onClick={() =>
            startTransition(() => {
              router.refresh();
              reset();
            })
          }
        >
          Try again
        </Button>
      }
    >
      FolioVault could not reach its database. If you run this app, check that DATABASE_URL is set, the database is
      running, and migrations have been applied.
    </EmptyState>
  );
}
