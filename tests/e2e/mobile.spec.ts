import { addBook, expect, test, visit } from "./fixtures";

test("no page scrolls sideways", async ({ page }) => {
  for (const path of ["/", "/library", "/shelves", "/notes", "/settings"]) {
    await visit(page, path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test("the bottom bar navigates and its targets are at least 44px", async ({ page }) => {
  await visit(page, "/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toBeInViewport();
  for (const target of await nav.locator("a, button").all()) {
    const box = await target.boundingBox();
    expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
  }
  await nav.getByRole("link", { name: "Library" }).tap();
  await expect(page).toHaveURL(/\/library$/);
});

test("a book can be added and read by touch", async ({ page }) => {
  await visit(page, "/library");
  await addBook(page, "Mobile Test");
  await page.getByRole("button", { name: "Start reading Mobile Test" }).tap();
  const more = page.getByRole("button", { name: "Add 10 pages to Mobile Test" });
  expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await more.tap();
  await expect(page.getByText("10 / 100")).toBeVisible();
});
