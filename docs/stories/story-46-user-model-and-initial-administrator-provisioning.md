# Story 46 — User Model & Initial Administrator Provisioning

## Objective

Introduce the user persistence layer and a secure, controlled mechanism to provision the initial administrator account.

This story establishes the foundation for authentication and authorization by introducing a User model in MongoDB and a controlled administrator provisioning process.

The application must not expose public user registration or allow anonymous users to create administrator accounts.

**This story focuses exclusively on user persistence and initial administrator provisioning. Authentication and authorization functionality will be implemented in subsequent stories.**

---

## User Story

As the owner of Literaria Nocturna,

I want to create and securely persist administrator accounts through a controlled provisioning process,

So that only explicitly provisioned users can eventually manage the book catalog.

---

## Scope

### 1. User Data Model

Create a User model following the existing backend architecture and Mongoose conventions.

The model must support the initial administrator role while allowing future role expansion without requiring a fundamental redesign.

#### Required fields

| Field          | Type   | Requirements                                 |
| -------------- | ------ | -------------------------------------------- |
| `email`        | String | Required, unique, normalized and validated   |
| `passwordHash` | String | Required, stores only a secure password hash |
| `role`         | String | Required, initially supports `admin`         |

Use Mongoose timestamps to automatically maintain `createdAt` and `updatedAt`, consistent with the existing project conventions.

#### Email requirements

- Required.
- Trim leading and trailing whitespace.
- Normalize to lowercase.
- Validate email format.
- Enforce uniqueness at the database level.
- Prevent duplicate accounts regardless of email casing.

The unique constraint must be enforced through a MongoDB unique index, not only through application-level validation.

Handle MongoDB duplicate key errors consistently with the existing backend error-handling conventions.

#### Password requirements

- Never store plaintext passwords.
- Store only the resulting password hash.
- Use a suitable password hashing algorithm designed for passwords.
- Prefer Argon2id if compatible with the existing project dependencies and deployment environment.
- If another algorithm is recommended, document the reasoning.
- Password hashing must use an appropriate work factor.
- Never include password hashes in API responses, logs, or error messages.

The model must not introduce authentication behavior such as password comparison or session management. Those responsibilities belong to Story 47.

#### Role requirements

The initial supported role is:

- `admin`: Authorized administrator role for future catalog management operations.

Do not introduce additional roles at this stage.

The role representation should allow future expansion without unnecessary complexity.

### 2. User Model Security and Data Exposure

Ensure sensitive fields cannot be accidentally exposed through ordinary User document serialization.

Requirements:

- Password hashes must be excluded from default query results where practical.
- Password hashes must never be included in serialized user representations.
- Do not expose sensitive fields through generic object serialization.
- Follow existing project conventions for DTOs and response serialization where applicable.

Document any limitations of the selected Mongoose approach.

### 3. Initial Administrator Provisioning

Implement a controlled mechanism to create the first administrator account.

There must be no public registration endpoint or publicly accessible account creation functionality.

The provisioning mechanism must:

- Run as an explicit administrative operation.
- Create a user with the `admin` role.
- Accept the administrator email and initial password through a secure configuration mechanism.
- Validate the supplied credentials before attempting persistence.
- Hash the password before storing it.
- Normalize the email.
- Detect an existing administrator account and prevent accidental duplicate provisioning.
- Avoid printing passwords or password hashes to logs.
- Exit with a meaningful success or failure status.
- Never modify or delete existing administrator accounts automatically.

#### Credential handling

The provisioning process must not:

- Hardcode credentials in source code.
- Commit credentials to the repository.
- Include passwords in command-line arguments.
- Print credentials in terminal output.
- Store plaintext credentials in configuration files.

Prefer a controlled one-time execution mechanism using environment variables supplied at runtime, or another mechanism justified by the actual deployment environment.

Environment variables containing credentials must not be added to committed `.env` files or permanent application configuration.

The implementation must document how to execute the provisioning process in both development and production.

If the deployment environment does not support the proposed mechanism safely, document the limitation and recommend an appropriate alternative before implementation.

#### Existing administrator protection

The provisioning process must be idempotent with respect to existing administrator accounts.

If the target administrator already exists:

- Do not create a duplicate account.
- Do not overwrite the existing password.
- Do not silently change the user's role.
- Return a clear message indicating that provisioning was not performed.

Do not implement automatic password resets or administrator deletion.

### 4. Database Integration

Integrate the User model with the existing MongoDB/Mongoose configuration.

Requirements:

- Reuse the existing database connection infrastructure.
- Follow existing model organization and naming conventions.
- Ensure the unique email index is created and available.
- Avoid introducing a second database connection mechanism.
- Ensure the provisioning script handles database connection and disconnection correctly.
- Ensure the process exits cleanly after completion or failure.

