# CI/CD

GitHub Actions pipelines for automated testing, linting, and building. Both pipelines use Node.js 22, npm caching, and path filtering to run only when relevant files change.

---

## Backend CI

**Workflow file:** `.github/workflows/backend-ci.yml`

### Triggers

| Event               | Branch | Path Filter                                      |
| ------------------- | ------ | ------------------------------------------------ |
| `push`              | `main` | `backend/**`, `.github/workflows/backend-ci.yml` |
| `pull_request`      | `main` | `backend/**`, `.github/workflows/backend-ci.yml` |
| `workflow_dispatch` | —      | Manual trigger (no path filter)                  |

### Pipeline Steps

```
Checkout → Setup Node.js 22 → npm ci → ESLint → Build → Integration Tests
```

| Step          | Command                 | Purpose                                               |
| ------------- | ----------------------- | ----------------------------------------------------- |
| Checkout      | `actions/checkout@v4`   | Clone repository                                      |
| Setup Node.js | `actions/setup-node@v4` | Node.js 22 with npm cache                             |
| Install       | `npm ci`                | Clean install dependencies                            |
| Lint          | `npm run lint`          | ESLint check                                          |
| Build         | `npm run build`         | TypeScript compilation (`tsc -p tsconfig.build.json`) |
| Tests         | `npm run test:ci`       | `jest --ci --coverage --maxWorkers=2`                 |

### Test Infrastructure

- **mongodb-memory-server**: Spawns an in-memory MongoDB instance. No external services required.
- First run downloads the `mongod` binary (~50MB). Subsequent runs use the cached binary.
- Each test run creates a unique database per worker (`test-${process.pid}`).
- `--maxWorkers=2` limits parallel workers for CI stability.

---

## Frontend CI

**Workflow file:** `.github/workflows/frontend-ci.yml`

### Triggers

| Event               | Branch | Path Filter                                        |
| ------------------- | ------ | -------------------------------------------------- |
| `push`              | `main` | `frontend/**`, `.github/workflows/frontend-ci.yml` |
| `pull_request`      | `main` | `frontend/**`, `.github/workflows/frontend-ci.yml` |
| `workflow_dispatch` | —      | Manual trigger (no path filter)                    |

### Pipeline Steps

```
Checkout → Setup Node.js 22 → npm ci → ESLint → Contract Check → Build → Tests
```

| Step           | Command                   | Purpose                                |
| -------------- | ------------------------- | -------------------------------------- |
| Checkout       | `actions/checkout@v4`     | Clone repository                       |
| Setup Node.js  | `actions/setup-node@v4`   | Node.js 22 with npm cache              |
| Install        | `npm ci`                  | Clean install dependencies             |
| Lint           | `npm run lint`            | ESLint check                           |
| Contract Check | `npm run contract:verify` | Verify MSW handlers match OpenAPI spec |
| Build          | `npm run build`           | `tsc -b && vite build`                 |
| Tests          | `npm run test:run`        | `vitest run` (non-watch mode)          |

### Test Infrastructure

- **MSW (Mock Service Worker)**: Intercepts network requests at the service worker layer. No backend required.
- **Contract verification**: Ensures MSW handlers match the backend OpenAPI contract. Fails CI if any endpoint is missing or diverges.
- Tests run in a jsdom environment with React Testing Library.

---

## E2E CI

**Workflow file:** `.github/workflows/e2e-ci.yml`

### Triggers

| Event               | Branch | Notes                                          |
| ------------------- | ------ | ---------------------------------------------- |
| `schedule`          | —      | Nightly at 06:17 UTC                           |
| `push`              | `main` | Full matrix on every merge to main             |
| `workflow_dispatch` | —      | Manual trigger                                 |

There is intentionally **no `pull_request` trigger** — the extended matrix only runs on schedule and on pushes to `main`.

### Pipeline Tiers

The workflow runs three jobs, each with its own MongoDB service container (`mongo:7`):

| Job                    | Projects executed                        | Matrix                          |
| ---------------------- | ---------------------------------------- | ------------------------------- |
| `e2e-chromium-desktop` | `chromium`, `chromium-isolated`          | Single run (Tier 1 baseline)   |
| `e2e-cross-browser`    | `firefox-desktop`, `webkit-desktop`      | `fail-fast: false` (Tier 2)    |
| `e2e-responsive`       | `chromium-mobile`, `chromium-tablet`     | `fail-fast: false` (Tier 2)    |

Extended-matrix jobs set `E2E_EXTENDED_MATRIX=1` so the Playwright config
includes the Firefox, WebKit, and viewport projects.

