export type UserRole = "admin";

export interface User {
  email: string;
  role: UserRole;
}

// Matches the backend contract for `POST /api/auth/login` and
// `GET /api/auth/me` (`backend/src/routes/auth.routes.ts`).
export interface AuthSession {
  user: User;
  csrfToken: string;
}

export type LoginFormField = "email" | "password";

export type LoginFormValues = Record<LoginFormField, string>;

export type LoginFormErrors = Partial<Record<LoginFormField, string>>;

// `location.state` written by RequireAuth's redirect: where the visitor was
// headed before being sent to the login page.
export interface FromLocation {
  from?: { pathname?: string; search?: string };
}
