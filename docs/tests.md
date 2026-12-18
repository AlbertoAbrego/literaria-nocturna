# Tests

## Overview

This document tracks all test cases across backend and frontend. Backend uses integration tests (Jest + supertest + mongodb-memory-server) plus middleware unit tests. Frontend uses component, hook, integration, and contract tests (Vitest + React Testing Library + MSW). E2E test cases are tracked in [Testing Guide](testing.md).

---

# Backend Tests

## Test Case Index

Each test references its story test case ID (TC-*).

**Note**: Story 03 test cases (TC-H3-001…006, defined in [story-03-error-handling.md](stories/story-03-error-handling.md)) have no corresponding test declarations in the backend suite and are therefore not indexed here.

### Health Module

| Test Case | Description                                                  | Status |
| --------- | ------------------------------------------------------------ | ------ |
| TC-H1-001 | GET /api/health returns 200 OK                               | ✅     |
| TC-H1-002 | Response contains status, message, version, timestamp        | ✅     |
| TC-H1-003 | GET /api/health/ready returns 200 when database is connected | ✅     |
| TC-H1-004 | Readiness response includes database status field            | ✅     |

### Books - Create (POST /api/books)

| Test Case | Description                                            | Status |
| --------- | ------------------------------------------------------ | ------ |
| TC-H2-001 | Create a valid book → 201 Created                      | ✅     |
| TC-H2-002 | Reject missing title → 400 Bad Request                 | ✅     |
| TC-H2-008 | Reject duplicate title+author → 409 Conflict           | ✅     |
| TC-H5-004 | Concurrent duplicate creation → 409 for second request | ✅     |

**Validations covered**: title required, author required, genre required, synopsis required, invalid genre (via Mongoose enum)

**Note**: the create suite also declares TC-H5-001…003 for unique-constraint scenarios (Story 5 IDs reused); the Get by ID entries below refer to `books.getById.integration.test.ts`.

### Books - List (GET /api/books)

| Test Case | Description                                                  | Status |
| --------- | ------------------------------------------------------------ | ------ |
| TC-H4-001 | Return 200 OK with list of books                             | ✅     |
| TC-H4-002 | Return 200 OK with empty list if no books                    | ✅     |
| TC-H8-001 | Filter by genre (exact match)                                | ✅     |
| TC-H8-002 | Filter by author (partial, case-insensitive)                 | ✅     |
| TC-H8-003 | Filter by title (partial, case-insensitive)                  | ✅     |
| TC-H8-004 | Combine multiple filters (AND)                               | ✅     |
| TC-H8-005 | Return empty array when no matches                           | ✅     |
| TC-H8-006 | Reject invalid genre → 400 Bad Request                       | ✅     |
| TC-H8-007 | Return 500 on database failure                               | ✅     |
| TC-H8-008 | Search with special characters does not break request        | ✅     |
| TC-H8-009 | Special-character search maintains partial matching          | ✅     |
| TC-H8-010 | Special-character search maintains case-insensitive matching | ✅     |
| TC-H8-011 | Normal text searches work correctly                          | ✅     |

### Books - Pagination (GET /api/books?page=&limit=)

| Test Case | Description                                                        | Status |
| --------- | ------------------------------------------------------------------ | ------ |
| TC-H9-001 | Retrieve first page                                                | ✅     |
| TC-H9-002 | Retrieve middle page                                               | ✅     |
| TC-H9-003 | Retrieve last page                                                 | ✅     |
| TC-H9-004 | Retrieve empty page beyond total                                   | ✅     |
| TC-H9-005 | Default pagination when params omitted                             | ✅     |
| TC-H9-006 | Invalid page (negative, zero, non-numeric) → 400                   | ✅     |
| TC-H9-007 | Invalid limit (negative, zero, >100, non-numeric) → 400            | ✅     |
| TC-H9-008 | Pagination metadata correct (page, limit, total, totalPages)       | ✅     |
| TC-H9-009 | Return 500 on database failure during pagination                   | ✅     |
| TC-H9-010 | Pagination metadata correct with active genre filter               | ✅     |
| TC-H9-011 | Pagination metadata correct with active author filter              | ✅     |
| TC-H9-012 | Pagination metadata correct with active title filter               | ✅     |
| TC-H9-013 | Pagination metadata correct with combined filters                  | ✅     |
| TC-H9-014 | Empty page beyond totalPages returns correct metadata with filters | ✅     |

