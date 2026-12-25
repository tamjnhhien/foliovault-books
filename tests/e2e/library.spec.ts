import { addBook, expect, test, visit } from "./fixtures";

test("the seeded library loads on every page", async ({ page }) => {
  await visit(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await visit(page, "/library");
  await expect(page.getByRole("link", { name: "Pride and Prejudice" })).toBeVisible();
  for (const path of ["/shelves", "/notes", "/settings"]) {
    await visit(page, path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("a new book keeps its progress and status after a reload", async ({ page }) => {
  await visit(page, "/library");
  await addBook(page, "Progress Test");
  await page.getByRole("button", { name: "Start reading Progress Test" }).click();
  const more = page.getByRole("button", { name: "Add 10 pages to Progress Test" });
  await more.click();
  await more.click();
  // The toast appears only after the server has saved the change.
  await expect(page.getByText("Progress Test: page 20 of 100")).toBeVisible();
  await page.reload();
  await expect(page.getByText("20 / 100")).toBeVisible();

  await page.getByLabel("Status").selectOption("ON_HOLD");
  await expect(async () => {
    await page.reload();
    await expect(page.getByLabel("Status")).toHaveValue("ON_HOLD", { timeout: 1000 });
  }).toPass();
});

test("quotes and shelves are saved from the book page", async ({ page }) => {
  await visit(page, "/library");
  await addBook(page, "Quote Test");
  await page.getByLabel("Quote", { exact: true }).fill("A line **worth** keeping");
  await page.getByLabel("Page", { exact: true }).fill("500");
  await page.getByRole("button", { name: "Add quote" }).click();
  await expect(page.getByText("This book has 100 pages")).toBeVisible();
  await page.getByLabel("Page", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Add quote" }).click();
  await expect(page.locator(".note-body strong", { hasText: "worth" })).toBeVisible();
  await expect(page.getByText("Page 12", { exact: true })).toBeVisible();

  const shelf = page.getByRole("checkbox", { name: "Essays & Craft" });
  await shelf.click();
  await expect(shelf).toBeChecked();
  await page.reload();
  await expect(shelf).toBeChecked();
  await visit(page, "/shelves");
  await page
    .getByRole("link", { name: /Essays & Craft/ })
    .first()
    .click();
  await expect(page.getByRole("link", { name: "Quote Test" })).toBeVisible();
});
