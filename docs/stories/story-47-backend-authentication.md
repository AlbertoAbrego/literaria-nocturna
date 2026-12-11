# Story 47 — Backend Authentication

## Objective

Implement the backend authentication flow for Literaria Nocturna, allowing existing administrator accounts to authenticate securely, maintain an authenticated session, retrieve their current user information, and terminate their session.

This story builds on the User model and initial administrator provisioning mechanism delivered in Story 46.

## Background

Literaria Nocturna currently has an administrator account model, but no authentication mechanism.

The application must authenticate existing users without exposing public registration or allowing unauthenticated users to establish privileged sessions.

Story 45 defines the authentication architecture and recommends server-managed sessions using secure cookies.

The implementation must follow those architectural decisions and resolve any remaining technical details before implementation.

## Scope

### 1. Login endpoint

Implement:

`POST /api/auth/login`

Requirements:

- Accept administrator credentials through a validated request DTO.
- Normalize the email consistently with the User model.
- Retrieve the corresponding user.
- Verify the submitted password against the stored password hash.
- Reject invalid credentials with a consistent error response.
- Avoid revealing whether an email address exists.
- Create an authenticated server-managed session after successful authentication.
- Issue the session cookie using the security configuration established by the architecture.
- Return only the necessary public user information.
- Never expose password hashes or other sensitive fields.

### 2. Current authenticated user endpoint

Implement:

`GET /api/auth/me`

Requirements:

- Identify the current authenticated user through the established session mechanism.
- Return the authenticated user's public information.
- Reject requests without a valid authenticated session.
- Reject invalid, expired, or otherwise unusable sessions.
- Never expose password hashes.

### 3. Logout endpoint

Implement:

`POST /api/auth/logout`

Requirements:

- Invalidate the current server-side session.
- Clear the session cookie using compatible cookie attributes.
- Ensure the invalidated session cannot be reused.
- Handle requests without an active session safely and consistently.

### 4. Session management

Requirements:

- Use server-managed sessions with secure cookies, following Story 45.
- Store sessions using a production-appropriate persistent mechanism.
- Do not use an in-memory session store in production.
- Configure cookie attributes appropriately for the application's deployment environment.
- Define session expiration and invalidation behavior.
- Prevent session fixation.
- Ensure session identifiers are not exposed in API responses or logs.
- Implement the CSRF protection strategy established during planning.
- Ensure CORS and credential handling are compatible with the frontend and backend deployment environments.

### 5. Password verification

Requirements:

- Reuse the password hashing implementation established in Story 46.
- Verify passwords using the corresponding secure comparison mechanism.
- Do not duplicate password hashing logic.
- Do not expose password hashes through queries, responses, errors, or logs.
- Handle invalid credentials consistently.

### 6. Error handling and API consistency

Requirements:

- Follow existing API response and error-handling conventions.
- Validate request payloads using the established DTO and validation patterns.
- Avoid leaking sensitive authentication information.
- Return appropriate HTTP status codes.
- Ensure authentication errors do not expose internal implementation details.

### 7. Automated testing

Add automated tests covering:

**Login**

- Successful authentication.
- Incorrect password.
- Unknown email.
- Missing or malformed credentials.
- Session creation and cookie issuance.
- Password hash is never included in the response.

**Current user**

- Successful retrieval with a valid session.
- Rejection without a session.
- Rejection with an invalid or expired session.
- Public user information only.

**Logout**

- Successful session invalidation.
- Cookie clearing.
- Previously issued session cannot be reused.
- Safe behavior when no active session exists.

**Session and security**

- Session expiration behavior.
- Session fixation protection.
- CSRF protection according to the selected strategy.
- Cookie security attributes.
- Relevant CORS and credential behavior.
- No sensitive information in error responses or logs.

Use the existing backend test infrastructure and conventions.

## Acceptance Criteria

- [ ] An existing administrator can authenticate using valid credentials.
- [ ] Invalid credentials are rejected without revealing whether the account exists.
- [ ] Successful authentication establishes a server-managed session.
- [ ] The session cookie uses the security configuration defined by the architecture.
- [ ] `GET /api/auth/me` returns the authenticated user's public information.
- [ ] Requests without a valid session cannot retrieve authenticated user information.
- [ ] `POST /api/auth/logout` invalidates the active session.
- [ ] An invalidated session cannot be reused.
- [ ] Session expiration is enforced.
- [ ] CSRF protection is implemented according to the approved strategy.
- [ ] Password hashes and session identifiers are never exposed.
- [ ] CORS and credential handling are compatible with the deployment architecture.
- [ ] Relevant automated tests pass.
- [ ] Existing Books functionality remains unaffected.
- [ ] Authentication functionality is documented where appropriate.

## Out of Scope

- Frontend login and logout interface.
- Frontend session state management.
- Protecting Book creation, update, and deletion endpoints.
- Authorization middleware for Book operations.
- Public user registration.
- Password recovery.
- Email verification.
- Invitations.
- Additional user roles.
- Role management interfaces.

These concerns belong to subsequent stories or future iterations.

## Dependencies

- Story 45 — Authentication & Authorization Architecture Definition.
- Story 46 — User Model & Initial Administrator Provisioning.

## Expected Outcome

The backend provides a secure authentication foundation for administrator accounts.

An administrator can log in, maintain a session, retrieve their authenticated identity, and log out.

The application is ready for Story 48, which will introduce authorization enforcement for protected Book operations.