### Environment Setup

Each job creates a `backend/.env` file before running the suite:

```bash
printf "MONGODB_URI=%s\nPORT=3000\nSESSION_SECRET=%s\n" \
  "mongodb://127.0.0.1:27017/literaria-nocturna-e2e" \
  "<test-only-session-secret>" > backend/.env
```

The actual values are defined in `.github/workflows/e2e-ci.yml`.

- **Database isolation**: The CI MongoDB service is a per-job container
  ephemeral instance; it is never shared with local development or staging.
- **Session secret**: A fixed test-only secret is used. No production
  secrets are introduced into the workflow.
- The backend and frontend dev servers are started by Playwright's
  `webServer` configuration (with `RATE_LIMIT_MAX` and
  `AUTH_LOGIN_RATE_LIMIT_MAX` overridden to `10000` so the
  authenticated-administrator fixture does not exhaust the login rate limit
  within a single run).

### E2E Administrator Provisioning

Before any test runs, `e2e/global-setup.ts` calls `ensureE2EAdmin()`
(`e2e/helpers/admin.ts`), which:

1. Reads `MONGODB_URI` from `backend/.env`.
2. Upserts a fixed test administrator into the `users` collection
   (idempotent — safe across repeated runs and parallel workers).
3. Stores a precomputed bcrypt hash; plaintext credentials are never
   printed or logged.

The test-only credentials live in `e2e/helpers/admin.ts` and are used solely
by E2E fixtures — they are never production credentials.

**Staging-skip behavior**: When `E2E_STAGING=1` is set, global setup skips
MongoDB seeding and `ensureE2EAdmin()` entirely (staging has no database
access by design). The `adminSession` fixture marks login-dependent tests as
skipped on staging; anonymous boundary tests still run there.

### Artifacts

Playwright traces, screenshots, and videos are uploaded to GitHub Actions
artifacts on failure (retention: 7 days).

---

## Path Filtering

The backend and frontend pipelines use `paths` filters to avoid unnecessary runs:

- **Backend changes** (`backend/**`) trigger only the backend CI
- **Frontend changes** (`frontend/**`) trigger only the frontend CI
- **Workflow file changes** always trigger the relevant pipeline
- Changes to `docs/`, `scripts/`, or root config files do **not** trigger either pipeline

The E2E pipeline does **not** use path filtering — it runs on every push to
`main` and on the nightly schedule regardless of which files changed.

This means documentation-only changes will not trigger backend or frontend CI runs.

---

## Manual Triggering

All three pipelines support `workflow_dispatch` for manual runs. This is useful for:

- Testing pipeline changes before merging
- Re-running failed pipelines
- Verifying the build after dependency updates

Trigger manually from the GitHub Actions tab or via the GitHub CLI:

```bash
gh workflow run backend-ci.yml
gh workflow run frontend-ci.yml
gh workflow run e2e-ci.yml
```

---

## Environment Requirements

| Requirement           | Backend                       | Frontend             | E2E                                      |
| --------------------- | ----------------------------- | -------------------- | ---------------------------------------- |
| Node.js               | 22                            | 22                   | 22                                       |
| npm                   | 10+                           | 10+                  | 10+                                      |
| External services     | None (mongodb-memory-server)  | None (MSW mocks API) | MongoDB service container (mongo:7)      |
| Environment variables | None (tests use in-memory DB) | None (tests use MSW) | `backend/.env` created by workflow       |

The backend and frontend pipelines are fully self-contained — no secrets,
databases, or external APIs required. The E2E pipeline provisions its own
ephemeral MongoDB service container per job.

---

## Coverage

- **Backend**: Coverage report generated by `jest --coverage` (v8 provider). Output in `backend/coverage/` (git-ignored). Thresholds: statements ≥80%, branches ≥75%, functions ≥75%, lines ≥80%.
- **Frontend**: Coverage available via `npm run test:coverage` (v8 provider). Runs in CI. Thresholds: statements ≥90%, branches ≥85%, functions ≥90%, lines ≥90%.

---

## Troubleshooting

| Issue                                  | Solution                                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `mongodb-memory-server` download fails | Run `npm test` locally first to cache the binary. CI runners may need a retry.                            |
| MSW contract check fails               | Run `npm run contract:extract` locally, verify handlers match, commit updated `contract/openapi-types.ts` |
| Build fails with type errors           | Run `npx tsc --noEmit` locally to catch type errors before pushing                                        |
| ESLint fails                           | Run `npm run lint` and `npm run format` locally before committing                                         |