### Books - Get by ID (GET /api/books/:id)

| Test Case | Description                                          | Status |
| --------- | ---------------------------------------------------- | ------ |
| TC-H5-001 | Return 200 OK with existing book                     | ✅     |
| TC-H5-002 | Reject invalid ObjectId → 400 Bad Request            | ✅     |
| TC-H5-003 | Return 404 Not Found for valid non-existent ObjectId | ✅     |

**Note**: the update and delete suites declare their own invalid-ObjectId tests (TC-H6-003, TC-H7-002)

### Books - Update (PATCH /api/books/:id)

| Test Case | Description                                  | Status |
| --------- | -------------------------------------------- | ------ |
| TC-H6-001 | Update existing book → 200 OK                | ✅     |
| TC-H6-002 | Partially update, keep other fields          | ✅     |
| TC-H6-003 | Reject invalid ObjectId → 400 Bad Request    | ✅     |
| TC-H6-004 | Reject invalid genre → 400 Bad Request       | ✅     |
| TC-H6-005 | Reject empty request body → 400 Bad Request  | ✅     |
| TC-H6-006 | Return 404 for valid non-existent ObjectId   | ✅     |
| TC-H6-007 | Reject duplicate title+author → 409 Conflict | ✅     |

### Books - Delete (DELETE /api/books/:id)

| Test Case | Description                                 | Status |
| --------- | ------------------------------------------- | ------ |
| TC-H7-001 | Delete existing book → 204 No Content       | ✅     |
| TC-H7-002 | Reject invalid ObjectId → 400 Bad Request   | ✅     |
| TC-H7-003 | Return 404 for valid non-existent ObjectId  | ✅     |
| TC-H7-004 | Deleted book cannot be retrieved afterwards | ✅     |
| TC-H7-005 | Return 500 on database failure              | ✅     |

### Swagger / API Docs (GET /api/docs)

| Test Case  | Description                               | Status |
| ---------- | ----------------------------------------- | ------ |
| TC-H10-005 | Swagger documentation loads successfully  | ✅     |
| TC-H10-006 | All book endpoints appear in Swagger spec | ✅     |

### User Model (Story 46)

| Test Case | Description                                                    | Status |
| --------- | -------------------------------------------------------------- | ------ |
| TC-46-001 | Create a valid user with required fields                       | ✅     |
| TC-46-002 | Reject missing email                                           | ✅     |
| TC-46-003 | Reject invalid email format                                    | ✅     |
| TC-46-004 | Reject email without domain                                    | ✅     |
| TC-46-005 | Normalize email to lowercase                                   | ✅     |
| TC-46-006 | Trim whitespace from email                                     | ✅     |
| TC-46-007 | Reject missing passwordHash                                    | ✅     |
| TC-46-008 | Reject missing role                                            | ✅     |
| TC-46-009 | Reject unsupported role                                        | ✅     |
| TC-46-010 | Reject duplicate email                                         | ✅     |
| TC-46-011 | Reject duplicate email with different casing via normalization | ✅     |
| TC-46-012 | Exclude passwordHash from default query results                | ✅     |
| TC-46-013 | Exclude passwordHash from toJSON serialization                 | ✅     |
| TC-46-014 | Include passwordHash when explicitly selected                  | ✅     |
| TC-46-015 | Populate createdAt and updatedAt on creation                   | ✅     |
| TC-46-016 | Update updatedAt on modification                               | ✅     |

### Administrator Provisioning (Story 46)

