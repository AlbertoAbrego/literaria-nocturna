import type { AuthSession } from "@/features/auth/auth.types";

// Shared authentication fixtures for frontend tests (Story 49). The MSW
// handlers, render helpers, and assertions all read from these constants so
// the simulated backend contract stays consistent across test files.

export const TEST_CSRF_TOKEN = "test-csrf-token-0123456789abcdef0123456789abcdef";

export const TEST_AUTH_SESSION: AuthSession = {
  user: {
    email: "admin@example.com",
    role: "admin",
  },
  csrfToken: TEST_CSRF_TOKEN,
};

export const TEST_ADMIN_CREDENTIALS = {
  email: TEST_AUTH_SESSION.user.email,
  password: "correct-horse-battery-staple",
};
