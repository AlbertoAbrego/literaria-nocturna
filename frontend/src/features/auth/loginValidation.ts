import type { FromLocation, LoginFormErrors, LoginFormValues } from "@/features/auth/auth.types";
import { ApiError } from "@/shared/api/errors";

export const INITIAL_LOGIN_FORM_VALUES: LoginFormValues = {
  email: "",
  password: "",
};

// Same pattern and simplicity as `features/books/utils/bookForm.ts`:
// hand-rolled, dependency-free checks for the few rules this form has.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginForm(values: LoginFormValues): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const email = values.email.trim();
  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!values.password) {
    errors.password = "Password is required.";
  }
  return errors;
}

// Never echoes credentials, session data, or backend internals back to the
// UI: only the invalid-credentials case gets a specific message, everything
// else (rate limiting, server errors, network failures) stays generic.
export function toLoginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Invalid email or password.";
    }
    if (error.status === 429) {
      return "Too many login attempts. Please try again later.";
    }
  }
  return "Unable to log in. Please try again.";
}

// Shared by LoginForm (after a successful submit) and LoginPage (its
// already-authenticated redirect). Both can fire in the same commit when the
// session flips to authenticated, so they must agree on the destination —
// otherwise the later navigation clobbers the return-to-origin intent.
export function resolvePostLoginDestination(state: FromLocation | null): string {
  const from = state?.from;
  return from?.pathname !== undefined ? `${from.pathname}${from.search ?? ""}` : "/books";
}