| Test Case | Description                                              | Status |
| --------- | -------------------------------------------------------- | ------ |
| TC-46-017 | Create initial administrator with valid credentials      | ✅     |
| TC-46-018 | Hash password before persistence                         | ✅     |
| TC-46-019 | Verify hashed password can be compared                   | ✅     |
| TC-46-020 | Reject incorrect password during comparison              | ✅     |
| TC-46-021 | Detect existing administrator                            | ✅     |
| TC-46-022 | Prevent duplicate administrator creation                 | ✅     |
| TC-46-023 | Never store plaintext password                           | ✅     |
| TC-46-024 | Password hash is unique per user even with same password | ✅     |
| TC-46-025 | Reject password shorter than 12 characters               | ✅     |
| TC-46-026 | Reject password exceeding 72 bytes                       | ✅     |
| TC-46-027 | Accept password with exactly 12 characters               | ✅     |
| TC-46-028 | Accept password with exactly 72 bytes                    | ✅     |
| TC-46-029 | Handle database connection failure gracefully            | ✅     |
| TC-46-030 | Handle duplicate key error on unique index               | ✅     |
| TC-46-031 | Password hash not exposed in error messages              | ✅     |

### Backend Authentication (Story 47)

#### Login

| Test Case | Description                                          | Status |
| --------- | ---------------------------------------------------- | ------ |
| TC-47-001 | Successful login returns user info and csrfToken     | ✅     |
| TC-47-002 | Incorrect password returns 401 with generic error    | ✅     |
| TC-47-003 | Unknown email returns 401 with same generic error    | ✅     |
| TC-47-004 | Same generic error for both invalid credential cases | ✅     |
| TC-47-005 | Session identifier is regenerated on login           | ✅     |
| TC-47-006 | Login sets HttpOnly session cookie                   | ✅     |
| TC-47-007 | Login sets SameSite=Lax in development               | ✅     |
| TC-47-008 | Valid Origin header allows login                     | ✅     |
| TC-47-009 | Missing Origin header returns 403                    | ✅     |
| TC-47-010 | Mismatched Origin header returns 403                 | ✅     |
| TC-47-011 | Missing email returns 400 validation error           | ✅     |
| TC-47-012 | Missing password returns 400 validation error        | ✅     |
| TC-47-013 | Missing body returns 400 validation error            | ✅     |
| TC-47-014 | Password hash is never exposed in login response     | ✅     |
| TC-47-015 | Session cookie contains Expires for 24h              | ✅     |

#### GET /api/auth/me

| Test Case | Description                                                  | Status |
| --------- | ------------------------------------------------------------ | ------ |
| TC-47-016 | Returns authenticated user info and csrfToken                | ✅     |
| TC-47-017 | Password hash is never exposed in me response                | ✅     |
| TC-47-018 | Missing session returns 401                                  | ✅     |
| TC-47-019 | Invalid session data returns 401                             | ✅     |
| TC-47-020 | Session without userId returns 401                           | ✅     |
| TC-47-021 | Expired session returns 401                                  | ✅     |
| TC-47-022 | Missing user in database returns 401 and invalidates session | ✅     |
| TC-47-023 | Session identifier is not exposed in me response body        | ✅     |

#### Absolute Session Expiration

| Test Case | Description                                                   | Status |
| --------- | ------------------------------------------------------------- | ------ |
| TC-47-024 | Valid session within absolute lifetime returns 200            | ✅     |
| TC-47-025 | Expired session despite recent activity returns 401           | ✅     |
| TC-47-026 | Expired absolute deadline with still-valid cookie returns 401 | ✅     |
| TC-47-027 | Destroyed session cannot be reused                            | ✅     |
| TC-47-028 | Expired session is destroyed (subsequent requests also fail)  | ✅     |

#### Logout

| Test Case | Description                                                 | Status |
| --------- | ----------------------------------------------------------- | ------ |
| TC-47-029 | Successful logout destroys session                          | ✅     |
| TC-47-030 | Logout clears session cookie with matching attributes       | ✅     |
| TC-47-031 | Missing Origin header on logout returns 403                 | ✅     |
| TC-47-032 | Mismatched Origin header on logout returns 403              | ✅     |
| TC-47-033 | Invalidated session cannot authenticate subsequent requests | ✅     |
| TC-47-034 | Logout without session returns 200 (idempotent)             | ✅     |

