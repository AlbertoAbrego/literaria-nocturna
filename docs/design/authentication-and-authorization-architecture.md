# Story 45 — Authentication & Authorization Architecture Definition

## Objective

Define the authentication and authorization architecture required to support a book catalog managed exclusively by authorized users.

The current application allows users to browse and interact with the book catalog. The next MVP stage will introduce controlled administrative access while preserving public catalog browsing.

This story establishes the architectural decisions, security requirements, access rules, and implementation boundaries that will guide Stories 46–50.

**This is a planning and architecture definition story. No authentication or authorization functionality should be implemented in this story.**

## User Story

As the owner of Literaria Nocturna,

I want to define a secure and maintainable authentication and authorization model,

So that only authorized users can manage the book catalog while visitors can continue browsing it without signing in.

## Scope

### 1. Access Control Model

Define the initial access model for the application.

The following behavior is expected:

| Capability                          | Anonymous visitor | Authenticated administrator |
| ----------------------------------- | ----------------- | --------------------------- |
| Browse books                        | Allowed           | Allowed                     |
| View book details                   | Allowed           | Allowed                     |
| Search and filter books             | Allowed           | Allowed                     |
| Create books                        | Denied            | Allowed                     |
| Edit books                          | Denied            | Allowed                     |
| Delete books                        | Denied            | Allowed                     |
| Access administrative functionality | Denied            | Allowed                     |

The initial MVP will use a minimal role model:

- dmin: Authorized to perform all book catalog management operations.
- No public registration or self-service role assignment.
- No additional roles unless the existing architecture requires them for a documented reason.

The architecture must allow future role expansion without introducing unnecessary complexity now.

### 2. Authentication Strategy

Evaluate and recommend an authentication strategy compatible with the existing application architecture and deployment environment.

The analysis must consider:

- React frontend and Express backend separation.
- Existing API communication mechanisms.
- Production deployment architecture.
- Secure credential transmission.
- Session persistence and expiration.
- Logout behavior.
- Protection against unauthorized access.
- Security implications of the selected approach.

Evaluate the suitability of the following approaches:

- Server-managed sessions using secure cookies.
- Token-based authentication using JWTs.

Do not select an approach based solely on popularity. Explain the trade-offs and recommend the most appropriate option for this project.

If cookies are selected, define the expected security attributes:

- HttpOnly\n- Secure in production
- Appropriate SameSite policy
- Explicit expiration
- CSRF protection requirements based on the chosen cookie strategy

If JWT is selected, define:

- Token lifetime.
- Token storage strategy.
- Refresh strategy, if necessary.
- Logout and token invalidation behavior.
- Risks associated with browser storage.

Avoid introducing refresh-token rotation or other advanced mechanisms unless they are justified by the MVP requirements.

### 3. User Account Lifecycle

Define how administrator accounts will be created and maintained.

Requirements:

- Public registration must not be available.
- The initial administrator must be provisioned through a controlled process.
- Credentials must never be hardcoded or committed to the repository.
- Passwords must be stored using a suitable password hashing algorithm.
- The architecture must support future administrator account creation without exposing public registration.

Define the recommended initial administrator provisioning mechanism.

Consider deployment constraints and how the process will work in development and production.

### 4. Authorization Architecture

Define how authorization will be enforced across the application.

Requirements:

- Authorization must be enforced by the backend.
- Frontend restrictions are only a user experience measure and must never be considered a security boundary.
- Book write operations must require an authenticated administrator.
- Public read operations must remain accessible without authentication.
- Unauthorized requests must receive appropriate HTTP status codes.
- Authorization logic should be reusable and separated from business logic.

Identify the appropriate middleware, service, or other architectural components based on the existing backend conventions.

### 5. API Contract Definition

Identify the authentication endpoints required for the MVP.

At minimum, evaluate the need for:

- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n
  For each endpoint, define:

- Purpose.
- Authentication requirements.
- Request payload.
- Successful response.
- Relevant error responses.
- Expected HTTP status codes.

