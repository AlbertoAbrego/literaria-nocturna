# Testing

This document covers backend, frontend, and E2E testing strategies. See [tests.md](tests.md) for the test case index and [frontend-testing.md](frontend-testing.md) for detailed frontend testing conventions.

---

# Backend Testing

## Strategy

**Integration tests only** — the real Express app is exercised against a real in-memory MongoDB.

| Tool                    | Purpose                                         |
| ----------------------- | ----------------------------------------------- |
| `supertest`             | Sends HTTP requests to the app (no port opened) |
| `mongodb-memory-server` | Spawns isolated `mongod` per test run           |
| Jest                    | Test runner, assertions, lifecycle hooks        |

**Trade-off accepted**: Slower than unit tests, but they verify the full Route → Controller → Service → Model contract.

There are no unit tests yet. If the service/controller grows, pure logic (domain validations, calculations) could be extracted into functions and covered with unit tests.

---

## Testing Layer Strategy

The project uses four test layers, each with a distinct scope and trade-off:

| Layer                    | Tool                                     | Scope                                                       |
| ------------------------ | ---------------------------------------- | ----------------------------------------------------------- |
| Backend Integration      | Jest + Supertest + MongoDB Memory Server | Route → Controller → Service → Model → In-memory MongoDB    |
| Frontend Unit/Component  | Vitest + React Testing Library + MSW     | Individual components, hooks, pages with mocked API         |
| Frontend Integration/MSW | Vitest + React Testing Library + MSW     | Full page rendering, routing, cache invalidation via MSW    |
| **E2E (Playwright)**     | **Playwright + Chromium**                | **Full stack: Browser → Frontend → Backend → Real MongoDB** |

---

## How to Run

```bash
cd backend
npm test              # single run
npm run test:watch    # watch mode
npm run test:coverage # with coverage report (text, lcov, html)
npm run test:ci       # for CI: ci mode + coverage + maxWorkers=2
```

The coverage report is generated in `backend/coverage/` (git-ignored).

---

## Structure

```
src/test/
├── globalSetup.ts              # starts mongod, persists the URI, stores the instance
├── globalTeardown.ts           # stops mongod
├── setup.ts                    # per-test-file global hooks
├── helpers/
│   ├── database.ts             # clearDatabase, seedBooks
│   ├── request.ts              # testRequest (supertest over the app)
│   ├── factories.ts            # createBookDto, createBookModel
│   └── assertions.ts           # API error assertions
└── integration/                # per-endpoint integration tests
    ├── health.integration.test.ts
    ├── swagger.integration.test.ts            # Swagger UI + spec (TC-H10)
    ├── books.create.integration.test.ts
    ├── books.list.integration.test.ts    # list + filters (TC-H4, TC-H8)
    ├── books.getById.integration.test.ts
    ├── books.update.integration.test.ts
    └── books.delete.integration.test.ts
```

---

## How It Works

1. **globalSetup**: Creates the `MongoMemoryServer`, writes the URI to a temp file (`os.tmpdir()`) and stores the instance in `globalThis`. `globalSetup`/`globalTeardown` share the process, but tests run in separate workers: that is why the URI travels through a file and not a global variable.

2. **setup.ts** (runs in each worker): Reads the URI from the file, connects Mongoose to a **worker-unique database** (`test-${process.pid}`) and clears `BookModel` before each test.

3. **Isolation**: `beforeEach` clears the collection. Each worker uses its own database so parallel test files do not wipe each other's data.

---

## Helpers

| Helper                        | Usage                                                                      |
| ----------------------------- | -------------------------------------------------------------------------- |
| `testRequest`                 | `testRequest.get("/api/books")` — Supertest client with the configured app |
| `clearDatabase()`             | Empties `BookModel`                                                        |
| `seedBooks([...])`            | Inserts books and returns the created documents (with `_id`)               |
| `createBookDto(overrides?)`   | Valid payload for `POST /api/books` with real defaults                     |
| `createBookModel(overrides?)` | Complete `Book` document (with `createdAt`/`updatedAt`)                    |
| `expectValidationError(res)`  | Asserts 400 + `{ message: "Validation failed", code: "VALIDATION_ERROR" }` |
| `expectConflictError(res)`    | Asserts 409 + `{ message: "Book already exists.", code: "CONFLICT" }`      |
| `expectNotFoundError(res)`    | Asserts 404 + `{ message: "Book not found", code: "NOT_FOUND" }`           |

The error assertion helpers assert both the HTTP status and the standardized error body using `toMatchObject`, so they are safe to use across the whole API as long as the standardized `code` format is respected.

---

## Naming Conventions

