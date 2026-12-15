# Story 49 — Frontend Authentication Experience

## User Story

As an administrator, I want to authenticate through the frontend and maintain a secure session so that I can access protected book management functionality while public catalog browsing remains available to everyone.

## Objective

Implement the frontend authentication experience and integrate it with the existing backend session-based authentication system.

The frontend must support administrator login, session restoration, logout, authentication state management, and secure requests to protected endpoints using the existing CSRF protection mechanism.

## Scope

- Implement the login interface.
- Integrate with `POST /api/auth/login`.
- Restore the authenticated session using `GET /api/auth/me`.
- Maintain authentication state across navigation and page reloads.
- Store and manage the CSRF token returned by the backend.
- Include credentials and the required CSRF header in protected write requests.
- Implement logout using `POST /api/auth/logout`.
- Protect frontend routes and administrative functionality.
- Keep public catalog browsing accessible without authentication.
- Provide appropriate loading, error, and unauthorized states.

## Out of Scope

- Public user registration.
- Password recovery or reset.
- Additional user roles.
- Changes to the backend authentication architecture.
- Changes to the existing session or CSRF security model.
- Authentication E2E infrastructure and comprehensive security hardening, which belong to Story 50.
- Members, voting, and reading management features.

## Acceptance Criteria

The implementation must integrate with the existing backend authentication contracts and preserve the current public catalog experience.

## Verification Results

- **Unit/integration:** 297/297 tests pass (27 files); coverage 97.35% statements / 91.37% branches / 100% functions / 97.6% lines — all above the 90/85/90/90 thresholds.
- **Lint / build:** `npm run lint`, `npm run build` (tsc + vite), and Prettier check all exit 0.
- **Focused E2E** (`e2e/auth/authentication.e2e.test.ts`, chromium): **7/7 passed** — anonymous catalog, admin-route redirect, client validation, invalid credentials (401), login return-to-origin, session restore across reload, logout re-protection. The suite bootstraps its own administrator (idempotent MongoDB upsert with a precomputed bcryptjs hash, `e2e/helpers/admin.ts`) and skips the login-dependent tests on staging, which has no database access.
- **Full E2E baseline** (chromium): **12 passed / 29 failed.** Every failure is the pre-existing Story 48 class: test setups and journeys perform anonymous `POST /api/books` (now 401) and anonymous access to admin routes (now redirected to `/auth/login`). No Story 49 regression; fixing these flows with authenticated fixtures/admin setup belongs to Story 50 (per plan).
- **Two defects found and fixed during verification:**
  1. Windows case-insensitive module resolution: `@/features/auth/LoginForm` resolved to `loginForm.ts` (validation helpers, no default export) instead of `LoginForm.tsx`, because `.ts` is probed before `.tsx`. The validation module was renamed to `loginValidation.ts`; the app login route would have crashed on Windows dev machines.
  2. Login race: when a successful login flipped the session, `LoginPage`'s already-authenticated `<Navigate to="/books">` fired in the same commit as `LoginForm`'s return-to-origin navigation and clobbered `state.from`. Both now share `resolvePostLoginDestination()` so they always agree on the destination.
- **Known limitations:** no admin credentials exist in CI/staging (documented; Story 50 fixtures); full E2E suite is red until Story 50 makes the book journeys authenticate.
