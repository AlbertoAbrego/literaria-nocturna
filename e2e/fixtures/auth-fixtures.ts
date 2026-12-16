import type { APIRequestContext, Page } from "@playwright/test";
import type { Playwright } from "@playwright/test";
import { expect } from "@playwright/test";
// Extend the Story 43 fixtures (API response logging + backend-bound
// request), not the raw @playwright/test base, so authenticated tests keep
// the same diagnostics and API base URL handling as anonymous ones.
import { test as base } from "./test-fixtures";
import { getApiBaseURL, getBaseURL } from "../helpers/config";
import { isStagingE2E } from "../helpers/env";
import { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } from "../helpers/admin";

// Story 50: reusable authenticated-administrator fixtures.
//
// Three fixtures share a single login per test:
//
//   adminSession          – logs in through POST /api/auth/login and holds
//                           the session cookies + CSRF token (test-scoped).
//   authenticatedRequest  – APIRequestContext bound to the backend URL with
//                           the session cookie and X-CSRF-TOKEN header, for
//                           protected POST / PATCH / DELETE book operations.
//   authenticatedPage     – the regular browser page with the session cookie
//                           injected and the frontend AuthProvider restored
//                           via GET /api/auth/me, for protected UI flows.
//
// Login lifecycle tests (successful login, invalid credentials, redirect,
// session restoration, logout) must NOT use these fixtures: they start with
// an unauthenticated browser and exercise the real frontend login form.

interface AdminSession {
  /** Authenticated API context; null when staging has no database access. */
  request: APIRequestContext | null;
  /** Session cookies captured from the login response. */
  cookies: SessionCookies;
  /** CSRF token issued with the session; null when login was skipped. */
  csrfToken: string | null;
}

type SessionCookies = Awaited<
  ReturnType<APIRequestContext["storageState"]>
>["cookies"];

/**
 * Builds an API context bound to the backend URL and seeded with an existing
 * session cookie, plus optional extra headers. Used by the fixtures and by
 * the security regression tests to derive variants of one login:
 *
 *   - no extra headers            → session without X-CSRF-TOKEN (403 cases)
 *   - { "X-CSRF-TOKEN": "..." }   → session with a missing/invalid token
 *   - { "X-CSRF-TOKEN": csrf }    → fully valid mutation context
 *
 * Never logs cookie values or tokens.
 */
export async function createSessionContext(
  playwright: Playwright,
  cookies: SessionCookies,
  extraHTTPHeaders: Record<string, string> = {},
): Promise<APIRequestContext> {
  return playwright.request.newContext({
    baseURL: getApiBaseURL(),
    storageState: { cookies, origins: [] },
    extraHTTPHeaders,
  });
}

/**
 * Performs a real backend login and returns the session cookies plus CSRF
 * token. The Origin header is required: POST /api/auth/login sits behind the
 * originValidation middleware, which rejects requests without an allowed
 * Origin (default http://localhost:5173, matching getBaseURL()).
 *
 * No credentials, session identifiers, or CSRF tokens are logged.
 */
async function loginAsAdmin(playwright: Playwright): Promise<AdminSession> {
  const apiBaseURL = getApiBaseURL();
  const frontendOrigin = getBaseURL();

  const loginContext = await playwright.request.newContext({
    baseURL: apiBaseURL,
  });
  try {
    const response = await loginContext.post("/api/auth/login", {
      data: { email: E2E_ADMIN_EMAIL, password: E2E_ADMIN_PASSWORD },
      headers: { Origin: frontendOrigin },
    });
    if (!response.ok()) {
      throw new Error(
        `E2E administrator login failed: HTTP ${response.status()} ` +
          `${response.statusText()}`,
      );
    }
    const body = (await response.json()) as { csrfToken?: unknown };
    if (typeof body.csrfToken !== "string" || body.csrfToken.length === 0) {
      throw new Error("E2E administrator login returned no CSRF token");
    }

    // Playwright's APIRequestContext stores the Set-Cookie connect.sid value
    // in its cookie jar; storageState() surfaces it in the supported cookie
    // format so it can seed both a new API context and the browser context.
    const storageState = await loginContext.storageState();

    const authContext = await createSessionContext(
      playwright,
      storageState.cookies,
      {
        "X-CSRF-TOKEN": body.csrfToken,
      },
    );

    return {
      request: authContext,
      cookies: storageState.cookies,
      csrfToken: body.csrfToken,
    };
  } finally {
    await loginContext.dispose();
  }
}

export const test = base.extend({
  adminSession: async ({ playwright }, use, testInfo) => {
    if (isStagingE2E()) {
      // Staging has no database access by design, so no administrator can be
      // provisioned or logged into. Mark the test skipped before any login is
      // attempted; the null session keeps fixture setup from throwing.
      testInfo.skip(
        true,
        "Administrator session requires database access; staging has no seeded admin",
      );
      await use({ request: null, cookies: [], csrfToken: null });
      return;
    }

    const session = await loginAsAdmin(playwright);
    await use(session);
    await session.request?.dispose();
  },

  authenticatedRequest: async ({ adminSession }, use) => {
    if (!adminSession.request) {
      throw new Error(
        "authenticatedRequest is unavailable: the administrator session " +
          "was not established (staging?).",
      );
    }
    await use(adminSession.request);
  },

  authenticatedPage: async ({ page, context, adminSession }, use) => {
    if (adminSession.cookies.length > 0) {
      // Inject the httpOnly connect.sid cookie into the browser context.
      // The cookie was issued for the backend host but cookies are not
      // port-scoped, so it is sent to the frontend origin as well (local
      // Vite proxy and cross-origin staging both covered by SameSite rules).
      await context.addCookies(adminSession.cookies);

      // Navigate so the real AuthProvider mounts, calls GET /api/auth/me with
      // the cookie, and stores user + csrfToken in the shared React Query
      // cache and in-memory CSRF store. Subsequent UI mutations then carry
      // the X-CSRF-TOKEN header automatically via the Axios interceptor.
      // Register the listener before navigating so a fast response cannot
      // complete before the await (Story 40 race pattern).
      const meResponsePromise = page.waitForResponse(
        (r) => new URL(r.url()).pathname === "/api/auth/me",
        { timeout: 15_000 },
      );
      await page.goto("/books");
      const meResponse = await meResponsePromise;
      if (meResponse.status() !== 200) {
        throw new Error(
          `Session restoration failed: GET /api/auth/me returned ${meResponse.status()}`,
        );
      }
    }
    await use(page);
  },
});

export { expect };
export type { Page, APIRequestContext };
