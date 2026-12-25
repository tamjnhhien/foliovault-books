"use client";

import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useUi } from "@/lib/store";

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function useToggleTheme() {
  const { resolvedTheme, setTheme } = useTheme();
  return () => setTheme(resolvedTheme === "dark" ? "light" : "dark");
}

export function Hotkeys() {
  const router = useRouter();
  const toggleTheme = useToggleTheme();
  const goPressedAt = useRef(0);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const { panel, open } = useUi.getState();
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && key === "k") {
        e.preventDefault();
        // Don't stack the palette on top of a half-filled dialog.
        if (panel === "palette") open(null);
        else if (panel || !document.querySelector('[role="dialog"],[role="alertdialog"]')) open("palette");
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"],[role="alertdialog"],[role="menu"]')) return;

      if (e.shiftKey && key === "d") {
        e.preventDefault();
        return toggleTheme();
      }
      if (e.key === "?") {
        e.preventDefault();
        return open("shortcuts");
      }
      if (e.shiftKey) return;

      const afterG = Date.now() - goPressedAt.current < 1200;
      goPressedAt.current = 0;
      if (afterG && key === "l") return router.push("/library");
      if (afterG && key === "d") return router.push("/");
      if (key === "g") goPressedAt.current = Date.now();
      else if (key === "n") {
        e.preventDefault();
        open("add");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return null;
}
