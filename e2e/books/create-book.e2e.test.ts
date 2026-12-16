// Story 50: the create journey fills the /books/create form behind
// RequireAuth, so the suite runs with the authenticated-admin fixtures; API
// cleanup uses the same session.
import { test, expect } from "../fixtures/auth-fixtures";
import { gotoCreateBook } from "../helpers/navigation";
import { matchBooksApi } from "../helpers/api";
import { createUniqueBookData } from "../fixtures/test-data";

test.describe("Create Book Journey", () => {
  let createdBookIds: string[] = [];

  test.afterEach(async ({ authenticatedRequest }) => {
    for (const id of createdBookIds) {
      await authenticatedRequest.delete(`/api/books/${id}`);
    }
    createdBookIds = [];
  });

  test(
    "TC-H36-005: create valid book via UI",
    {
      tag: "@cross-browser",
    },
    async ({ authenticatedPage: page }) => {
      const bookData = createUniqueBookData();

      await gotoCreateBook(page);

      await page.getByLabel("Title").fill(bookData.title);
      await page.getByLabel("Author").fill(bookData.author);
      await page.getByLabel("Genre").selectOption(bookData.genre);
      await page.getByLabel("Synopsis").fill(bookData.synopsis);

      // Register both listeners before submitting: the catalog GET fires
      // during the post-create redirect and can complete before a listener
      // registered after toHaveURL, hanging the await (Story 40).
      const postResponse = page.waitForResponse(
        (r) =>
          r.url().includes("/api/books") && r.request().method() === "POST",
      );
      const getResponse = page.waitForResponse(
        (r) =>
          r.url().includes("/api/books") &&
          r.request().method() === "GET" &&
          matchBooksApi(new URL(r.url())),
      );
      await page.getByRole("button", { name: /catalog the book/i }).click();
      const response = await postResponse;
      const body = (await response.json()) as { _id: string };
      createdBookIds.push(body._id);

      await expect(page).toHaveURL(/\/books$/);
      await getResponse;

      await page.getByLabel("Title").fill(bookData.title);
      await expect(page.getByText("1 active filter")).toBeVisible();
      await expect(
        page.getByRole("cell", { name: bookData.title, exact: true }),
      ).toBeVisible();
    },
  );

  test("TC-H36-006: created book is accessible via Details", async ({
    authenticatedPage: page,
  }) => {
    const bookData = createUniqueBookData();

    await gotoCreateBook(page);

    await page.getByLabel("Title").fill(bookData.title);
    await page.getByLabel("Author").fill(bookData.author);
    await page.getByLabel("Genre").selectOption(bookData.genre);
    await page.getByLabel("Synopsis").fill(bookData.synopsis);

    // Register both listeners before submitting, same as TC-H36-005: the
    // redirect GET can complete before a listener registered after
    // toHaveURL, hanging the await (Story 40).
    const postResponse = page.waitForResponse(
      (r) => r.url().includes("/api/books") && r.request().method() === "POST",
    );
    const getResponse = page.waitForResponse(
      (r) =>
        r.url().includes("/api/books") &&
        r.request().method() === "GET" &&
        matchBooksApi(new URL(r.url())),
    );
    await page.getByRole("button", { name: /catalog the book/i }).click();
    const response = await postResponse;
    const body = (await response.json()) as { _id: string };
    createdBookIds.push(body._id);

    await expect(page).toHaveURL(/\/books$/);
    await getResponse;

    await page.getByLabel("Title").fill(bookData.title);
    await expect(page.getByText("1 active filter")).toBeVisible();
    await expect(
      page.getByRole("cell", { name: bookData.title, exact: true }),
    ).toBeVisible();

    const detailResponse = page.waitForResponse(
      (r) =>
        r.request().method() === "GET" &&
        new URL(r.url()).pathname === `/api/books/${body._id}`,
    );
    await page
      .getByRole("button", { name: `View details of ${bookData.title}` })
      .click();
    await detailResponse;

    await expect(
      page.getByRole("heading", { name: bookData.title }),
    ).toBeVisible();
    await expect(page.getByText(`by ${bookData.author}`)).toBeVisible();
    await expect(page.getByText(bookData.genre).first()).toBeVisible();
    await expect(page.getByText(bookData.synopsis)).toBeVisible();
  });
});
