import type { Page, Response } from "@playwright/test";
import { test, expect } from "../fixtures/test-fixtures";
import { isStagingE2E } from "../helpers/env";
import { gotoCatalog } from "../helpers/navigation";
import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } from "../helpers/admin";

// Story 49: frontend authentication experience. Covers the anonymous
// experience (public catalog, admin-route redirect, form validation, invalid
// credentials) everywhere, and the session journeys (login, restoration,
// logout) locally — those need the bootstrapped administrator, which staging
// cannot provide (no database access by design).
//
// Story 50: administrator provisioning moved to e2e/global-setup.ts, which
// runs before every suite; the local beforeAll upsert from Story 49 is gone.
function waitForLoginResponse(page: Page): Promise<Response> {
  return page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/auth/login",
  );
}

async function submitAdminCredentials(page: Page): Promise<void> {
  await page.getByLabel("Email").fill(E2E_ADMIN_EMAIL);
  await page.getByLabel("Password").fill(E2E_ADMIN_PASSWORD);
  const loginResponse = waitForLoginResponse(page);
  await page.getByRole("button", { name: "Log in" }).click();
  await loginResponse;
}

// Fills and submits on the login page the visitor is already on. Never calls
// `page.goto` itself: a full navigation would wipe the `location.state.from`
// that RequireAuth attached to the redirect.
async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto("/auth/login");
  await submitAdminCredentials(page);
}

test.describe("Authentication Experience", () => {
  test("TC-H49-001: catalog stays fully usable without a session", async ({
    page,
  }) => {
    await gotoCatalog(page);

    await expect(page.getByRole("heading", { name: "Catalog" })).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Book catalog" }),
    ).toBeVisible();

    // Public reading works; administrator-only actions are not offered.
    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create Book" })).toHaveCount(
      0,
    );
    await expect(page.getByRole("button", { name: /^Delete / })).toHaveCount(0);
  });

  test("TC-H49-002: admin route redirects an anonymous visitor to login", async ({
    page,
  }) => {
    await page.goto("/books/create");

    await expect(page).toHaveURL(/\/auth\/login$/);
    await expect(
      page.getByRole("heading", { name: "Administrator Login" }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    // The visitor can still leave for public content.
    await expect(
      page.getByRole("link", { name: "Back to catalog" }),
    ).toBeVisible();
  });

  test("TC-H49-003: login form validates required fields client-side", async ({
    page,
  }) => {
    await page.goto("/auth/login");

    await page.getByRole("button", { name: "Log in" }).click();

    await expect(page.getByText("Email is required.")).toBeVisible();
    await expect(page.getByText("Password is required.")).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login$/);
  });

  test("TC-H49-004: invalid credentials show an inline error and stay on the form", async ({
    page,
  }) => {
    await page.goto("/auth/login");
    await page.getByLabel("Email").fill(E2E_ADMIN_EMAIL);
    await page.getByLabel("Password").fill("definitely-not-the-password");

    const loginResponse = waitForLoginResponse(page);
    await page.getByRole("button", { name: "Log in" }).click();
    const response = await loginResponse;
    expect(response.status()).toBe(401);

    await expect(page.getByRole("alert")).toHaveText(
      "Invalid email or password.",
    );
    await expect(page).toHaveURL(/\/auth\/login$/);
    // The form stays mounted and enabled so the credentials can be corrected.
    await expect(page.getByLabel("Email")).toHaveValue(E2E_ADMIN_EMAIL);
    await expect(page.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  test("TC-H49-005: login returns the visitor to the page that required it", async ({
    page,
  }) => {
    test.skip(
      isStagingE2E(),
      "Administrator bootstrap needs database access; staging has no seeded admin",
    );

    await page.goto("/books/create");
    await expect(page).toHaveURL(/\/auth\/login$/);

    // Stay on the redirected page so `state.from` survives into the submit.
    await submitAdminCredentials(page);

    await expect(page).toHaveURL(/\/books\/create$/);
    await expect(
      page.getByRole("heading", { name: "Add a New Volume" }),
    ).toBeVisible();

    // The session is established: administrator actions are now offered.
    await page.goto("/books");
    await expect(page.getByRole("link", { name: "Create Book" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Login" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  });

  test("TC-H49-006: the session is restored across a page reload", async ({
    page,
  }) => {
    test.skip(
      isStagingE2E(),
      "Administrator bootstrap needs database access; staging has no seeded admin",
    );

    await loginAsAdmin(page);
    await expect(page).toHaveURL(/\/books$/);

    await page.reload();

    // Restoration answered from the httpOnly cookie: no bounce to login.
    await expect(page).toHaveURL(/\/books$/);
    await expect(page.getByRole("link", { name: "Login" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    await expect(page.getByText(E2E_ADMIN_EMAIL)).toBeVisible();
  });

  test("TC-H49-007: logout ends the session and re-protects admin routes", async ({
    page,
  }) => {
    test.skip(
      isStagingE2E(),
      "Administrator bootstrap needs database access; staging has no seeded admin",
    );

    await loginAsAdmin(page);
    await expect(page).toHaveURL(/\/books$/);

    await page.getByRole("button", { name: "Log out" }).click();

    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Log out" })).toHaveCount(0);
    await expect(page.getByText(E2E_ADMIN_EMAIL)).toHaveCount(0);

    // The backend session is gone: the guard redirects again.
    await page.goto("/books/create");
    await expect(page).toHaveURL(/\/auth\/login$/);
  });
});
