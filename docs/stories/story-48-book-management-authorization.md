# Story 48 — Book Management Authorization

## Objective

Implement backend authorization for the Books module, ensuring that only authenticated administrators can create, update, or delete books.

All existing book read operations must remain publicly accessible.

This story builds upon the authentication and session infrastructure implemented in Story 47.

## Scope

### 1. Public Book Access

All existing read operations must remain publicly accessible without authentication.

This includes:

- Listing books.
- Retrieving individual books.
- Searching books.
- Filtering books.
- Pagination.

Public read operations must not require an active session or a CSRF token.

### 2. Protected Book Creation

Creating a book must require:

- A valid authenticated session.
- An authenticated user with the `admin` role.
- A valid CSRF token.

### 3. Protected Book Updates

Updating a book must require:

- A valid authenticated session.
- An authenticated user with the `admin` role.
- A valid CSRF token.

### 4. Protected Book Deletion

Deleting a book must require:

- A valid authenticated session.
- An authenticated user with the `admin` role.
- A valid CSRF token.

## Expected Behavior

| Scenario                                                               |      Expected HTTP Status |
| ---------------------------------------------------------------------- | ------------------------: |
| Unauthenticated user attempts a write operation                        |          401 Unauthorized |
| Authenticated user without admin privileges attempts a write operation |             403 Forbidden |
| Admin submits a write request without a CSRF token                     |             403 Forbidden |
| Admin submits a write request with an invalid CSRF token               |             403 Forbidden |
| Admin submits a write request with a valid CSRF token                  | Existing success response |
| Anonymous visitor accesses a public read endpoint                      | Existing success response |

## Security Requirements

- Reuse the authentication and CSRF infrastructure implemented in Story 47.
- Enforce authorization on the backend.
- Never trust role information supplied by the client.
- Preserve existing session and cookie security settings.
- Preserve existing CORS and CSRF protections.
- Use the project's existing error response format and conventions.
- Ensure unauthenticated requests are rejected before authorization or CSRF validation where appropriate.

## Testing Requirements

Add or update automated tests to verify:

- Unauthenticated users cannot create books.
- Unauthenticated users cannot update books.
- Unauthenticated users cannot delete books.
- Authenticated users without the required role cannot perform write operations.
- Administrators can perform authorized write operations.
- Missing and invalid CSRF tokens are rejected.
- Valid CSRF tokens allow authorized operations.
- All existing public read operations remain accessible without authentication.
- Existing Books validation and CRUD behavior remain unchanged.
- Existing authentication functionality is not affected.

Use the project's established testing architecture and conventions.

## Acceptance Criteria

- AC-01: All existing Books read endpoints remain publicly accessible.
- AC-02: Book creation requires authentication.
- AC-03: Book updates require authentication.
- AC-04: Book deletion requires authentication.
- AC-05: All Books write operations require the `admin` role.
- AC-06: All Books write operations require a valid CSRF token.
- AC-07: Unauthenticated write requests return HTTP 401.
- AC-08: Authenticated users without sufficient privileges receive HTTP 403.
- AC-09: Missing or invalid CSRF tokens are rejected.
- AC-10: Existing Books validation and response contracts remain unchanged.
- AC-11: Existing authentication and CSRF functionality remains intact.
- AC-12: Automated tests cover authorization, CSRF validation, and public access.
- AC-13: No frontend authentication functionality or unrelated features are introduced.

## Out of Scope

- Frontend login and logout interfaces.
- Frontend session management.
- Public user registration.
- Password recovery or password changes.
- Additional user roles or permission levels.
- Member management.
- Voting functionality.
- Reading/publication management.
- Changes to the authentication architecture established in Story 47, unless a concrete defect prevents this story from being implemented safely.

## Dependencies

- Story 45 — Authentication and Authorization Architecture Definition.
- Story 46 — User Model and Initial Administrator Provisioning.
- Story 47 — Backend Authentication.