#### CSRF Middleware (Direct Tests)

| Test Case | Description                                                               | Status |
| --------- | ------------------------------------------------------------------------- | ------ |
| TC-47-035 | Missing X-CSRF-TOKEN header returns 403                                   | ✅     |
| TC-47-036 | Invalid X-CSRF-TOKEN returns 403                                          | ✅     |
| TC-47-037 | Non-string X-CSRF-TOKEN returns 403                                       | ✅     |
| TC-47-038 | Valid X-CSRF-TOKEN proceeds to next handler                               | ✅     |
| TC-47-039 | Authentication precedence — unauthenticated returns 401 before CSRF check | ✅     |
| TC-47-040 | Session without csrfToken returns 403                                     | ✅     |
| TC-47-041 | Token length mismatch is handled safely without unhandled error           | ✅     |
| TC-47-042 | Token length mismatch with longer header token is handled safely          | ✅     |
| TC-47-043 | Empty X-CSRF-TOKEN header returns 403                                     | ✅     |
| TC-47-044 | Array X-CSRF-TOKEN header returns 403                                     | ✅     |

#### Origin Validation (Direct Tests)

| Test Case | Description                       | Status |
| --------- | --------------------------------- | ------ |
| TC-47-045 | Matching Origin passes validation | ✅     |
| TC-47-046 | Missing Origin returns 403        | ✅     |
| TC-47-047 | Mismatched Origin returns 403     | ✅     |
| TC-47-048 | Empty Origin returns 403          | ✅     |

#### Rate Limiting

| Test Case | Description                                                 | Status |
| --------- | ----------------------------------------------------------- | ------ |
| TC-47-049 | Login request within limit succeeds with rate limit headers | ✅     |
| TC-47-050 | Login limiter is independent from general API limiter       | ✅     |
| TC-47-051 | General API rate limiter responds with rate limit headers   | ✅     |

#### CORS Configuration

| Test Case | Description                                             | Status |
| --------- | ------------------------------------------------------- | ------ |
| TC-47-052 | CORS preflight includes X-CSRF-TOKEN in allowed headers | ✅     |
| TC-47-053 | CORS credentials are enabled                            | ✅     |
| TC-47-054 | CORS does not use wildcard origin with credentials      | ✅     |
| TC-47-055 | CORS rejects disallowed origin                          | ✅     |

#### Public Endpoints & Enumeration Protection

| Test Case | Description                                                 | Status |
| --------- | ----------------------------------------------------------- | ------ |
| TC-47-056 | GET /api/books remains public                               | ✅     |
| TC-47-057 | GET /api/books/:id remains public                           | ✅     |
| TC-47-058 | GET /api/health remains public                              | ✅     |
| TC-47-059 | Unknown email and wrong password return identical responses | ✅     |
| TC-47-060 | Unknown email response does not reveal email existence      | ✅     |

#### Session Fixation & CSRF Recovery

| Test Case | Description                                             | Status |
| --------- | ------------------------------------------------------- | ------ |
| TC-47-061 | Session ID changes after login                          | ✅     |
| TC-47-062 | csrfToken from login matches csrfToken from me endpoint | ✅     |
| TC-47-063 | csrfToken can be recovered after simulated page reload  | ✅     |

### Book Management Authorization (Story 48)