Do not modify the existing Book model or its behavior.

### 5. Testing

Add appropriate automated tests for the User model and administrator provisioning mechanism.

#### User model tests

Cover at minimum:

- Successful user creation.
- Required email validation.
- Email normalization.
- Invalid email rejection.
- Required password hash validation.
- Required role validation.
- Unsupported role rejection.
- Unique email constraint.
- Case-insensitive duplicate email prevention through normalization.
- Automatic timestamps.
- Password hash exclusion from ordinary query results and serialized representations.

#### Password hashing tests

Verify:

- The stored value is not equal to the original password.
- The resulting value has the expected hash format for the selected algorithm.
- Hashing uses the selected algorithm and configuration.

Do not implement or test login/password comparison functionality in this story.

#### Provisioning tests

Cover:

- Successful initial administrator creation.
- Administrator role assignment.
- Email normalization.
- Password hashing before persistence.
- Missing credential configuration.
- Invalid email.
- Invalid password input.
- Existing administrator detection.
- Duplicate provisioning prevention.
- Database connection or persistence failures.
- No credential leakage in output or error messages.

Use isolated test data and the existing backend test infrastructure.

Tests must not depend on production credentials or modify real administrator accounts.

---

## Acceptance Criteria

### AC1 — User Model

A User Mongoose model exists and follows the existing backend architecture.

It contains the required fields:

- `email`
- `passwordHash`
- `role`
- Automatic timestamps.

### AC2 — Email Validation and Uniqueness

Email addresses are normalized, validated, and protected by a MongoDB unique index.

Duplicate accounts cannot be created, including accounts with different email casing.

### AC3 — Secure Password Persistence

Passwords are hashed using the selected password hashing algorithm before persistence.

Plaintext passwords are never stored or exposed.

### AC4 — Role Validation

The model supports the initial `admin` role and rejects unsupported roles.

The implementation does not introduce unnecessary roles or permission abstractions.

### AC5 — Sensitive Data Protection

Password hashes are excluded from ordinary user serialization and are not exposed through application responses or logs.

### AC6 — Initial Administrator Provisioning

A controlled provisioning mechanism can create the initial administrator without requiring public registration.

Credentials are provided securely at runtime and are never committed or printed.

### AC7 — Duplicate Provisioning Protection

Running the provisioning process when the administrator already exists does not create duplicates, overwrite credentials, or modify existing account data.

### AC8 — Database Integration

The implementation reuses the existing MongoDB connection infrastructure and handles connection cleanup correctly.

### AC9 — Automated Tests

Automated tests cover User model validation, hashing, persistence, uniqueness, sensitive data protection, and administrator provisioning.

### AC10 — Documentation

Document:

- User model structure.
- Supported role.
- Password hashing algorithm and configuration.
- Administrator provisioning procedure.
- Development execution instructions.
- Production execution instructions.
- Required runtime environment variables.
- Relevant security considerations.

Create or update the appropriate documentation without modifying the architectural decisions in the Story 45 design document unless a genuine architectural discrepancy is identified.

---

## Out of Scope

The following functionality must not be implemented in this story:

- Login endpoint.
- Logout endpoint.
- Authentication middleware.
- Authorization middleware.
- Session management.
- JWT generation or validation.
- Cookie configuration.
- Password comparison during login.
- Password reset.
- Public registration.
- Email verification.
- Frontend login interface.
- Protected frontend routes.
- Book endpoint protection.
- Additional user roles.
- User management interface.
- Administrator deletion or password reset functionality.

These responsibilities belong to subsequent stories.

---

## Technical Constraints

- Follow the existing backend architecture and coding conventions.
- Reuse the existing MongoDB connection configuration.
- Reuse existing DTO, error-handling, and testing conventions where appropriate.
- Avoid unnecessary dependencies.
- Do not introduce a new database connection mechanism.
- Do not modify existing Book functionality.
- Do not expose credentials or password hashes.
- Do not implement authentication or authorization prematurely.
- Do not modify existing CI workflows unless required by a documented and approved dependency.

---

## Definition of Done

- All acceptance criteria are satisfied.
- The User model is implemented and tested.
- The initial administrator provisioning mechanism is implemented and tested.
- Passwords are securely hashed before persistence.
- Duplicate administrator provisioning is prevented.
- Sensitive information is protected.
- Database resources are properly released.
- Relevant documentation is updated.
- Existing backend tests continue to pass.
- No login, session, or authorization functionality has been introduced.

---

## Dependencies

**Previous story:** Story 45 — Authentication & Authorization Architecture Definition.

**Next story:** Story 47 — Backend Authentication.

Story 47 will depend on the User model and administrator account created in this story.

The authentication implementation will be responsible for validating credentials and managing authenticated sessions. These responsibilities must not be implemented here.
