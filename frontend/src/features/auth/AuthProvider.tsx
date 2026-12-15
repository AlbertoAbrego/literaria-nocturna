import { useEffect } from "react";
import type { PropsWithChildren } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSessionQuery, AUTH_QUERY_KEY } from "@/features/auth/useAuth";
import type { AuthSession } from "@/features/auth/auth.types";
import { setCsrfToken } from "@/shared/api/csrf";
import { setForbiddenHandler, setUnauthorizedHandler } from "@/shared/api/auth-events";

// Owns the shared authentication wiring for the whole application:
// 1. Mounts the session query at startup so restoration happens once,
//    regardless of which route renders first.
// 2. Keeps the centralized CSRF store in sync with the session data.
// 3. Bridges Axios 401/403 events into the React Query auth entry without
//    creating a second source of authentication state.
function AuthProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const session = useSessionQuery();

  useEffect(() => {
    setCsrfToken(session.data?.csrfToken ?? null);
  }, [session.data]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // Only clear a session that is currently established; ignore the event
      // while the session has not resolved yet or is already cleared, which
      // keeps repeated 401s from causing repeated state churn.
      const current = queryClient.getQueryData<AuthSession | null>(AUTH_QUERY_KEY);
      if (current?.user) {
        queryClient.setQueryData(AUTH_QUERY_KEY, null);
      }
    });

    setForbiddenHandler(() => {
      // A 403 is never treated as a logout. Refreshing `/auth/me` picks up a
      // fresh CSRF token (and detects a genuinely expired session through its
      // own 401) without retrying the failed request.
      const current = queryClient.getQueryData<AuthSession | null>(AUTH_QUERY_KEY);
      if (current?.user) {
        void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
      }
    });

    return () => {
      setUnauthorizedHandler(null);
      setForbiddenHandler(null);
    };
  }, [queryClient]);

  return <>{children}</>;
}

export default AuthProvider;
