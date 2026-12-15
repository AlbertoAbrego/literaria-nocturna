// Centralized CSRF token store (Story 49).
//
// The backend issues the token on `POST /api/auth/login` and `GET /api/auth/me`
// and validates it on protected write routes through the `X-CSRF-TOKEN` header.
// The auth state syncs the current token here so the shared Axios instance can
// attach it to outgoing requests without every caller passing it manually.
//
// The token is held in memory only: session identity lives exclusively in the
// httpOnly `connect.sid` cookie, never in localStorage or sessionStorage.

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

export function getCsrfToken(): string | null {
  return csrfToken;
}