- **Integration files**: `<entity>.<action>.integration.test.ts` (e.g., `books.create.integration.test.ts`).
- **Test case references**: Each `it()` references its story case with a `TC-*` ID (e.g., `TC-H2-001`).
- **Grouping**: One file per case group (create, list, getById, update, delete), not one per test.

---

## Test Patterns

### Basic CRUD Test

```typescript
it("TC-H2-001: create a valid book and respond with status 201 Created", async () => {
  const res = await testRequest.post("/api/books").send(createBookDto());

  expect(res.status).toBe(201);
  expect(res.body).toMatchObject(createBookDto());
  expect(res.body._id).toBeDefined();
});
```

### Filter Test

```typescript
it("TC-H8-002: filter by author with partial and case-insensitive match", async () => {
  await seedBooks([
    createBookModel({ title: "Dune", author: "Frank Herbert" }),
    createBookModel({
      title: "El Principito",
      author: "Antoine de Saint-Exupéry",
    }),
  ]);

  const res = await testRequest.get("/api/books").query({ author: "herbert" });

  expect(res.status).toBe(200);
  expect(res.body.data).toHaveLength(1);
  expect(res.body.data[0].author).toBe("Frank Herbert");
});
```

### Pagination Test

```typescript
it("TC-H9-008: pagination metadata is returned correctly", async () => {
  await seedBooks([...11 books...]);

  const res = await testRequest.get("/api/books").query({ page: 2, limit: 4 });

  expect(res.body.pagination).toEqual({
    page: 2,
    limit: 4,
    total: 11,
    totalPages: 3,
  });
});
```

### Error Simulation Test

```typescript
it("TC-H7-005: return 500 Internal Server Error on a database failure", async () => {
  const [book] = await seedBooks([createBookModel()]);
  const spy = jest
    .spyOn(BookModel, "findByIdAndDelete")
    .mockRejectedValueOnce(new Error("Database failure"));

  const res = await testRequest.delete(`/api/books/${book._id}`);

  expect(res.status).toBe(500);
  expect(res.body).toMatchObject({
    message: "Internal Server Error",
    code: "INTERNAL_ERROR",
  });

  spy.mockRestore();
});
```

### Custom Code Assertion

When a test needs a specific non-standard message (e.g. pagination validation), assert both fields with `toMatchObject` instead of inlining a new helper:

```typescript
expect(res.body).toMatchObject({
  message: "Invalid page value",
  code: "VALIDATION_ERROR",
});
```

### Swagger Test

```typescript
it("TC-H10-005: Swagger documentation loads successfully", async () => {
  const res = await testRequest.get("/api/docs").redirects(1);
  // `.redirects(1)` follows the 301 from `/docs` to `/docs/` emitted by swagger-ui-express.

  expect(res.status).toBe(200);
  expect(res.text).toContain("swagger-ui");
});

it("TC-H10-006: All book endpoints appear in Swagger spec", async () => {
  const res = await testRequest.get("/api/docs/swagger.json");

  expect(res.status).toBe(200);
  expect(res.body.paths["/books"]).toBeDefined();
  expect(res.body.paths["/books/{id}"]).toBeDefined();
});
```

---

## CI/CD

The `test:ci` script (`jest --ci --coverage --maxWorkers=2`) is the CI entry point:

- `--ci` fails if there are modified snapshots that need updating.
- `mongodb-memory-server` requires no external services, so the pipeline only needs to install dependencies and run `npm run test:ci`.
- Coverage thresholds are configured in `jest.config.ts` (global: statements ≥80%, branches ≥75%, functions ≥75%, lines ≥80%). CI fails if thresholds are not met.

---

## Troubleshooting

| Issue                                             | Solution                                                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `ts-node` is required for TypeScript config files | `jest.config.ts` needs `ts-node` installed (devDependency). Without it, Jest cannot read the config.                     |
| `Cannot find name 'describe'`/`'jest'`            | `@types/jest` globals are not auto-included with TypeScript 6; `tsconfig.json` must declare `"types": ["node", "jest"]`. |
| `TS151002` warning from ts-jest                   | Shows up when `tsconfig.json` uses `module: NodeNext` without `isolatedModules: true`. Add `isolatedModules: true`.      |
| Flaky tests in parallel                           | Each worker must use its own database (`dbName` per pid). Two workers sharing the same DB wipe each other's data.        |
| Slow first run                                    | `mongodb-memory-server` downloads the `mongod` binary on the first run. Run `npm test` once before CI to cache it.       |
| Console noise                                     | The error middleware logs 5xx errors with `console.error`. Client errors (4xx) are not logged.                           |

---

## Conventions