Do not implement the endpoints in this story.

Also identify which existing book endpoints will require authorization and which will remain public.

### 6. Frontend Architecture

Define how authentication state and authorization will be represented in the React application.

Consider:

- Authentication state management.
- Initial session restoration.
- Login page and logout behavior.
- Protected administrative routes, if needed.
- Conditional rendering of administrative controls.
- Handling expired sessions.
- Handling unauthorized responses.
- Consistency with existing routing, API client, and state management conventions.

Do not introduce a new state management library unless the existing architecture cannot reasonably support the requirements.

### 7. Testing Strategy

Define the testing approach for the upcoming implementation stories.

**Backend**

- Credential validation.
- Authentication success and failure.
- Session or token validation.
- Authorization middleware.
- Public versus protected endpoints.
- Unauthorized and forbidden responses.

**Frontend**

- Login behavior.
- Authentication state restoration.
- Logout behavior.
- Conditional rendering of administrative actions.
- Protected route behavior.
- Expired or invalid authentication state.

**E2E with Playwright**

- Anonymous visitors can browse the catalog.
- Anonymous visitors cannot create, edit, or delete books.
- Administrators can authenticate.
- Administrators can perform book management operations.
- Logout removes administrative access.
- Direct API requests cannot bypass authorization.

Define how test users and authentication state will be managed without relying on production credentials.

## Acceptance Criteria

### AC1 — Existing Architecture Assessment

The current frontend, backend, database, API client, routing, deployment configuration, and testing architecture have been inspected.

The recommendations must reference actual project conventions rather than assume a generic architecture.

**Evidence:** Inspection of src/app.ts, src/routes/book.routes.ts, src/shared/api/http.ts, src/config/cors.ts, playwright.config.ts, rontend/package.json, ackend/package.json, and docs/project-context.md.

### AC2 — Access Control Rules

The anonymous visitor and administrator permissions are explicitly documented.

Public catalog browsing remains available, while all book write operations require administrator authorization.

### AC3 — Authentication Strategy

A recommended authentication approach is documented, including its advantages, disadvantages, security implications, and compatibility with the current deployment architecture.

### AC4 — User Lifecycle

The administrator account provisioning process is documented, including initial administrator creation, credential handling, and the absence of public registration.

### AC5 — Authorization Design

The backend authorization architecture is documented, including the expected responsibilities of authentication and authorization middleware.

### AC6 — API Contract

The required authentication endpoints and their expected request/response contracts are documented.

Existing book endpoints are classified as public or protected.

### AC7 — Frontend Integration Design

The expected authentication state management, route protection, and conditional rendering behavior are documented.

### AC8 — Testing Strategy

A testing strategy is documented for backend unit/integration tests, frontend tests, and Playwright E2E scenarios.

### AC9 — Implementation Breakdown

The architectural decisions are translated into clear implementation boundaries for the following stories:

- **Story 46** — User Model & Initial Administrator Provisioning.
- **Story 47** — Backend Authentication.
- **Story 48** — Book Management Authorization.
- **Story 49** — Frontend Authentication Experience.
- **Story 50** — Authentication & Authorization E2E Validation and Security Hardening.

Dependencies between these stories must be identified. If the repository reveals that the proposed breakdown needs adjustment, document the recommendation instead of silently changing the scope.

### AC10 — Documentation

The final architecture decisions and implementation plan are documented in:

docs/design/authentication-and-authorization-architecture.md

### 4. Authorization Architecture

Define how authorization will be enforced across the application.

Requirements:

- Authorization must be enforced by the backend.
- Frontend restrictions are only a user experience measure and must never be considered a security boundary.
- Book write operations must require an authenticated administrator.
- Public read operations must remain accessible without authentication.
- Unauthorized requests must receive appropriate HTTP status codes.
- Authorization logic should be reusable and separated from business logic.

Identify the appropriate middleware, service, or other architectural components based on the existing backend conventions.

### 5. API Contract Definition

Identify the authentication endpoints required for the MVP.

