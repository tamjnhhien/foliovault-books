"use client";

import { Button } from "@/components/ui/button";
import { useUi } from "@/lib/store";

export function AddBookButton() {
  const open = useUi((s) => s.open);
  return <Button onClick={() => open("add")}>Add a book</Button>;
}
