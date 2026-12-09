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