| Test Case | Description                                                 | Status |
| --------- | ----------------------------------------------------------- | ------ |
| TC-48-001 | POST /api/books without session returns 401                 | ✅     |
| TC-48-002 | PATCH /api/books/:id without session returns 401            | ✅     |
| TC-48-003 | DELETE /api/books/:id without session returns 401           | ✅     |
| TC-48-004 | Unauthenticated write request does not reach business logic | ✅     |
| TC-48-005 | POST without CSRF token returns 403                         | ✅     |
| TC-48-006 | PATCH without CSRF token returns 403                        | ✅     |
| TC-48-007 | DELETE without CSRF token returns 403                       | ✅     |
| TC-48-008 | POST with invalid CSRF token returns 403                    | ✅     |
| TC-48-009 | PATCH with invalid CSRF token returns 403                   | ✅     |
| TC-48-010 | DELETE with invalid CSRF token returns 403                  | ✅     |
| TC-48-011 | Empty CSRF token header returns 403                         | ✅     |
| TC-48-012 | Admin can create a book with valid CSRF token               | ✅     |
| TC-48-013 | Admin can update a book with valid CSRF token               | ✅     |
| TC-48-014 | Admin can delete a book with valid CSRF token               | ✅     |
| TC-48-015 | GET /api/books remains public                               | ✅     |
| TC-48-016 | GET /api/books/:id remains public                           | ✅     |
| TC-48-017 | Search by title remains public                              | ✅     |
| TC-48-018 | Filtering by genre remains public                           | ✅     |
| TC-48-019 | Pagination remains public                                   | ✅     |
| TC-48-020 | Filtering by author remains public                          | ✅     |
| TC-48-021 | Empty listing remains public                                | ✅     |

### requireRole Middleware (Story 48)

| Test Case  | Description                                   | Status |
| ---------- | --------------------------------------------- | ------ |
| TC-48-U001 | Accepts a user with the required role         | ✅     |
| TC-48-U002 | Rejects a user with a different role with 403 | ✅     |
| TC-48-U003 | Rejects a missing user with 403               | ✅     |
| TC-48-U004 | Error has AUTHENTICATION_ERROR code           | ✅     |
| TC-48-U005 | Returns a middleware function when called     | ✅     |

**Note**: E2E test cases (TC-H49-* authentication lifecycle, TC-H50-* security regression) are tracked in [Testing Guide](testing.md), not here.

---

# Frontend Tests

## Test Types

| Type        | Pattern                | What It Tests                                                      | Location                                                                                                                                                                             |
| ----------- | ---------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Component   | `*.test.tsx`           | Rendering, user interactions, conditional UI, accessibility        | `src/shared/components/ui/*.test.tsx`, `src/shared/components/layout/*.test.tsx`, `src/features/books/components/*.test.tsx`, `src/features/auth/*.test.tsx`, `src/pages/*.test.tsx` |
| Hook        | `*.test.ts(x)`         | Queries, mutations, loading/error states, derived state            | `src/features/books/hooks/*.test.ts`, `src/features/auth/useAuth.test.tsx`, `src/shared/hooks/*.test.ts`                                                                             |
| Integration | `*.test.tsx`           | Full page rendering, routing, API interactions, cache invalidation | `src/pages/*.test.tsx`                                                                                                                                                               |
| Contract    | `msw-contract.test.ts` | MSW handlers match OpenAPI spec (status codes, shapes, errors)     | `src/test/contract/msw-contract.test.ts`                                                                                                                                             |

## Contract-Driven MSW Verification

| Test Case         | Description                                                                                      | Status |
| ----------------- | ------------------------------------------------------------------------------------------------ | ------ |
| 32 contract tests | Validate status codes, response shapes, error messages, pagination, sorting against OpenAPI spec | ✅     |

---

# Coverage Summary

## Backend

| Module                                | Tests   | Passing |
| ------------------------------------- | ------- | ------- |
| Health                                | 4       | 4       |
| Books Create                          | 4       | 4       |
| Books List + Filters                  | 13      | 13      |
| Books Pagination                      | 14      | 14      |
| Books Get by ID                       | 3       | 3       |
| Books Update                          | 7       | 7       |
| Books Delete                          | 5       | 5       |
| Swagger / API Docs                    | 2       | 2       |
| User Model (Story 46)                 | 16      | 16      |
| Administrator Provisioning (Story 46) | 15      | 15      |
| Backend Authentication (Story 47)     | 63      | 63      |
| Book Authorization (Story 48)         | 21      | 21      |
| requireRole Middleware (Story 48)     | 5       | 5       |
| **Backend Total**                     | **172** | **172** |

## Frontend

