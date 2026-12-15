import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { useAuth, AUTH_QUERY_KEY } from "@/features/auth/useAuth";
import { testAuth } from "@/test/handlers/auth";
import { server } from "@/test/server";
import { createTestQueryClient } from "@/test/utils/query-client";
import { TEST_ADMIN_CREDENTIALS, TEST_AUTH_SESSION } from "@/test/utils/auth";
import {
  createQueryClientWrapper,
  renderWithProviders,
  screen,
  waitFor,
} from "@/test/utils/render";

function renderAuthedHook(authenticated = false) {
  const queryClient = createTestQueryClient();
  if (authenticated) {
    queryClient.setQueryData(AUTH_QUERY_KEY, TEST_AUTH_SESSION);
  }
  const utils = renderHook(() => useAuth(), {
    wrapper: createQueryClientWrapper(queryClient),
  });
  return { ...utils, queryClient };
}

describe("useAuth", () => {
  describe("session restoration", () => {
    it("initializes as unauthenticated when the backend answers 401", async () => {
      const { result } = renderAuthedHook();

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
      expect(result.current.csrfToken).toBeNull();
    });

    it("restores an existing session from GET /api/auth/me", async () => {
      testAuth.session = TEST_AUTH_SESSION;
      const { result } = renderAuthedHook();

      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));

      expect(result.current.user).toEqual(TEST_AUTH_SESSION.user);
      expect(result.current.csrfToken).toBe(TEST_AUTH_SESSION.csrfToken);
      expect(result.current.isLoading).toBe(false);
    });

    it("treats an unexpected backend failure as unauthenticated, not as a session", async () => {
      server.use(
        http.get("/api/auth/me", () =>
          HttpResponse.json(
            { message: "Internal Server Error", code: "INTERNAL_ERROR" },
            { status: 500 },
          ),
        ),
      );

      const { result } = renderAuthedHook();

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
    });

    it("requests the session exactly once even with multiple consumers", async () => {
      let meCalls = 0;
      server.use(
        http.get("/api/auth/me", () => {
          meCalls += 1;
          return HttpResponse.json(
            { message: "Unauthorized", code: "AUTHENTICATION_ERROR" },
            { status: 401 },
          );
        }),
      );

      function Probe({ testId }: { testId: string }) {
        const { isAuthenticated } = useAuth();
        return <span data-testid={testId}>{String(isAuthenticated)}</span>;
      }

      const { queryClient } = renderWithProviders(
        <>
          <Probe testId="probe-a" />
          <Probe testId="probe-b" />
        </>,
      );

      await waitFor(() => expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull());
      expect(screen.getByTestId("probe-a")).toHaveTextContent("false");
      expect(screen.getByTestId("probe-b")).toHaveTextContent("false");
      expect(meCalls).toBe(1);
    });
  });

  describe("login", () => {
    it("establishes the shared session on success", async () => {
      const { result } = renderAuthedHook();
      // Let the initial restoration settle first so its answer cannot
      // overwrite the session written by the login mutation afterwards.
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      await act(async () => {
        await result.current.login(TEST_ADMIN_CREDENTIALS.email, TEST_ADMIN_CREDENTIALS.password);
      });

      await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
      expect(result.current.user).toEqual(TEST_AUTH_SESSION.user);
      expect(result.current.csrfToken).toBe(TEST_AUTH_SESSION.csrfToken);
      expect(testAuth.session).toEqual(TEST_AUTH_SESSION);
    });

    it("rejects invalid credentials and stays unauthenticated", async () => {
      const { result } = renderAuthedHook();

      await expect(
        act(async () => {
          await result.current.login(TEST_ADMIN_CREDENTIALS.email, "wrong-password");
        }),
      ).rejects.toThrow("Invalid credentials");

      expect(result.current.isAuthenticated).toBe(false);
      expect(result.current.user).toBeNull();
    });

    it("does not log the current session out when a login attempt fails", async () => {
      // A 401 from /auth/login is an invalid-credentials error owned by the
      // login form; it must never be treated as session expiration.
      const { result } = renderAuthedHook(true);

      await expect(
        act(async () => {
          await result.current.login(TEST_ADMIN_CREDENTIALS.email, "wrong-password");
        }),
      ).rejects.toThrow();

      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.csrfToken).toBe(TEST_AUTH_SESSION.csrfToken);
    });

    it("tracks the pending state of the login request", async () => {
      server.use(
        http.post("/api/auth/login", async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
          return HttpResponse.json(TEST_AUTH_SESSION);
        }),
      );

      const { result } = renderAuthedHook();
      expect(result.current.isLoggingIn).toBe(false);

      let pending: Promise<void> | undefined;
      act(() => {
        pending = result.current.login(
          TEST_ADMIN_CREDENTIALS.email,
          TEST_ADMIN_CREDENTIALS.password,
        );
      });

      await waitFor(() => expect(result.current.isLoggingIn).toBe(true));
      await act(async () => {
        await pending;
      });
      await waitFor(() => expect(result.current.isLoggingIn).toBe(false));
    });
  });

  describe("logout", () => {
    it("clears the shared session after the backend confirms", async () => {
      testAuth.session = TEST_AUTH_SESSION;
      const { result, queryClient } = renderAuthedHook(true);

      await act(async () => {
        await result.current.logout();
      });

      await waitFor(() => expect(result.current.isAuthenticated).toBe(false));
      expect(result.current.user).toBeNull();
      expect(result.current.csrfToken).toBeNull();
      expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
      // The backend handler cleared its simulated session: the request
      // really reached POST /api/auth/logout.
      expect(testAuth.session).toBeNull();
    });

    it("keeps the session when the logout request fails", async () => {
      server.use(
        http.post("/api/auth/logout", () =>
          HttpResponse.json(
            { message: "Internal Server Error", code: "INTERNAL_ERROR" },
            { status: 500 },
          ),
        ),
      );

      const { result } = renderAuthedHook(true);

      await expect(
        act(async () => {
          await result.current.logout();
        }),
      ).rejects.toThrow();

      expect(result.current.isAuthenticated).toBe(true);
      expect(result.current.csrfToken).toBe(TEST_AUTH_SESSION.csrfToken);
    });
  });

  describe("state consistency", () => {
    it("shares one authentication state across independent consumers", async () => {
      function Probe({ testId }: { testId: string }) {
        const { isAuthenticated } = useAuth();
        return <span data-testid={testId}>{String(isAuthenticated)}</span>;
      }

      const { queryClient } = renderWithProviders(
        <>
          <Probe testId="probe-a" />
          <Probe testId="probe-b" />
        </>,
      );

      // Wait until the startup restoration has resolved (to `null`), so the
      // setQueryData below is not overwritten by an in-flight fetch.
      await waitFor(() => expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull());
      expect(screen.getByTestId("probe-a")).toHaveTextContent("false");
      expect(screen.getByTestId("probe-b")).toHaveTextContent("false");

      act(() => {
        queryClient.setQueryData(AUTH_QUERY_KEY, TEST_AUTH_SESSION);
      });

      await waitFor(() => expect(screen.getByTestId("probe-a")).toHaveTextContent("true"));
      expect(screen.getByTestId("probe-b")).toHaveTextContent("true");
    });
  });
});