### Test Organization

- **One file per endpoint group** — not per individual test case
- **Descriptive test names** — include the TC-ID and expected behavior
- **Use helpers** — never inline test data creation or raw assertions

### Assertions

- Use `toMatchObject` for partial response matching
- Use helper assertions (`expectValidationError`, etc.) for standard error responses
- Assert the `code` field on every error response (the standardized error format includes `message` + `code` + optional `details`)
- Verify both status code and response body

### Data Setup

- Use `seedBooks` for multiple records
- Use `createBookDto`/`createBookModel` factories with overrides
- Leverage `beforeEach` clearing for isolation

### Error Testing

- Test both client errors (400, 404, 409) and server errors (500)
- Mock database failures with `jest.spyOn(...).mockRejectedValueOnce(...)`
- Always `mockRestore()` after mocking

### Async Patterns

- All tests are `async`/`await`
- `jest.setTimeout(20000)` in `setup.ts` for slow operations
- `Promise.all` in service tests where applicable

---

# Frontend Testing

## Strategy

Component, hook, and integration tests using Vitest, React Testing Library, and MSW (Mock Service Worker). Contract-driven MSW handlers synchronized with the backend OpenAPI spec.

| Tool                  | Purpose                                               |
| --------------------- | ----------------------------------------------------- |
| Vitest                | Test runner and coverage (v8 provider)                |
| React Testing Library | Component rendering, user interactions, accessibility |
| MSW                   | API mocking at the network layer                      |

**Trade-off accepted**: MSW handlers must stay synchronized with the backend OpenAPI contract. This is enforced by `contract:check` in CI.

---

## How to Run

```bash
cd frontend
npm run test            # watch mode
npm run test:run        # single run
npm run test:ui         # Vitest UI dashboard
npm run test:coverage   # coverage report
npm run contract:check  # verify MSW ↔ OpenAPI contract
npm run contract:extract  # regenerate contract types/endpoints
npm run contract:verify   # compare handlers against OpenAPI
```

---

## Test Types

| Type        | Pattern                | What It Tests                                                      |
| ----------- | ---------------------- | ------------------------------------------------------------------ |
| Component   | `*.test.tsx`           | Rendering, user interactions, conditional UI, accessibility        |
| Hook        | `*.test.ts`            | Queries, mutations, loading/error states, derived state            |
| Integration | `*.test.tsx`           | Full page rendering, routing, API interactions, cache invalidation |
| Contract    | `msw-contract.test.ts` | MSW handlers match OpenAPI spec (32 tests)                         |

---

## Test Structure

```
frontend/src/test/
├── setup.ts                  # jest-dom, MSW lifecycle, RTL cleanup
├── server.ts                 # MSW setupServer instance
├── handlers.ts               # Handler composition root
├── handlers/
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
│   └── factories/
│       └── book.factory.ts   # Book contract types + test data factories
└── examples/                 # Copy-pasteable reference tests
```

---

## Test Utilities

### renderWithProviders

Wraps UI in a `QueryClientProvider`, returns the `QueryClient` instance used, and supports an optional `route` for router context:

```tsx
const view = renderWithProviders(<BookList />);
const view = renderWithProviders(<BookList />, { route: "/books" });

view.queryClient.setQueryData(["books"], myData);
```

### createTestQueryClient

Creates a fresh `QueryClient` per test with `retry: false` (failures surface immediately) and `gcTime: 0` (no cache survives unmount).

### createQueryClientWrapper

For `renderHook`, compose providers with `createQueryClientWrapper`:

```ts
renderHook(() => useBooks(), {
  wrapper: createQueryClientWrapper(createTestQueryClient()),
});
```

### Test Data Factories

`src/test/utils/factories/` is the single source of truth for API contract types and mock data:

```ts
createBook({ genre: "Horror" }); // single book, unique id and title
createBookList(5); // array of 5 distinct books
createBookFormData({ title: "..." }); // create-request body
```

---

## MSW Contract-Driven Strategy

### Contract Layer

| File                            | Purpose                                                 |
| ------------------------------- | ------------------------------------------------------- |
| `contract/validators.ts`        | Pure validation functions mirroring backend controllers |
| `contract/error-messages.ts`    | Exact error message strings from backend                |
| `contract/openapi-types.ts`     | Auto-generated TypeScript interfaces from OpenAPI spec  |
| `contract/endpoints.ts`         | Auto-generated endpoint definitions                     |
| `contract/msw-contract.test.ts` | 32 test cases validating every endpoint scenario        |

### Contract Verification Commands

```bash
npm run contract:check    # extract + verify (run in CI)
npm run contract:extract  # regenerate types/endpoints from OpenAPI spec
npm run contract:verify   # compare handlers against OpenAPI spec
```

