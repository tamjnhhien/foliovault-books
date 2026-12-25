"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const OPTIONS = [
  ["system", "System"],
  ["light", "Light"],
  ["dark", "Dark"],
] as const;
const never = () => () => {};

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  // The saved theme is only known in the browser.
  const mounted = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return (
    <div role="group" aria-label="Theme" className="flex gap-1">
      {OPTIONS.map(([value, label]) => {
        const active = mounted && theme === value;
        return (
          <Button
            key={value}
            variant={active ? "secondary" : "ghost"}
            aria-pressed={active}
            onClick={() => setTheme(value)}
          >
            {label}
          </Button>
        );
      })}
    </div>
  );
}