At minimum, evaluate the need for:

- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me

For each endpoint, define:

- Purpose.
- Authentication requirements.
- Request payload.
- Successful response.
- Relevant error responses.
- Expected HTTP status codes.

Do not implement the endpoints in this story.

Also identify which existing book endpoints will require authorization and which will remain public.

### 6. Frontend Architecture

Define how authentication state and authorization will be represented in the React application.

Consider:

- Authentication state management.
- Initial session restoration.
- Login page and logout behavior.
- Protected administrative routes, if needed.
- Conditional rendering of administrative controls.
- Handling expired sessions.
- Handling unauthorized responses.
- Consistency with existing routing, API client, and state management conventions.

Do not introduce a new state management library unless the existing architecture cannot reasonably support the requirements.

### 7. Testing Strategy

Define the testing approach for the upcoming implementation stories.

**Backend**

- Credential validation.
- Authentication success and failure.
- Session or token validation.
- Authorization middleware.
- Public versus protected endpoints.
- Unauthorized and forbidden responses.

**Frontend**

- Login behavior.
- Authentication state restoration.
- Logout behavior.
- Conditional rendering of administrative actions.
- Protected route behavior.
- Expired or invalid authentication state.

**E2E with Playwright**

- Anonymous visitors can browse the catalog.
- Anonymous visitors cannot create, edit, or delete books.
- Administrators can authenticate.
- Administrators can perform book management operations.
- Logout removes administrative access.
- Direct API requests cannot bypass authorization.

Define how test users and authentication state will be managed without relying on production credentials.

## Acceptance Criteria

### AC1 — Existing Architecture Assessment

The current frontend, backend, database, API client, routing, deployment configuration, and testing architecture have been inspected.

The recommendations must reference actual project conventions rather than assume a generic architecture.

**Evidence:** Inspection of src/app.ts, src/routes/book.routes.ts, src/shared/api/http.ts, src/config/cors.ts, playwright.config.ts, frontend/package.json, backend/package.json, and docs/project-context.md.

### AC2 — Access Control Rules

The anonymous visitor and administrator permissions are explicitly documented.

Public catalog browsing remains available, while all book write operations require administrator authorization.

### AC3 — Authentication Strategy

A recommended authentication approach is documented, including its advantages, disadvantages, security implications, and compatibility with the current deployment architecture.

### AC4 — User Lifecycle

The administrator account provisioning process is documented, including initial administrator creation, credential handling, and the absence of public registration.

### AC5 — Authorization Design

The backend authorization architecture is documented, including the expected responsibilities of authentication and authorization middleware.

### AC6 — API Contract

The required authentication endpoints and their expected request/response contracts are documented.

Existing book endpoints are classified as public or protected.

### AC7 — Frontend Integration Design

The expected authentication state management, route protection, and conditional rendering behavior are documented.

### AC8 — Testing Strategy

A testing strategy is documented for backend unit/integration tests, frontend tests, and Playwright E2E scenarios.

### AC9 — Implementation Breakdown

The architectural decisions are translated into clear implementation boundaries for the following stories:

- **Story 46** — User Model & Initial Administrator Provisioning.
- **Story 47** — Backend Authentication.
- **Story 48** — Book Management Authorization.
- **Story 49** — Frontend Authentication Experience.
- **Story 50** — Authentication & Authorization E2E Validation and Security Hardening.

Dependencies between these stories must be identified. If the repository reveals that the proposed breakdown needs adjustment, document the recommendation instead of silently changing the scope.

### AC10 — Documentation

The final architecture decisions and implementation plan are documented in:

`docs/design/authentication-and-authorization-architecture.md`

## Definition of Done

- All acceptance criteria have been addressed.
- Architectural decisions are justified using the actual project architecture (referenced files and patterns).
- Security implications and deployment constraints have been considered.
- The implementation plan is sufficiently detailed to guide the next stories (46-50).
- The documentation has been created and reviewed.
- No application code or runtime behavior has been changed.

