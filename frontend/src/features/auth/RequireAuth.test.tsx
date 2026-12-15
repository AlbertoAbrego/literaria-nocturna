import { createMemoryRouter, RouterProvider } from "react-router";
import { http, HttpResponse, delay } from "msw";
import { describe, expect, it } from "vitest";
import RequireAuth from "@/features/auth/RequireAuth";
import LoginPage from "@/pages/LoginPage";
import { server } from "@/test/server";
import { TEST_ADMIN_CREDENTIALS } from "@/test/utils/auth";
import { renderWithProviders, screen, userEvent, waitFor } from "@/test/utils/render";

function renderGuarded(options: { authenticated?: boolean } = {}) {
  const router = createMemoryRouter(
    [
      {
        path: "/books/create",
        element: (
          <RequireAuth>
            <div data-testid="protected" />
          </RequireAuth>
        ),
      },
      { path: "/auth/login", element: <LoginPage /> },
      { path: "/books", element: <div data-testid="catalog-page" /> },
    ],
    { initialEntries: ["/books/create"] },
  );
  renderWithProviders(<RouterProvider router={router} />, options);
  return router;
}

describe("RequireAuth", () => {
  it("redirects unauthenticated visitors to login, remembering the origin", async () => {
    const router = renderGuarded();

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Administrator Login" })).toBeInTheDocument(),
    );

    expect(router.state.location.pathname).toBe("/auth/login");
    const state = router.state.location.state as
      { from?: { pathname?: string } } | null | undefined;
    expect(state?.from?.pathname).toBe("/books/create");
    expect(screen.queryByTestId("protected")).not.toBeInTheDocument();
  });

  it("renders the protected content for an authenticated visitor", () => {
    const router = renderGuarded({ authenticated: true });

    expect(screen.getByTestId("protected")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/books/create");
    expect(screen.queryByRole("heading", { name: "Administrator Login" })).not.toBeInTheDocument();
  });

  it("renders nothing while the session is still restoring", async () => {
    server.use(
      http.get("/api/auth/me", async () => {
        await delay(80);
        return HttpResponse.json(
          { message: "Unauthorized", code: "AUTHENTICATION_ERROR" },
          { status: 401 },
        );
      }),
    );

    renderGuarded();

    // No premature flash of the login redirect or of protected content.
    expect(screen.queryByRole("heading", { name: "Administrator Login" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("protected")).not.toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Administrator Login" })).toBeInTheDocument(),
    );
  });

  it("completes the login round trip back to the original destination", async () => {
    const router = renderGuarded();

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Administrator Login" })).toBeInTheDocument(),
    );

    await userEvent.type(screen.getByLabelText("Email"), TEST_ADMIN_CREDENTIALS.email);
    await userEvent.type(screen.getByLabelText("Password"), TEST_ADMIN_CREDENTIALS.password);
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() => expect(screen.getByTestId("protected")).toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/books/create");
    expect(screen.queryByRole("heading", { name: "Administrator Login" })).not.toBeInTheDocument();
  });
});
