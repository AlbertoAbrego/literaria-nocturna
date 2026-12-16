// Story 50: seeding and cleanup call protected POST/DELETE endpoints, so the
// suite runs with the authenticated-admin fixtures. Catalog reads themselves
// stay anonymous (`page`) — GET /api/books is public.
import { test, expect } from "../fixtures/auth-fixtures";
import { gotoCatalog } from "../helpers/navigation";
import { matchBooksApi } from "../helpers/api";
import {
  createUniqueBookData,
  generateUniqueTitle,
} from "../fixtures/test-data";

test.describe("Catalog Journey", () => {
  let createdBookIds: string[] = [];
  // Unique per-test filter tag: parallel workers (and cross-browser
  // projects) must never see each other's books in filtered results,
  // or firstRow navigation can race another worker's afterEach cleanup
  // (Story 40).
  let filterTag = "";
  // Title of the first book created for this test; row selection is done by
  // accessible name instead of a positional index so header rows, sort order,
  // or extra rows cannot shift the target (Story 43).
  let firstBookTitle = "";

  test.afterEach(async ({ authenticatedRequest }) => {
    for (const id of createdBookIds) {
      await authenticatedRequest.delete(`/api/books/${id}`);
    }
    createdBookIds = [];
  });

  test.beforeEach(async ({ authenticatedRequest }) => {
    filterTag = `CATALOG_TEST_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const titles: string[] = [];
    for (let i = 0; i < 3; i++) {
      const bookData = createUniqueBookData({
        title: generateUniqueTitle(`${filterTag}_${i + 1}`),
      });
      titles.push(bookData.title);
      const response = await authenticatedRequest.post("/api/books", {
        data: bookData,
      });
      const body = (await response.json()) as { _id: string };
      createdBookIds.push(body._id);
    }
    firstBookTitle = titles[0];
  });

  test("TC-H36-001: Books List loads with test books", async ({ page }) => {
    await gotoCatalog(page);

    await expect(page.getByRole("heading", { name: "Catalog" })).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Book catalog" }),
    ).toBeVisible();

    // Filter by unique prefix to isolate this test's books
    const filterResponse = page.waitForResponse(
      (r) =>
        r.url().includes("/api/books") &&
        r.request().method() === "GET" &&
        matchBooksApi(new URL(r.url())),
    );
    await page.getByLabel("Title").fill(filterTag);
    await filterResponse;
    await expect(page.getByText("1 active filter")).toBeVisible();
    // Verify the filter works and returns data rows (at least header + 1 data row)
    const rowCount = await page.getByRole("row").count();
    expect(rowCount).toBeGreaterThanOrEqual(2);
  });

  test(
    "TC-H36-002: select first book and navigate to details",
    {
      tag: "@cross-browser",
    },
    async ({ page }) => {
      await gotoCatalog(page);
      const filterResponse = page.waitForResponse(
        (r) =>
          r.url().includes("/api/books") &&
          r.request().method() === "GET" &&
          matchBooksApi(new URL(r.url())),
      );
      await page.getByLabel("Title").fill(filterTag);
      await filterResponse;
      await expect(page.getByText("1 active filter")).toBeVisible();

      const firstRow = page.getByRole("row", { name: firstBookTitle });
      await expect(firstRow.getByRole("cell").first()).toBeVisible();
      const titleCell = firstRow.getByRole("cell").first();
      const bookTitle = await titleCell.textContent();

      // Wait for the view details button to be visible before clicking
      await expect(
        firstRow.getByRole("button", { name: /View details/i }),
      ).toBeVisible();
      await firstRow.getByRole("button", { name: /View details/i }).click();

      await expect(page).toHaveURL(/\/books\//);
      await expect(
        page.getByRole("heading", { name: bookTitle! }),
      ).toBeVisible();
    },
  );

  test("TC-H36-003: Book Details matches selected book", async ({ page }) => {
    await gotoCatalog(page);
    const filterResponse = page.waitForResponse(
      (r) =>
        r.url().includes("/api/books") &&
        r.request().method() === "GET" &&
        matchBooksApi(new URL(r.url())),
    );
    await page.getByLabel("Title").fill(filterTag);
    await filterResponse;
    await expect(page.getByText("1 active filter")).toBeVisible();

    const firstRow = page.getByRole("row", { name: firstBookTitle });
    await expect(firstRow.getByRole("cell").first()).toBeVisible();
    const bookTitle = await firstRow.getByRole("cell").first().textContent();
    const bookAuthor = await firstRow.getByRole("cell").nth(1).textContent();
    const bookGenre = await firstRow.getByRole("cell").nth(2).textContent();

    // Wait for the view details button to be visible before clicking
    await expect(
      firstRow.getByRole("button", { name: /View details/i }),
    ).toBeVisible();
    await firstRow.getByRole("button", { name: /View details/i }).click();
    await page.getByRole("heading", { name: bookTitle! }).waitFor();

    await expect(page.getByRole("heading", { name: bookTitle! })).toBeVisible();
    await expect(page.getByText(`by ${bookAuthor}`)).toBeVisible();
    await expect(page.getByText(bookGenre!).first()).toBeVisible();
    await expect(page.getByText(/.+/).first()).toBeVisible();
  });

  test("TC-H36-004: return to Books List from Book Details", async ({
    page,
  }) => {
    await gotoCatalog(page);
    const filterResponse = page.waitForResponse(
      (r) =>
        r.url().includes("/api/books") &&
        r.request().method() === "GET" &&
        matchBooksApi(new URL(r.url())),
    );
    await page.getByLabel("Title").fill(filterTag);
    await filterResponse;
    await expect(page.getByText("1 active filter")).toBeVisible();

    const firstRow = page.getByRole("row", { name: firstBookTitle });
    await expect(firstRow.getByRole("cell").first()).toBeVisible();
    const bookTitle = await firstRow.getByRole("cell").first().textContent();

    // Wait for the view details button to be visible before clicking
    await expect(
      firstRow.getByRole("button", { name: /View details/i }),
    ).toBeVisible();
    await firstRow.getByRole("button", { name: /View details/i }).click();
    await page.getByRole("heading", { name: bookTitle! }).waitFor();

    await page.getByRole("link", { name: "Back to catalog" }).click();

    await expect(page).toHaveURL(/\/books$/);
    await expect(page.getByRole("heading", { name: "Catalog" })).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Book catalog" }),
    ).toBeVisible();
  });
});