## Unresolved Questions and Risks

| Question                                | Status                                 | Risk                                                                                                                                                                                                       |
| --------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CSRF protection mechanism**           | Unknown — requires product decision    | With SameSite=Lax and credentials=true, cross-site POST requests are blocked, but same-site POST from the app origin could be vulnerable. Decision needed on double-submit cookie vs. CSRF token approach. |
| **Admin session expiration time**       | Unknown — requires product decision    | MAX_AGE env var defaults need to be determined. Too short → frequent re-authentication friction; too long → security risk if cookie is stolen.                                                             |
| **Initial admin credentials source**    | Unknown — requires product decision    | How are the first admin credentials provided? Environment variable? Deployment script? This affects the provisioning script design in Story 46.                                                            |
| **Future role expansion**               | Known future need                      | The architecture must allow adding editor, viewer, or other roles without redesign. The minimal admin role now should not preclude this.                                                                   |
| **withCredentials axios configuration** | Technical implementation detail        | The http instance in src/shared/api/http.ts needs withCredentials: true. This is a trivial config change but must be tracked.                                                                              |
| **Production cookie domain**            | Unknown — requires deployment decision | If the frontend is on Vercel (*.vercel.app) and backend on Render, the cookie domain attribute may need explicit setting for cross-subdomain cookie transmission.                                          |

---

## Story 47 Implementation Details

The following section documents the actual backend authentication implementation delivered in Story 47.

### Session Architecture and Persistence

Sessions are server-managed using `express-session` with `connect-mongo` v6 (v5+ compatible). The session store connects to the existing MongoDB Atlas database via `mongoose.connection.getClient()` — no separate MongoDB connection is created.

- Store initialization happens after the database connection is established (`initializeSessionMiddleware()` called in `server.ts` after `connectDatabase()`).
- `connect-mongo` uses `autoRemove: 'native'` (default), which creates a TTL index on `sessions.expires` for database hygiene.
- **MongoDB TTL cleanup is database hygiene, not authentication enforcement.** The `requireAuth` middleware is the security enforcement point — it validates session validity on every request regardless of whether TTL cleanup has run.

### Cookie Attributes by Environment

| Attribute  | Development                     | Production |
| ---------- | ------------------------------- | ---------- |
| `HttpOnly` | `true`                          | `true`     |
| `Secure`   | `false`                         | `true`     |
| `SameSite` | `Lax`                           | `None`     |
| `Path`     | `/`                             | `/`        |
| `Domain`   | omitted                         | omitted    |
| `Max-Age`  | `SESSION_MAX_AGE` (default 24h) | same       |

**Production (`SameSite=None; Secure`)**: Required for cross-origin cookie transmission between Vercel frontend and Render backend (different registrable domains). **Third-party cookie restrictions** (Safari ITP, strict enterprise policies) may block these cookies in some browsers — this is a documented risk. Custom domains under the same registrable domain are a more reliable alternative if cookie transmission proves problematic.

**Development (`SameSite=Lax`)**: Frontend on `localhost:5173` and backend on `localhost:3000` are cross-origin but share the same site (localhost), so `Lax` allows cookie transmission.

`app.set('trust proxy', 1)` is configured in production behind Render's reverse proxy to ensure `req.secure` and `Secure` cookie flag behave correctly.

### Absolute Session Expiration

On successful login, an immutable timestamp `absoluteExpiresAt` is stored in session data: `Date.now() + SESSION_MAX_AGE` (default 24 hours). This timestamp is never refreshed.

The `requireAuth` middleware enforces absolute expiration on every protected request:

1. Validates `userId` exists in session.
2. Validates `absoluteExpiresAt` exists and is a valid numeric timestamp.
3. If `absoluteExpiresAt <= Date.now()` → destroy session, return 401.
4. Retrieves user from MongoDB; if user no longer exists → destroy session, return 401.
5. Attaches public user info to `req.user` and continues.

The middleware does **not** rely on `req.session.expires` or query MongoDB session documents directly for expiration enforcement.

