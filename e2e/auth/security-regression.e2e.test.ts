import { test, expect, createSessionContext } from "../fixtures/auth-fixtures";
import { getBaseURL } from "../helpers/config";
import {
  createUniqueBookData,
  generateUniqueTitle,
} from "../fixtures/test-data";

// Story 50 - Authorization, CSRF, and session-invalidation regression coverage
// (AC6-AC9). These assert the security boundaries at the HTTP contract level
// against the real backend middleware chain:
//
//   anonymous  → requireAuth rejects with 401 before any handler runs
//   session w/o valid X-CSRF-TOKEN → csrfTokenValidation rejects with 403
//   session destroyed by logout → the replayed cookie is rejected with 401
//
// The 401 vs 403 split is the observable distinction between "not logged in"
// and "logged in but missing CSRF" (both carry code AUTHENTICATION_ERROR —
// that is the backend's contract and must not be weakened for testing).
// CSRF tests hold a real session so 401 can never mask the 403 under test.
// Staging skips every test that needs the seeded administrator; the anonymous
// boundary tests still run there.

// A valid-format but non-existent ObjectId: requireAuth runs before the
// controller, so the id never needs to resolve for a 401/403 assertion.
const NON_EXISTENT_BOOK_ID = "000000000000000000000001";

test.describe("Security Regression (Story 50)", () => {
  test.describe("Anonymous write boundary", () => {
    test("TC-H50-001: anonymous POST /api/books returns 401", async ({
      request,
    }) => {
      const response = await request.post("/api/books", {
        data: createUniqueBookData(),
      });

      // A 201 means the deployed backend predates Story 48's requireAuth
      // (stale staging). Remove the stray book before failing the assertion
      // so repeated runs do not litter the shared staging catalog — global
      // teardown has no staging database access.
      if (response.status() === 201) {
        const created = (await response.json()) as { _id: string };
        await request
          .delete(`/api/books/${created._id}`)
          .catch(() => undefined);
      }

      expect(response.status()).toBe(401);
      const body = (await response.json()) as {
        message: string;
        code: string;
      };
      expect(body).toMatchObject({
        message: "Unauthorized",
        code: "AUTHENTICATION_ERROR",
      });
    });

    test("TC-H50-002: anonymous PATCH /api/books/:id returns 401", async ({
      request,
    }) => {
      const response = await request.patch(
        `/api/books/${NON_EXISTENT_BOOK_ID}`,
        { data: { title: generateUniqueTitle("ANON_PATCH") } },
      );

      expect(response.status()).toBe(401);
      const body = (await response.json()) as {
        message: string;
        code: string;
      };
      expect(body).toMatchObject({
        message: "Unauthorized",
        code: "AUTHENTICATION_ERROR",
      });
    });

    test("TC-H50-003: anonymous DELETE /api/books/:id returns 401", async ({
      request,
    }) => {
      const response = await request.delete(
        `/api/books/${NON_EXISTENT_BOOK_ID}`,
      );

      expect(response.status()).toBe(401);
      const body = (await response.json()) as {
        message: string;
        code: string;
      };
      expect(body).toMatchObject({
        message: "Unauthorized",
        code: "AUTHENTICATION_ERROR",
      });
    });
  });

  test.describe("CSRF boundary", () => {
    test("TC-H50-004: authenticated POST without a CSRF token returns 403", async ({
      playwright,
      adminSession,
    }) => {
      const noCsrfRequest = await createSessionContext(
        playwright,
        adminSession.cookies,
      );
      try {
        const response = await noCsrfRequest.post("/api/books", {
          data: createUniqueBookData(),
        });

        // 403 (not 401): the session cookie is present and valid, so the
        // rejection is specifically the missing X-CSRF-TOKEN header.
        expect(response.status()).toBe(403);
        const body = (await response.json()) as {
          message: string;
          code: string;
        };
        expect(body).toMatchObject({
          message: "Forbidden",
          code: "AUTHENTICATION_ERROR",
        });
      } finally {
        await noCsrfRequest.dispose();
      }
    });

    test("TC-H50-005: authenticated POST with an invalid CSRF token returns 403", async ({
      playwright,
      adminSession,
    }) => {
      const badCsrfRequest = await createSessionContext(
        playwright,
        adminSession.cookies,
        { "X-CSRF-TOKEN": "definitely-not-the-session-token" },
      );
      try {
        const response = await badCsrfRequest.post("/api/books", {
          data: createUniqueBookData(),
        });

        expect(response.status()).toBe(403);
        const body = (await response.json()) as {
          message: string;
          code: string;
        };
        expect(body).toMatchObject({
          message: "Forbidden",
          code: "AUTHENTICATION_ERROR",
        });
      } finally {
        await badCsrfRequest.dispose();
      }
    });

    test("TC-H50-006: authenticated PATCH and DELETE without a CSRF token return 403", async ({
      playwright,
      adminSession,
    }) => {
      const noCsrfRequest = await createSessionContext(
        playwright,
        adminSession.cookies,
      );
      try {
        const patchResponse = await noCsrfRequest.patch(
          `/api/books/${NON_EXISTENT_BOOK_ID}`,
          { data: { title: generateUniqueTitle("NO_CSRF_PATCH") } },
        );
        expect(patchResponse.status()).toBe(403);

        const deleteResponse = await noCsrfRequest.delete(
          `/api/books/${NON_EXISTENT_BOOK_ID}`,
        );
        expect(deleteResponse.status()).toBe(403);
      } finally {
        await noCsrfRequest.dispose();
      }
    });

    test("TC-H50-007: valid session and CSRF token permit create and delete", async ({
      authenticatedRequest,
    }) => {
      const bookData = createUniqueBookData();

      const createResponse = await authenticatedRequest.post("/api/books", {
        data: bookData,
      });
      expect(createResponse.status()).toBe(201);
      const created = (await createResponse.json()) as { _id: string };

      try {
        const deleteResponse = await authenticatedRequest.delete(
          `/api/books/${created._id}`,
        );
        expect(deleteResponse.status()).toBe(204);

        const verifyResponse = await authenticatedRequest.get(
          `/api/books/${created._id}`,
        );
        expect(verifyResponse.status()).toBe(404);
      } finally {
        // Best effort: if an assertion above failed, remove the run-scoped
        // book so global teardown is not the only line of defence.
        await authenticatedRequest
          .delete(`/api/books/${created._id}`)
          .catch(() => undefined);
      }
    });
  });

  test.describe("Session invalidation", () => {
    test("TC-H50-008: logout destroys the session and the replayed cookie is rejected", async ({
      playwright,
      adminSession,
      authenticatedRequest,
    }) => {
      // Prove the session can mutate while it is alive.
      const bookData = createUniqueBookData();
      const createResponse = await authenticatedRequest.post("/api/books", {
        data: bookData,
      });
      expect(createResponse.status()).toBe(201);
      const created = (await createResponse.json()) as { _id: string };

      const deleteResponse = await authenticatedRequest.delete(
        `/api/books/${created._id}`,
      );
      expect(deleteResponse.status()).toBe(204);

      // Logout requires the frontend Origin (originValidation) but no CSRF
      // token (the logout route is not a book mutation).
      const logoutResponse = await authenticatedRequest.post(
        "/api/auth/logout",
        { headers: { Origin: getBaseURL() } },
      );
      expect(logoutResponse.status()).toBe(200);

      // Replay the cookie captured before logout: the server-side session is
      // gone, so both the session probe and a protected mutation fail with
      // 401 — distinguishing an invalidated session from a CSRF rejection.
      const staleRequest = await createSessionContext(
        playwright,
        adminSession.cookies,
      );
      try {
        const meResponse = await staleRequest.get("/api/auth/me");
        expect(meResponse.status()).toBe(401);

        const staleMutation = await staleRequest.post("/api/books", {
          data: createUniqueBookData(),
        });
        expect(staleMutation.status()).toBe(401);
      } finally {
        await staleRequest.dispose();
      }
    });
  });

  test.describe("Public read access", () => {
    test("TC-H50-009: anonymous list, search, filter, pagination, and details stay public", async ({
      request,
      authenticatedRequest,
    }) => {
      // Setup needs a real book; the reads below use a separate anonymous
      // context so no session cookie can leak into the assertions.
      const bookData = createUniqueBookData();
      const createResponse = await authenticatedRequest.post("/api/books", {
        data: bookData,
      });
      expect(createResponse.status()).toBe(201);
      const created = (await createResponse.json()) as { _id: string };

      try {
        const listResponse = await request.get("/api/books?limit=5");
        expect(listResponse.status()).toBe(200);

        const searchResponse = await request.get(
          `/api/books?title=${encodeURIComponent(bookData.title)}&limit=10`,
        );
        expect(searchResponse.status()).toBe(200);
        const searchBody = (await searchResponse.json()) as {
          data: Array<{ _id: string }>;
        };
        expect(searchBody.data.some((book) => book._id === created._id)).toBe(
          true,
        );

        const filteredResponse = await request.get(
          `/api/books?title=${encodeURIComponent(bookData.title)}&genre=${encodeURIComponent(bookData.genre)}&page=1&limit=10`,
        );
        expect(filteredResponse.status()).toBe(200);

        const detailResponse = await request.get(`/api/books/${created._id}`);
        expect(detailResponse.status()).toBe(200);
        const detailBody = (await detailResponse.json()) as {
          _id: string;
          title: string;
        };
        expect(detailBody).toMatchObject({
          _id: created._id,
          title: bookData.title,
        });
      } finally {
        await authenticatedRequest
          .delete(`/api/books/${created._id}`)
          .catch(() => undefined);
      }
    });
  });
});
