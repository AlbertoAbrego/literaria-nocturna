import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMe, login as loginRequest, logout as logoutRequest } from "@/features/auth/auth.api";
import type { AuthSession, LoginFormValues } from "@/features/auth/auth.types";
import { ApiError } from "@/shared/api/errors";

// Single source of truth for authentication state: one React Query cache
// entry shared by every consumer of `useAuth` (Navbar, route guards, pages).
// There is no parallel Context or module-level user variable, so components
// can never disagree about the session.
export const AUTH_QUERY_KEY = ["auth", "me"] as const;

// Session restoration. A 401 is the backend's normal answer for "no valid
// session" and resolves to `null` (unauthenticated) instead of an error, so
// startup does not surface an error state for anonymous visitors. Any other
// failure is thrown and treated as unauthenticated without being mistaken
// for a successful authentication.
async function fetchSession(): Promise<AuthSession | null> {
  try {
    return await getMe();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

// `staleTime: Infinity` keeps session restoration to a single request per
// page load; the entry is only refreshed explicitly (login, logout, the 403
// CSRF-refresh path) instead of on every mount or focus.
export function useSessionQuery() {
  return useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: fetchSession,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

export function useAuth() {
  const queryClient = useQueryClient();
  const session = useSessionQuery();

  const loginMutation = useMutation({
    mutationFn: ({ email, password }: LoginFormValues) => loginRequest(email, password),
  });
  const logoutMutation = useMutation({ mutationFn: logoutRequest });

  const user = session.data?.user ?? null;

  async function login(email: string, password: string): Promise<void> {
    const next = await loginMutation.mutateAsync({ email, password });
    queryClient.setQueryData(AUTH_QUERY_KEY, next);
  }

  async function logout(): Promise<void> {
    await logoutMutation.mutateAsync();
    // Clear the shared session entry only after the backend confirmed the
    // logout; a failed logout keeps the current state so the UI never
    // pretends the session was terminated.
    queryClient.setQueryData(AUTH_QUERY_KEY, null);
  }

  return {
    user,
    isAuthenticated: user !== null,
    isLoading: session.isLoading,
    csrfToken: session.data?.csrfToken ?? null,
    login,
    logout,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
  };
}