### Origin Validation and CSRF Token Validation

These are **separate, independent mechanisms**:

**Origin Validation** (applied to `POST /api/auth/login` and `POST /api/auth/logout`):

- Exact match of `Origin` header against `CORS_ORIGIN` allowed origins.
- Missing Origin → 403.
- Mismatched Origin → 403.
- No partial string matching or arbitrary origins.

**CSRF Token Validation** (`X-CSRF-TOKEN` header middleware):

- Session-bound anti-CSRF token validated by the server using `crypto.timingSafeEqual()`.
- Validates token presence, type (string), and length before comparison.
- Length mismatches handled safely without unhandled errors.
- Token generated via `crypto.randomBytes()` (never `Math.random()`).
- Returns 401 when no authenticated session exists (authentication precedence).
- Returns 403 when token is missing, malformed, or invalid.

### CSRF Middleware Boundary (Stories 47 and 48)

**Story 47**: Implements the reusable `X-CSRF-TOKEN` validation middleware and tests it directly without mounting it on an application endpoint. Origin validation is applied to login/logout routes. The middleware is **not** applied to Book mutation routes.

**Story 48**: Integrates the reusable CSRF middleware into protected Book mutation routes (create, update, delete).

Login and logout use Origin validation, not the CSRF token middleware.

### Credential Enumeration Mitigation

- Always performs password comparison using `bcrypt.compare()`.
- When the user does not exist, compares against a **precomputed valid bcrypt dummy hash** with the same work factor (12). The dummy hash is never regenerated per login attempt.
- Returns the same generic "Invalid credentials" 401 response for unknown email and incorrect password.
- Reduces timing differences that could reveal email existence.

### Login Rate Limiting

Login-specific rate limiter using dedicated environment variables:

- `AUTH_LOGIN_RATE_LIMIT_WINDOW_MS` (default: 900000ms = 15 minutes)
- `AUTH_LOGIN_RATE_LIMIT_MAX` (default: 20 attempts)

Configured independently from the general API rate limiter (`RATE_LIMIT_WINDOW_MS`/`RATE_LIMIT_MAX`). Path-specific middleware applied only to `/api/auth/login`. The limiter can temporarily block requests exceeding its threshold — it does not guarantee legitimate administrator access will never be blocked.

**Multi-instance limitation**: The rate limiter uses an in-memory store (express-rate-limit default). In multi-instance deployments, each instance maintains its own counter. A distributed rate-limiting store (e.g., Redis) would be needed for accurate global limits — this is not currently required for the MVP.

### CORS Configuration

- `credentials: true` preserved.
- Explicit frontend origin allowlisting via `CORS_ORIGIN` env var (no wildcard `*` with credentials).
- `allowedHeaders` includes `X-CSRF-TOKEN` so the browser can send the token after a successful CORS preflight.
- `CORS_ORIGIN` must represent the frontend origin (Vercel URL), not the backend's Render URL.

### Error Handling

- `AUTHENTICATION_ERROR` added to the `ErrorCodes` enum.
- Invalid credentials or unauthenticated session → 401 with `AUTHENTICATION_ERROR` code.
- Invalid Origin or CSRF token → 403 with `AUTHENTICATION_ERROR` code.
- Internal session persistence or destruction errors → 500 (generic "Internal Server Error", no internal details leaked).
- All errors follow the existing `{ message, code, details? }` format via `AppError`.

### Environment Variables Added

| Variable                          | Default        | Description                                       |
| --------------------------------- | -------------- | ------------------------------------------------- |
| `SESSION_SECRET`                  | (required)     | Secret for signing session cookies — never commit |
| `SESSION_MAX_AGE`                 | 86400000 (24h) | Absolute session lifetime in milliseconds         |
| `AUTH_LOGIN_RATE_LIMIT_WINDOW_MS` | 900000 (15m)   | Login-specific rate limiting window               |
| `AUTH_LOGIN_RATE_LIMIT_MAX`       | 20             | Max login attempts per window                     |
