import { test as base, expect, type Page } from "@playwright/test";

/** Every test also fails on console errors and uncaught exceptions. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
      page.on("pageerror", (e) => problems.push(e.message));
      await use(problems);
      expect(problems, "console and page errors").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Shortcuts and forms only respond once React has loaded. */
export async function visit(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
}

export async function addBook(page: Page, title: string) {
  await page.getByRole("button", { name: "Add a book" }).filter({ visible: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add a book" });
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByLabel("Author").fill("Test Author");
  await dialog.getByLabel("Total pages").fill("100");
  await dialog.getByRole("button", { name: "Add book", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}
