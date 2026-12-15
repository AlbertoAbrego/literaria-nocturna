// Centralized authentication/authorization event bridge (Story 49).
//
// The shared Axios response interceptor observes statuses that indicate the
// session state changed, but it lives outside React and cannot touch React
// Query directly. The AuthProvider registers handlers here so the interceptor
// can notify the auth state without importing it (avoiding circular imports
// and interceptor loops).
//
// Semantics kept deliberately distinct:
// - `401`: the request is unauthenticated or the session is no longer valid.
//   The registered handler clears the shared auth state.
// - `403`: the request is forbidden (authorization or CSRF failure). It must
//   NOT log the user out; the registered handler only refreshes the session
//   data (and with it the CSRF token) so the next attempt can succeed.

type AuthEventHandler = () => void;

let unauthorizedHandler: AuthEventHandler | null = null;
let forbiddenHandler: AuthEventHandler | null = null;

export function setUnauthorizedHandler(handler: AuthEventHandler | null): void {
  unauthorizedHandler = handler;
}

export function setForbiddenHandler(handler: AuthEventHandler | null): void {
  forbiddenHandler = handler;
}

export function notifyUnauthorized(): void {
  unauthorizedHandler?.();
}

export function notifyForbidden(): void {
  forbiddenHandler?.();
}
