"use client";

import {
  HomeIcon,
  LibraryIcon,
  PanelLeftIcon,
  PlusIcon,
  QuoteIcon,
  RowsIcon,
  SearchIcon,
  SettingsIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { savePreference, useUi } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Kbd } from "./global-dialogs";

const NAV = [
  { href: "/", label: "Dashboard", icon: HomeIcon },
  { href: "/library", label: "Library", icon: LibraryIcon },
  { href: "/shelves", label: "Shelves", icon: RowsIcon },
  { href: "/notes", label: "Notes", icon: QuoteIcon },
];
const SETTINGS = { href: "/settings", label: "Settings", icon: SettingsIcon };

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

function Hint({ show, label, children }: { show: boolean; label: string; children: ReactNode }) {
  if (!show) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function AppShell({ collapsed: initial, children }: { collapsed: boolean; children: ReactNode }) {
  const path = usePathname();
  const open = useUi((s) => s.open);
  const [collapsed, setCollapsed] = useState(initial);

  function toggle() {
    savePreference("fv_sidebar", collapsed ? "open" : "collapsed");
    setCollapsed(!collapsed);
  }

  const item = "flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-sm hover:bg-accent";
  const navLink = ({ href, label, icon: Icon }: typeof SETTINGS) => (
    <Hint key={href} show={collapsed} label={label}>
      <Link
        href={href}
        aria-label={label}
        aria-current={isActive(path, href) ? "page" : undefined}
        className={cn(item, isActive(path, href) ? "bg-accent font-medium" : "text-muted-foreground")}
      >
        <Icon className="size-4 shrink-0" />
        {!collapsed && label}
      </Link>
    </Hint>
  );

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col gap-1 border-r bg-surface p-2 transition-[width] duration-150 md:flex",
          collapsed ? "w-13" : "w-56",
        )}
      >
        <div className="mb-2 flex h-9 items-center justify-between">
          {!collapsed && (
            <Link href="/" className="rounded-sm px-2 font-serif text-lg font-medium">
              FolioVault
            </Link>
          )}
          <Hint show={collapsed} label="Expand sidebar">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <PanelLeftIcon />
            </Button>
          </Hint>
        </div>
        <Hint show={collapsed} label="Add a book (N)">
          <button type="button" onClick={() => open("add")} aria-label="Add a book" className={item}>
            <PlusIcon className="size-4 shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Add a book</span>
                <Kbd>N</Kbd>
              </>
            )}
          </button>
        </Hint>
        <Hint show={collapsed} label="Search (Ctrl K)">
          <button type="button" onClick={() => open("palette")} aria-label="Search" className={cn(item, "mb-3")}>
            <SearchIcon className="size-4 shrink-0" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Search</span>
                <Kbd>Ctrl K</Kbd>
              </>
            )}
          </button>
        </Hint>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5">
          {NAV.map(navLink)}
          <div className="mt-auto">{navLink(SETTINGS)}</div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center border-b bg-background pr-1 pl-4 md:hidden">
          <Link href="/" className="flex h-11 flex-1 items-center font-serif text-lg font-medium">
            FolioVault
          </Link>
          <Button variant="ghost" size="icon" onClick={() => open("palette")} aria-label="Search">
            <SearchIcon className="size-5" />
          </Button>
          <Button variant="ghost" size="icon" asChild>
            <Link href="/settings" aria-label="Settings">
              <SettingsIcon className="size-5" />
            </Link>
          </Button>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 outline-none md:px-8 md:pt-10 md:pb-16"
        >
          {children}
        </main>

        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {NAV.slice(0, 2).map((n) => (
            <TabLink key={n.href} {...n} active={isActive(path, n.href)} />
          ))}
          <button
            type="button"
            onClick={() => open("add")}
            aria-label="Add a book"
            className="flex h-15 items-center justify-center"
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <PlusIcon className="size-5" />
            </span>
          </button>
          {NAV.slice(2).map((n) => (
            <TabLink key={n.href} {...n} active={isActive(path, n.href)} />
          ))}
        </nav>
      </div>
    </div>
  );
}

function TabLink({ href, label, icon: Icon, active }: (typeof NAV)[number] & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-15 flex-col items-center justify-center gap-1 text-xs",
        active ? "font-medium text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-5" />
      {label}
    </Link>
  );
}
