import { expect, test, visit } from "./fixtures";

test("shortcuts open the palette, the add form and the help", async ({ page }) => {
  await visit(page, "/");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.type("marquez soli");
  await expect(page.getByRole("option", { name: /One Hundred Years/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: /One Hundred Years/ })).toBeVisible();

  await page.keyboard.press("n");
  await expect(page.getByRole("dialog", { name: "Add a book" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.keyboard.press("Shift+?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
});

test("G then L and G then D move between pages", async ({ page }) => {
  await visit(page, "/");
  await page.keyboard.press("g");
  await page.keyboard.press("l");
  await expect(page).toHaveURL(/\/library$/);
  await page.keyboard.press("g");
  await page.keyboard.press("d");
  await expect(page).toHaveURL(/\/$/);
});

test("shortcuts stay quiet while typing", async ({ page }) => {
  await visit(page, "/notes");
  const search = page.getByLabel("Search quotes and notes");
  await search.click();
  await page.keyboard.type("n?gl");
  await expect(search).toHaveValue("n?gl");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/notes$/);
});

test("the theme switches and survives a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await visit(page, "/");
  const html = page.locator("html");
  await expect(html).toHaveClass(/light/);
  await page.keyboard.press("Shift+D");
  await expect(html).toHaveClass(/dark/);
  await page.reload({ waitUntil: "networkidle" });
  await expect(html).toHaveClass(/dark/);
  await page.keyboard.press("Shift+D");
  await expect(html).toHaveClass(/light/);
});
