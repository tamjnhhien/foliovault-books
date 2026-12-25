import "@fontsource-variable/hanken-grotesk";
import "@fontsource-variable/newsreader";
import "@fontsource-variable/newsreader/wght-italic.css";
import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { CommandPalette } from "@/components/command-palette";
import { GlobalDialogs } from "@/components/global-dialogs";
import { Hotkeys } from "@/components/hotkeys";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getBooks, getShelves } from "@/server/queries";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "FolioVault", template: "%s | FolioVault" },
  description: "Track what you read, page by page, and keep the lines worth keeping.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "FolioVault" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#18201d" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const collapsed = (await cookies()).get("fv_sidebar")?.value === "collapsed";
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider delayDuration={300}>
            <AppShell collapsed={collapsed}>{children}</AppShell>
            <GlobalDialogs />
            <Hotkeys />
            <Suspense fallback={null}>
              <PaletteWithData />
            </Suspense>
            <Toaster position="top-center" />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

/** Loads separately so the page never waits for it, and works without a database. */
async function PaletteWithData() {
  const [books, shelves] = await Promise.all([getBooks(), getShelves()]).catch(() => [[], []] as const);
  return <CommandPalette books={[...books]} shelves={[...shelves]} />;
}
