import { readFile } from "node:fs/promises";
import { parseImport } from "../../src/lib/transfer";
import { expect, test, visit } from "./fixtures";

for (const format of ["json", "csv"] as const) {
  test(`exports ${format} that can be imported again`, async ({ page }) => {
    await visit(page, "/settings");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: `Export ${format.toUpperCase()}` }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(new RegExp(`^foliovault-.*\\.${format}$`));
    const parsed = parseImport(await readFile(await file.path(), "utf8"), format);
    expect(parsed.ok && parsed.books.map((b) => b.title)).toContain("Pride and Prejudice");
  });

  test(`imports the ${format} sample after a preview`, async ({ page }) => {
    await visit(page, "/settings");
    await page.locator("input[type=file]").setInputFiles(`examples/sample-library.${format}`);
    await expect(page.getByText(`sample-library.${format} is ready to import`)).toBeVisible();
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect(page.getByText(/^Import finished: 3 books added/)).toBeVisible();
    // Choosing it again finds duplicates instead of adding a second copy.
    await page.locator("input[type=file]").setInputFiles(`examples/sample-library.${format}`);
    await expect(page.getByText(/0 new books, 3 already in your library/)).toBeVisible();
  });
}

test("a broken file gets a clear report and changes nothing", async ({ page, request }) => {
  await visit(page, "/settings");
  await page.locator("input[type=file]").setInputFiles("examples/invalid-library.csv");
  const report = page.getByRole("alert").filter({ hasText: "invalid-library.csv" });
  await expect(report).toContainText("has 10 problems. Nothing was imported.");
  await expect(report.getByRole("row", { name: /Row 3 totalPages/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Import", exact: true })).toHaveCount(0);
  const { books } = await (await request.get("/api/export?format=json")).json();
  expect(books.map((b: { title: string }) => b.title)).not.toContain("A Good Row");
});
