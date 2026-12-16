# Story 50 — Authentication E2E and Security Hardening

## User Story

As a project maintainer, I want comprehensive end-to-end authentication, authorization, and security tests so that the application can reliably verify protected functionality, prevent unauthorized operations, and preserve public catalog access across supported browsers and devices.

## Objective

Complete the E2E testing infrastructure and security regression coverage following the implementation of backend authentication, book authorization, and frontend authentication.

The existing Playwright suite must support authenticated administrator operations using real backend sessions and CSRF protection.

The application must also have reliable automated coverage for authentication, authorization, session management, and public endpoint accessibility.

## Scope

### 1. Authenticated Administrator E2E Infrastructure

Implement reusable Playwright fixtures, helpers, or equivalent infrastructure to support authenticated administrator testing.

The infrastructure must:

- Authenticate using the existing backend login endpoint.
- Maintain the session cookie returned by the backend.
- Obtain and provide the current CSRF token.
- Include the required `X-CSRF-TOKEN` header in protected write requests.
- Support authenticated API requests and browser interactions.
- Avoid duplicating authentication logic across individual tests.
- Follow existing Playwright project conventions.

The implementation must use the actual authentication contracts and configuration already present in the repository.

### 2. E2E Administrator Provisioning

Ensure that an administrator account is reliably available for E2E execution.

Requirements:

- Use an isolated E2E database.
- Reuse existing administrator provisioning mechanisms where appropriate.
- Avoid depending on manually created local accounts.
- Use test-only credentials supplied through environment configuration.
- Never use production credentials or production databases.
- Ensure provisioning is deterministic and safe across repeated test runs.

### 3. Existing E2E Test Migration

Review and update existing Playwright tests that perform protected operations.

Tests involving:

- Book creation.
- Book editing.
- Book deletion.
- API-based test data setup.
- API-based test data cleanup.

Must authenticate as an administrator and include valid CSRF protection when required.

Use reusable fixtures and helpers instead of adding duplicated login logic to every test.

Preserve existing test coverage and assertions wherever possible.

### 4. Anonymous Access Regression

Maintain explicit coverage for public and protected access boundaries.

Anonymous users must be able to:

- Browse the book catalog.
- View book details.
- Search books.
- Filter books.
- Navigate paginated results.

Anonymous users must not be able to:

- Create books.
- Update books.
- Delete books.

Protected write operations without authentication must return HTTP 401.

### 5. Authorization and CSRF Regression

Add E2E or integration coverage for the following security boundaries:

- Authenticated administrator can perform authorized book operations.
- Unauthenticated requests cannot perform protected operations.
- Authenticated requests without valid CSRF tokens are rejected.
- Authenticated requests with invalid CSRF tokens are rejected.
- Valid administrator sessions and CSRF tokens allow protected operations.
- Logout invalidates the authenticated session.
- Requests using an invalidated session cannot perform protected operations.

Where practical, distinguish authentication failures from authorization and CSRF failures.

Do not weaken existing backend middleware or security requirements to make tests pass.

### 6. Authentication Lifecycle Coverage

Add appropriate tests for:

- Successful login.
- Invalid login credentials.
- Session restoration after page reload.
- Authenticated navigation.
- Logout.
- Access after logout.
- Session expiration or invalidation.
- Protected route behavior.
- Public catalog access without authentication.

Avoid duplicating unit and integration tests that are already adequately covered by previous stories.

### 7. Cross-Browser and Responsive Regression

Ensure the authentication and book management E2E coverage works across the existing Playwright projects.

Preserve the current test matrix, including:

- Chromium.
- Firefox.
- WebKit.
- Desktop.
- Mobile.
- Tablet.
- Existing isolated or extended test projects.

Review and preserve the existing E2E scripts and their cross-platform compatibility, including Windows environments.

Do not remove existing test projects or reduce coverage simply to obtain a passing CI result.

### 8. CI Integration

Ensure GitHub Actions correctly executes the updated E2E suite.

Requirements:

- All required environment variables are configured.
- Test-only session secrets are provided where necessary.
- The E2E database is isolated from production and other environments.
- Administrator provisioning works reliably in CI.
- All required Playwright projects execute successfully.
- Test failures are reported accurately.

Do not introduce real production secrets into the workflow.

## Acceptance Criteria

1. A reusable authenticated administrator fixture or equivalent mechanism is available for Playwright tests.
2. The fixture correctly manages the backend session cookie and CSRF token.
3. E2E administrator provisioning is deterministic and uses an isolated test database.
4. Existing protected Book CRUD tests authenticate correctly.
5. Existing public catalog tests continue working without authentication.
6. Anonymous POST, PATCH, and DELETE requests are explicitly verified to return HTTP 401.
7. Missing and invalid CSRF tokens are rejected.
8. Authenticated administrator operations succeed when valid session and CSRF credentials are provided.
9. Logout invalidates the session and prevents subsequent protected operations.
10. Authentication lifecycle and protected route behavior have appropriate E2E coverage.
11. Existing Chromium, Firefox, WebKit, mobile, tablet, and extended test projects remain functional.
12. Existing E2E scripts remain compatible with supported development environments, including Windows.
13. GitHub Actions executes the required E2E matrix successfully.
14. No existing backend security mechanism is weakened or bypassed.
15. Public catalog functionality remains available without authentication.

## Out of Scope

- New authentication features.
- Changes to the authentication architecture.
- JWT implementation.
- Public registration.
- Password recovery.
- Additional user roles.
- New Members, voting, or reading functionality.
- Redesign of the frontend authentication experience.
- Unrelated backend or frontend refactoring.
- Replacing existing security mechanisms with test-only production bypasses.

## Implementation Constraints

- Reuse existing authentication and authorization mechanisms.
- Preserve the existing backend API contracts.
- Use the actual session and CSRF implementation.
- Keep test infrastructure separate from production functionality.
- Follow existing Playwright conventions.
- Avoid unnecessary dependencies.
- Preserve meaningful existing test coverage.
- Do not disable failing tests or weaken assertions just to achieve a green CI pipeline.

## Definition of Done

Story 50 is complete when the authenticated and anonymous E2E scenarios work reliably, the existing Playwright matrix passes locally and in GitHub Actions, and the authentication and authorization boundaries are covered by automated regression tests.