The verify script checks that every OpenAPI endpoint has a matching MSW handler. The comprehensive test suite validates response shapes, status codes, error messages, and pagination behavior at runtime.

---

## Isolation Rules

- **Fresh `QueryClient` per test** — `retry: false`, `gcTime: 0` (no cache survives unmount)
- **Fresh memory router per test** — Navigation state doesn't leak between tests
- **Fixed seed data** — Mock database reseeded after every test
- **Unhandled requests fail tests** — `onUnhandledRequest: "error"` catches missing handlers

---

## Conventions

### Test Organization

- **Component tests**: `*.test.tsx` — rendering, interactions, accessibility
- **Hook tests**: `*.test.ts` — queries, mutations, loading/error states
- **Integration tests**: `*.test.tsx` — full page with router, MSW, cache invalidation
- **Contract tests**: `msw-contract.test.ts` — MSW ↔ OpenAPI verification

### Assertions

- Use `getByRole`, `getByText`, `getByLabelText` for accessible queries
- Assert loading/skeleton states with `aria-busy` or `role="status"`
- Assert error states with error message text
- Assert accessibility with `toHaveAttribute('aria-*')` and `toHaveFocus()`

### Data Setup

- Use `createBook`, `createBookList`, `createBookFormData` factories
- Use `server.use(...)` for per-test handler overrides
- Use `renderWithProviders` with `route` option for router context

### Error Testing

- Test both client errors (400, 404, 409) and server errors (500)
- Use MSW `server.use()` to override handlers with error responses
- Assert error UI renders correct messages

### Async Patterns

- All tests are `async`/`await`
- Use `waitFor` for async assertions
- Use `act()` for state updates that trigger effects

---

# E2E Testing (Playwright)

## Strategy

Browser-based end-to-end tests using Playwright with Chromium. Exercises the full stack: browser → frontend (React/Vite) → backend (Express) → real MongoDB.

| Tool       | Purpose                                      |
| ---------- | -------------------------------------------- |
| Playwright | Browser automation, assertions, test runner  |
| Chromium   | Browser engine (initial; Firefox/WebKit TBD) |

**Trade-off**: Slowest layer, requires running applications and database. Validates what no other layer can: real browser rendering, real network requests, real user interactions.

---

## How to Run

From the repository root:

```bash
npm run test:e2e        # run E2E suite (Chromium, headless)
npm run test:e2e:headed # run with visible browser
npm run test:e2e:debug  # interactive step-through debugging
```

**Prerequisites**: Backend and frontend `dev` servers are started automatically by Playwright via `webServer` configuration. MongoDB must be reachable (configured in `backend/.env`).

---

## Structure

```
e2e/
└── smoke.test.ts          # Infrastructure smoke test

playwright.config.ts       # Playwright configuration (root)
```

---

## How It Works

1. **Configuration** (`playwright.config.ts`): Defines test directory (`e2e/`), Chromium project, base URL (`http://localhost:5173`), and `webServer` array.

2. **Web Server Management**: Playwright starts both applications before tests:
   - Backend: `npm run dev --prefix backend` (port 3000, readiness: `/api/health/ready`)
   - Frontend: `npm run dev --prefix frontend` (port 5173)
   - `reuseExistingServer: !process.env.CI` reuses already-running dev servers locally.

3. **Smoke Test**: Navigates to `/`, asserts redirect to `/books`, asserts `"Catalog"` heading visible. No data dependencies.

4. **Artifacts**: Traces, screenshots, and videos are captured on failure and stored in `test-results/` (git-ignored).

---

## Architecture

### Directory Structure

The E2E suite lives at the repository root in `e2e/`. Future stories should follow this structure:

```
e2e/
├── fixtures/                   # Shared test data helpers
│   ├── auth-fixtures.ts        # Authenticated-administrator fixtures (Story 50)
│   ├── test-data.ts            # Unique data generators (not a full factory)
│   └── test-fixtures.ts        # Base Playwright test with API response logging
├── helpers/                    # Reusable E2E utilities
│   ├── admin.ts                # E2E administrator credentials + ensureE2EAdmin()
│   ├── config.ts               # Local/staging base URL resolution
│   ├── env.ts                  # Environment helpers (loadEnvFile, isStagingE2E)
│   ├── navigation.ts           # High-level page navigation (gotoCatalog, gotoCreateBook)
│   ├── assertions.ts           # Common assertion patterns (expectBookInCatalog, expectFieldError)
│   ├── api.ts                  # Books API helpers (matchBooksApi route predicate, cleanup, contract assertions)
│   ├── books.ts                # Book setup flows (createBookThroughUI)
│   └── viewport.ts             # Mobile/tablet viewport profiles
├── auth/                       # Authentication & security regression tests
│   ├── authentication.e2e.test.ts   # Authentication lifecycle (Story 49)
│   └── security-regression.e2e.test.ts # Authorization & CSRF boundaries (Story 50)
├── books/                      # Feature-organized test files (mirrors frontend features/)
│   ├── catalog.e2e.test.ts
│   ├── create-book.e2e.test.ts
│   ├── create-book.error.e2e.test.ts
│   ├── edit-book.e2e.test.ts
│   ├── edit-book.error.e2e.test.ts
│   ├── delete-book.e2e.test.ts
│   ├── delete-book.error.e2e.test.ts
│   ├── book-details.error.e2e.test.ts
│   ├── empty-catalog.e2e.test.ts
│   ├── contract-list-filter-pagination.e2e.test.ts
│   ├── contract-create-book.e2e.test.ts
│   ├── contract-get-book-by-id.e2e.test.ts
│   ├── contract-validation-error.e2e.test.ts
│   ├── responsive.e2e.test.ts
│   └── recovery.e2e.test.ts    # Cross-feature error recovery flows
├── global-setup.ts             # Seeds reference books, provisions E2E admin, generates run ID
├── global-teardown.ts          # Clears run-scoped Books after the run
└── smoke.test.ts               # Infrastructure verification (Story 33 — keep as-is)
```

Each feature module (Books, Members, Readings) gets its own subdirectory. Infrastructure tests (smoke) stay at the `e2e/` root.

### Test File Naming

| Element         | Convention                        | Example                                                 |
| --------------- | --------------------------------- | ------------------------------------------------------- |
| Test file       | `<feature>.<journey>.e2e.test.ts` | `books.create-book.e2e.test.ts`                         |
| Describe block  | User journey name                 | `test.describe("Create Book Journey", ...)`             |
| Test case       | `"TC-<story>-<case>: <behavior>"` | `"TC-H15-001: create valid book and see it in catalog"` |
| Helper function | camelCase, verb-noun              | `gotoCreateBook()`, `expectBookInCatalog()`             |
| Fixture         | noun, descriptive                 | `authenticatedPage`, `cleanDatabase`                    |

The `.e2e.` suffix in file names distinguishes E2E tests from backend (`*.integration.test.ts`) and frontend (`*.test.tsx`, `*.test.ts`) tests. This naming aligns with the backend convention of `<entity>.<action>.integration.test.ts`.

Negative and error scenarios use the `.error.` journey segment (`create-book.error.e2e.test.ts`) so failure-path tests stay separate from successful journeys; cross-feature recovery flows get their own file (`recovery.e2e.test.ts`). API/UI contract scenarios use the `contract-` journey segment (`contract-create-book.e2e.test.ts`) to distinguish request/response contract assertions from journey behavior tests.

### Test Organization

One `describe` block per user journey or page. Multiple `test` cases within a `describe` cover different scenarios for that journey:

```typescript
// books.create-book.e2e.test.ts
import { test, expect } from "@playwright/test";

test.describe("Create Book Journey", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/books/new");
  });

  test("TC-H15-001: create valid book and see it in catalog", async ({
    page,
  }) => {
    // ... fill form, submit, assert in catalog
  });

  test("TC-H15-002: show validation error when title is missing", async ({
    page,
  }) => {
    // ... fill form with empty title, submit, assert error
  });
});
```

### Fixtures

- Use Playwright's built-in `test.extend` for cross-cutting concerns (auth, API client) only when needed.
- Prefer inline setup in `test.beforeEach`/`test.afterEach` over shared fixtures.
- Shared fixtures go in `e2e/fixtures/` with clear, descriptive names.
- Do not create a complex fixture framework. Add complexity only when pain is felt.

### Authenticated Administrator Fixtures (Story 50)

`e2e/fixtures/auth-fixtures.ts` extends the base fixtures from
`e2e/fixtures/test-fixtures.ts` with three test-scoped fixtures that share a
single real backend login per test:

