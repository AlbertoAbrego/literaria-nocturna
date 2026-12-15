import { http, HttpResponse, type HttpHandler } from "msw";
import type { AuthSession } from "@/features/auth/auth.types";
import { TEST_ADMIN_CREDENTIALS, TEST_AUTH_SESSION } from "@/test/utils/auth";

// Simulated session state for the MSW auth routes. Mirrors the backend
// contracts in `backend/src/routes/auth.routes.ts`:
// - POST /api/auth/login -> 200 { user, csrfToken } | 401 Invalid credentials
// - GET  /api/auth/me    -> 200 { user, csrfToken } | 401 Unauthorized
// - POST /api/auth/logout -> 200 { message }
//
// Unlike a real cookie session, this state lives in module scope and must be
// reset between tests (see `resetTestAuth` in `src/test/setup.ts`).
export const testAuth = {
  session: null as AuthSession | null,
};

export function resetTestAuth(): void {
  testAuth.session = null;
}

function unauthorized() {
  return HttpResponse.json(
    { message: "Unauthorized", code: "AUTHENTICATION_ERROR" },
    { status: 401 },
  );
}

export const authHandlers: HttpHandler[] = [
  http.post("/api/auth/login", async ({ request }) => {
    const body = (await request.json()) as { email?: unknown; password?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (email === TEST_ADMIN_CREDENTIALS.email && password === TEST_ADMIN_CREDENTIALS.password) {
      testAuth.session = TEST_AUTH_SESSION;
      return HttpResponse.json(TEST_AUTH_SESSION);
    }

    return HttpResponse.json(
      { message: "Invalid credentials", code: "AUTHENTICATION_ERROR" },
      { status: 401 },
    );
  }),

  http.get("/api/auth/me", () => {
    if (!testAuth.session) {
      return unauthorized();
    }
    return HttpResponse.json(testAuth.session);
  }),

  http.post("/api/auth/logout", () => {
    testAuth.session = null;
    return HttpResponse.json({ message: "Logged out successfully" });
  }),
];
