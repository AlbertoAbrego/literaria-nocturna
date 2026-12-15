import { http as apiHttp } from "@/shared/api/http";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { useAuth, AUTH_QUERY_KEY } from "@/features/auth/useAuth";
import { TEST_AUTH_SESSION, TEST_CSRF_TOKEN } from "@/test/utils/auth";
import { server } from "@/test/server";
import { renderWithProviders, screen, waitFor, act } from "@/test/utils/render";

function AuthProbe() {
  const { isAuthenticated, csrfToken } = useAuth();
  return (
    <>
      <span data-testid="auth-state">{String(isAuthenticated)}</span>
      <span data-testid="csrf-state">{csrfToken ?? "none"}</span>
    </>
  );
}

const bookPayload = {
  _id: "b1",
  title: "Test",
  author: "Tester",
  status: "To Read",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("AuthProvider", () => {
  describe("CSRF token injection", () => {
    it("attaches X-CSRF-TOKEN to protected write requests", async () => {
      let capturedHeader: string | null = null;
      server.use(
        http.post("/api/books", ({ request }) => {
          capturedHeader = request.headers.get("x-csrf-token");
          return HttpResponse.json(bookPayload, { status: 201 });
        }),
      );

      renderWithProviders(<AuthProbe />, { authenticated: true });
      await waitFor(() =>
        expect(screen.getByTestId("csrf-state")).toHaveTextContent(TEST_CSRF_TOKEN),
      );

      await act(async () => {
        await apiHttp.post("/books", { title: "Test" }).catch(() => undefined);
      });

      expect(capturedHeader).toBe(TEST_CSRF_TOKEN);
    });

    it("leaves the header out of public GET requests", async () => {
      let capturedHeader: string | null = "unset";
      server.use(
        http.get("/api/books", ({ request }) => {
          capturedHeader = request.headers.get("x-csrf-token");
          return HttpResponse.json([], {
            headers: { "X-Total-Count": "0" },
          });
        }),
      );

      renderWithProviders(<AuthProbe />, { authenticated: true });
      await waitFor(() =>
        expect(screen.getByTestId("csrf-state")).toHaveTextContent(TEST_CSRF_TOKEN),
      );

      await act(async () => {
        await apiHttp.get("/books").catch(() => undefined);
      });

      expect(capturedHeader).toBeNull();
    });
  });

  describe("401 handling", () => {
    it("clears the authentication state when a protected request returns 401", async () => {
      const { queryClient } = renderWithProviders(<AuthProbe />, {
        authenticated: true,
      });
      await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("true"));

      server.use(
        http.post("/api/books", () =>
          HttpResponse.json(
            { message: "Unauthorized", code: "AUTHENTICATION_ERROR" },
            { status: 401 },
          ),
        ),
      );

      await act(async () => {
        await apiHttp.post("/books", { title: "Test" }).catch(() => undefined);
      });

      await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("false"));
      expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBeNull();
      expect(screen.getByTestId("csrf-state")).toHaveTextContent("none");
    });

    it("does not clear the session when an /auth endpoint answers 401", async () => {
      renderWithProviders(<AuthProbe />, { authenticated: true });
      await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("true"));

      server.use(
        http.get("/api/auth/me", () =>
          HttpResponse.json(
            { message: "Unauthorized", code: "AUTHENTICATION_ERROR" },
            { status: 401 },
          ),
        ),
      );

      await act(async () => {
        await apiHttp.get("/auth/me").catch(() => undefined);
      });

      expect(screen.getByTestId("auth-state")).toHaveTextContent("true");
      expect(screen.getByTestId("csrf-state")).toHaveTextContent(TEST_CSRF_TOKEN);
    });
  });

  describe("403 handling", () => {
    it("refreshes the session (CSRF recovery) without logging the user out", async () => {
      let meCalls = 0;
      server.use(
        http.get("/api/auth/me", () => {
          meCalls += 1;
          return HttpResponse.json(TEST_AUTH_SESSION);
        }),
        http.post("/api/books", () =>
          HttpResponse.json(
            { message: "Forbidden", code: "AUTHENTICATION_ERROR" },
            { status: 403 },
          ),
        ),
      );

      renderWithProviders(<AuthProbe />, { authenticated: true });
      await waitFor(() => expect(screen.getByTestId("auth-state")).toHaveTextContent("true"));

      await act(async () => {
        await apiHttp.post("/books", { title: "Test" }).catch(() => undefined);
      });

      await waitFor(() => expect(meCalls).toBe(1));
      expect(screen.getByTestId("auth-state")).toHaveTextContent("true");
      expect(screen.getByTestId("csrf-state")).toHaveTextContent(TEST_CSRF_TOKEN);
    });
  });
});