| Fixture                | Responsibility                                                                                                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adminSession`         | Logs in through `POST /api/auth/login` and holds the session cookies plus CSRF token. Skipped on staging (no database access by design).                                                                                  |
| `authenticatedRequest` | An `APIRequestContext` bound to the backend URL with the session cookie and `X-CSRF-TOKEN` header, for protected `POST` / `PATCH` / `DELETE` book operations.                                                             |
| `authenticatedPage`    | A browser `Page` with the session cookie injected; navigates to `/books` so the real `AuthProvider` mounts and restores the session via `GET /api/auth/me`, after which UI mutations carry the CSRF header automatically. |

Login lifecycle tests (successful login, invalid credentials, redirect,
session restoration, logout) must **not** use these fixtures: they start with
an unauthenticated browser and exercise the real frontend login form.

The fixtures also export a `createSessionContext()` helper that builds a
backend-bound API context from an existing session — used by the security
regression tests to derive variants of one login (no CSRF header, invalid
token, valid token).

### Test Categories

E2E tests fall into four categories with distinct responsibilities:

| Category                        | Files                                                   | What it verifies                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Anonymous public catalog        | `books/catalog.e2e.test.ts`, details, contract tests    | Browsing, search, filtering, pagination work without a session.                                                                                        |
| Authenticated administrator     | `books/create-book.e2e.test.ts`, edit, delete, recovery | Book management journeys run as an administrator via `authenticatedPage`/`authenticatedRequest`.                                                       |
| Authentication lifecycle        | `auth/authentication.e2e.test.ts` (TC-H49-001…007)      | Login form behavior, invalid credentials, session restoration across reload, logout re-protection, anonymous redirect to login.                        |
| Authorization & CSRF regression | `auth/security-regression.e2e.test.ts` (TC-H50-001…009) | HTTP contract boundaries: anonymous writes return 401, missing/invalid CSRF returns 403, logout invalidates the session, public reads stay accessible. |

### Helpers

- Page Object Models (POM) are **not** mandated. Prefer lightweight helper functions in `e2e/helpers/`.
- **Navigation helpers** (`e2e/helpers/navigation.ts`): High-level page interactions like `gotoCatalog(page)`, `gotoCreateBook(page)`.
- **Assertion helpers** (`e2e/helpers/assertions.ts`): Reusable expectation patterns like `expectBookInCatalog(page, title)`, `expectFieldError(page, message)`, `expectErrorState(page)`.
- **API helpers** (`e2e/helpers/api.ts`): `matchBooksApi(url)` predicate for `page.route()` interception of Books API requests (never use URL globs — they also match Vite module files), plus API cleanup utilities.
- **Setup helpers** (`e2e/helpers/books.ts`): Flows that create data for a test, like `createBookThroughUI(page, data)`.
- Extract to helper only when used across multiple test files.

### Parallel Execution

- `fullyParallel: true` is enabled in `playwright.config.ts`.
- Tests must be independent: no shared mutable state, no reliance on execution order.
- Each test creates its own data via UI or API.
- `test.describe.serial()` should only be used for explicitly dependent sequences, with justification documented in the test file.

---

## Conventions

- **Stable selectors**: Use `getByRole`, `getByText`, `getByTestId` — never CSS selectors or XPath
- **No data dependencies**: Tests must not depend on specific database IDs, seeded data, or external state
- **Minimal scope**: Infrastructure tests verify startup and rendering; functional tests belong to future stories
- **Independent tests**: Each test must be isolated and runnable in any order

---

## Layer Boundaries

Each testing layer owns specific responsibilities. Understanding these boundaries prevents redundant coverage.

### Backend Integration owns

- HTTP status codes and error codes (`VALIDATION_ERROR`, `CONFLICT`, `NOT_FOUND`, `INTERNAL_ERROR`)
- Pagination math and filter logic
- Business rule enforcement (e.g., duplicate book uniqueness)
- Database failure simulation
- Response body shapes and standardized error format

### Frontend Unit/Component owns

- Component rendering with props
- User interactions (click, type, select)
- Conditional UI (empty states, loading states, error states)
- Accessibility (roles, labels, focus management)
- Form validation UI behavior

### Frontend Integration/MSW owns

- Full page rendering with router and TanStack Query
- Cache invalidation and refetch behavior
- Mutation lifecycle (optimistic updates, rollback)
- URL-synchronized filter state
- Navigation flows between routes

### E2E owns

- Critical user journeys spanning all layers
- Real browser behavior (focus management, keyboard navigation, clipboard)
- Real network timing and latency
- Real database state and constraints
- Cross-layer integration verification

---

## Selection Criteria

A scenario warrants an E2E test if it meets **at least two** of:

1. Spans frontend → backend → database
2. Involves real browser behavior (focus, keyboard, clipboard, resize)
3. Is a critical user journey (primary happy path or high-risk failure mode)
4. Cannot be fully verified with MSW (e.g., network timing, real DB constraints)

A scenario does **not** warrant E2E if:

- It is a pure validation rule (tested in backend integration)
- It is a pure rendering or interaction (tested in frontend component)
- It is a cache invalidation detail (tested in frontend integration)
- It is an error message text (tested in backend integration + frontend contract)

### Critical User Journeys (Books Module)

The following journeys are candidates for E2E coverage in future stories:

1. **Full CRUD cycle**: Create book → verify in catalog → open details → edit → verify update → delete → verify removal
2. **Catalog navigation**: Search/filter → paginate → change page size → verify URL sync
3. **Validation error display**: Create/edit form shows backend validation errors inline
4. **Empty state flow**: Empty catalog → create first book → verify catalog populates
5. **Keyboard navigation**: Tab through catalog table, pagination, modal focus trap

### Test Granularity

- Target: **5–10 E2E tests per feature module** (Books, Members, Readings)
- Each test covers one user journey with multiple assertions
- Avoid one test per field, validation rule, or button

### Redundancy Avoidance

Each layer tests different aspects of the same feature. Overlap is intentional for some concerns (e.g., a validation error is verified at every layer that touches it), but the _aspect_ tested differs:

| Concern                         | Backend Integration                 | Frontend Component          | Frontend Integration/MSW               | E2E                                    |
| ------------------------------- | ----------------------------------- | --------------------------- | -------------------------------------- | -------------------------------------- |
| Validation error response shape | ✅ Status code, error code, message | —                           | —                                      | —                                      |
| Validation error renders inline | —                                   | ✅ Shows error text in form | ✅ Shows error after real MSW response | ✅ Shows error after real API response |
| Pagination metadata correct     | ✅ Math, totals, empty page         | —                           | ✅ Cache, URL sync                     | —                                      |
| Pagination navigable in browser | —                                   | —                           | —                                      | ✅ Click next, verify URL              |

**Rule**: If a bug would be caught by backend or frontend tests alone, do not add an E2E test for it. Add E2E only for bugs that _only_ manifest in real browser + real network + real database.

**Example — validation error**:

- Backend integration: tests that `POST /api/books` with empty title returns 400 + `VALIDATION_ERROR`
- Frontend component: tests that `BookForm` renders error message when prop `error` is set
- Frontend integration: tests that `BookForm` renders error message after MSW returns 400
- E2E: tests that submitting the form with empty title shows the error in the browser (one journey, not per field)

---

## E2E vs Other Test Layers

| Concern                 | Backend Integration                           | Frontend Unit/Component                  | Frontend Integration/MSW              | E2E                                                 |
| ----------------------- | --------------------------------------------- | ---------------------------------------- | ------------------------------------- | --------------------------------------------------- |
| Real browser            | No                                            | No                                       | No                                    | Yes                                                 |
| Real network requests   | No (supertest)                                | No (MSW)                                 | No (MSW)                              | Yes                                                 |
| Real database           | In-memory                                     | No (mocked)                              | No (mocked)                           | Yes                                                 |
| Speed                   | Fast                                          | Fast                                     | Medium                                | Slow                                                |
| Startup required        | No                                            | No                                       | No                                    | Yes                                                 |
| Cross-layer integration | Partial                                       | No                                       | Partial                               | Full                                                |
| Typical scope           | Single endpoint group                         | Single component/hook                    | Full page with router                 | Multi-page user journey                             |
| When to write           | New endpoint, validation rule, business logic | New component, prop variant, interaction | New page, routing, cache invalidation | Critical journey, cross-layer bug, browser behavior |

---

## Test Data Strategy

### Principles

1. **Real database**: E2E uses real MongoDB (configured in `backend/.env`). Tests run against the same database the application uses in development.
2. **Deterministic creation**: Tests create data via UI interactions or API calls within the test — never via direct database access.
3. **Unique identifiers**: Use timestamps, random suffixes, or UUIDs for titles and other unique fields to avoid collisions between parallel tests.
4. **Run-scoped ownership**: Each test run gets a unique `E2E_RUN_ID` (8-char hex). All test-created books have titles prefixed with `E2E:${runId}:` enabling run-scoped isolation and cleanup.
5. **No shared seeds**: No global seed data that multiple tests depend on. Each test owns its data lifecycle. Reference books (15 hardcoded) are seeded once in global setup and never modified.
6. **Cleanup**: Prefer API cleanup in `test.afterEach` (delete created books via `DELETE /api/books/:id`). Global teardown performs a run-scoped sweep via API. Direct database cleanup is prohibited.
7. **No database reset between tests**: Rely on unique data and per-test cleanup. Full database reset is reserved for infrastructure smoke tests only.
8. **Staging safety**: Staging runs require explicit `E2E_STAGING=1` opt-in. Cleanup only targets books matching the current run ID. Dry-run mode available.

### Data Creation Patterns

```typescript
// Inline unique data — simple, explicit
const bookData = {
  title: `E2E Book ${Date.now()}`,
  author: "Test Author",
  genre: "Horror",
  synopsis: "Test synopsis",
};