| Area                 | Tests   | Description                                                                    |
| -------------------- | ------- | ------------------------------------------------------------------------------ |
| Component tests      | —       | Shared UI components, feature components, pages                                |
| Hook tests           | —       | useBooks, useBook, useCreateBook, useUpdateBook, useDeleteBook, useBookFilters |
| Authentication tests | 40      | AuthProvider, useAuth, RequireAuth, LoginForm, LoginPage, Navbar               |
| Integration tests    | —       | BooksPage, BookDetailsPage, EditBookPage                                       |
| Contract tests       | 32      | MSW ↔ OpenAPI verification                                                     |
| **Frontend Total**   | **72+** | —                                                                              |

---

# Running Tests

## Backend

```bash
cd backend
npm test                # single run
npm run test:watch      # watch mode
npm run test:coverage   # with coverage report
npm run test:ci         # CI mode: --ci --coverage --maxWorkers=2
```

## Frontend

```bash
cd frontend
npm run test            # watch mode
npm run test:run        # single run
npm run test:ui         # Vitest UI dashboard
npm run test:coverage   # coverage report
npm run contract:check  # verify MSW ↔ OpenAPI contract
```

---

# Test Structures

## Backend

```
backend/src/test/
├── envSetup.ts          # Test env: rate limits, SESSION_SECRET, CORS origin (Story 47)
├── globalSetup.ts       # Starts MongoMemoryServer, writes URI to temp file
├── globalTeardown.ts    # Stops MongoMemoryServer
├── setup.ts             # Per-worker: connects Mongoose, clears collection
├── helpers/
│   ├── database.ts      # clearDatabase(), seedBooks()
│   ├── request.ts       # testRequest (supertest client)
│   ├── factories.ts     # createBookDto(), createBookModel()
│   ├── auth.ts          # createAdminUser(), loginAdmin(), extractSessionCookie()
│   └── assertions.ts    # expectValidationError, expectConflictError, expectNotFoundError
├── integration/
│   ├── health.integration.test.ts
│   ├── swagger.integration.test.ts
│   ├── books.create.integration.test.ts
│   ├── books.list.integration.test.ts
│   ├── books.getById.integration.test.ts
│   ├── books.update.integration.test.ts
│   ├── books.delete.integration.test.ts
│   ├── user.model.integration.test.ts
│   ├── admin.provisioning.integration.test.ts
│   ├── auth.integration.test.ts
│   └── books.authorization.integration.test.ts
└── middleware/
    └── auth.middleware.test.ts   # requireRole middleware (Story 48)
```

## Frontend

```
frontend/src/test/
├── setup.ts                  # jest-dom, MSW lifecycle, RTL cleanup, auth-state reset
├── server.ts                 # MSW setupServer instance
├── handlers.ts               # Handler composition root
├── handlers/
│   ├── auth.ts               # Auth handlers (login/me/logout) + simulated session
│   ├── books.ts              # Feature handlers + in-memory seed DB
│   └── errors.ts             # Standardized error response helpers
├── contract/
│   ├── types.ts              # Contract types (re-exports + ApiErrorResponse)
│   ├── validators.ts         # Backend-mirroring pure validation functions
│   ├── error-messages.ts     # Exact error message constants from backend
│   ├── assertions.ts         # Contract test helpers
│   ├── openapi-types.ts      # Auto-generated from OpenAPI spec
│   ├── endpoints.ts          # Auto-generated endpoint definitions
│   └── msw-contract.test.ts  # 32 contract verification tests
├── utils/
│   ├── render.tsx            # renderWithProviders + re-exported RTL utilities
│   ├── query-client.ts       # createTestQueryClient
│   ├── auth.ts               # TEST_AUTH_SESSION, TEST_ADMIN_CREDENTIALS, TEST_CSRF_TOKEN
│   └── factories/
│       └── book.factory.ts   # Book contract types + test data factories
└── examples/                 # Copy-pasteable reference tests
```

---

# Further Reading

- [Testing Guide](testing.md) — Backend testing strategy, conventions, patterns
- [Frontend Testing](frontend-testing.md) — Frontend testing setup, MSW contract strategy, isolation rules