// Reusable helper (in e2e/fixtures/test-data.ts) — when pattern repeats
export function createUniqueBook(overrides = {}) {
  return {
    title: `Book ${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    author: "Test Author",
    genre: "Horror",
    synopsis: "Test synopsis for E2E",
    ...overrides,
  };
}
```

### Isolation

- Each test creates 1–3 records maximum.
- `test.afterEach` deletes created books via API:
  ```typescript
  test.afterEach(async ({ request }) => {
    for (const id of createdBookIds) {
      await request.delete(`/api/books/${id}`);
    }
  });
  ```
- Global teardown performs run-scoped cleanup via API (deletes only books matching `E2E:${runId}:`).
- Stale data cleanup script (`npm run e2e:cleanup-stale`) removes books older than 24h with `E2E:` prefix.

### Collision Prevention

- Unique titles prevent `409 Conflict` on duplicate title+author.
- Random suffix ensures parallel test safety.
- Run ID prefix (`E2E:${runId}:`) provides run-scoped isolation.
- No reliance on specific database IDs — use content-based assertions.

---

## Flakiness & Reliability

### Common Causes of Flakiness

| Cause                                   | Prevention                                        |
| --------------------------------------- | ------------------------------------------------- |
| Brittle selectors (CSS, XPath)          | Use selector hierarchy: Role → Label → TestId     |
| Race conditions (UI updates before API) | `waitForResponse()` for critical API calls        |
| Animation/timing                        | Disable animations via CSS injection              |
| Shared test data                        | Unique data per test + cleanup                    |
| Network instability (local)             | `waitForResponse()` with generous timeout         |
| Test order dependence                   | `fullyParallel: true`, no global state            |
| Unhandled async (modals, toasts)        | Assert dialog/toast visibility before interaction |

### Prevention Strategies

1. **Selector hygiene**: Enforce the selector hierarchy in code review. Reject CSS selectors and XPath.
2. **Explicit waits only for network**: Use `page.waitForResponse()` when UI depends on API completion. Never use `page.waitForTimeout()`.
3. **Animation disable**: Inject CSS in `playwright.config.ts` or global test setup:
   ```typescript
   await page.addStyleTag({
     content: "* { animation: none !important; transition: none !important; }",
   });
   ```
4. **Data uniqueness**: Timestamp + random suffix in every test's data.
5. **Cleanup reliability**: API cleanup in `afterEach`, ignore 404 responses (data may already be deleted).
6. **Assertion patterns**: Web-first assertions only (`expect(locator).toBeVisible()`). No manual polling or `waitForSelector()`.

### Debugging Workflow

1. **Run headed**: `npm run test:e2e:headed` — watch the failure live in a visible browser.
2. **Run debug**: `npm run test:e2e:debug` — step through with Playwright Inspector.
3. **Inspect trace**: Open `test-results/<test-name>/trace.zip` in [trace.playwright.dev](https://trace.playwright.dev).
4. **Check screenshots**: `test-results/` contains screenshots on failure.
5. **Check videos**: `test-results/` contains video recordings retained on failure.
6. **Attach custom info**: Use `testInfo.attach()` for API response bodies or other debug data:
   ```typescript
   const response = await request.get("/api/books");
   testInfo.attach("api-response", {
     body: JSON.stringify(await response.json()),
     contentType: "application/json",
   });
   ```

### Trace / Screenshot / Video Policy

| Artifact   | Setting             | Rationale                                                 |
| ---------- | ------------------- | --------------------------------------------------------- |
| Trace      | `on-first-retry`    | Captures full context on retry; low overhead on first run |
| Screenshot | `only-on-failure`   | Visual debug on failure only                              |
| Video      | `retain-on-failure` | Motion context for CI failures                            |

These settings are configured in `playwright.config.ts` and should not be changed without justification.

### Retry Considerations

- **CI**: `retries: 2` (configured in `playwright.config.ts`).
- **Local**: `retries: 0` (fail fast for debugging).
- **Do not** add per-test retries to mask flakiness. Fix the root cause.
- If a test is legitimately flaky due to external dependency, document the reason and create a follow-up issue.

### Isolation Requirements

- Each test gets a fresh browser context (Playwright default).
- Each test creates and cleans up its own data.
- No shared `localStorage`, `sessionStorage`, or cookies between tests.
- Authenticated sessions are established per test through the
  `adminSession` fixture (Story 50), not through `storageState` file reuse.
