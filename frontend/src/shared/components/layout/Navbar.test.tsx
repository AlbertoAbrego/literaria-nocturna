import { createMemoryRouter, RouterProvider } from "react-router";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import Navbar from "@/shared/components/layout/Navbar";
import { server } from "@/test/server";
import { TEST_ADMIN_CREDENTIALS, TEST_CSRF_TOKEN } from "@/test/utils/auth";
import { renderWithProviders, screen, userEvent, waitFor } from "@/test/utils/render";

function renderNavbar(options: { authenticated?: boolean } = {}) {
  const router = createMemoryRouter(
    [
      { path: "/", element: <Navbar /> },
      { path: "/books", element: <Navbar /> },
      { path: "/auth/login", element: <div data-testid="login-page" /> },
    ],
    { initialEntries: ["/"] },
  );
  renderWithProviders(<RouterProvider router={router} />, options);
  return router;
}

describe("Navbar", () => {
  it("shows a Login link when there is no session", () => {
    renderNavbar();

    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
  });

  it("shows the administrator identity and logout for a session", () => {
    renderNavbar({ authenticated: true });

    expect(screen.getByText(TEST_ADMIN_CREDENTIALS.email)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log out" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
  });

  it("ends the session on logout and reveals the Login link again", async () => {
    const router = renderNavbar({ authenticated: true });

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/books");
    expect(screen.queryByText(TEST_ADMIN_CREDENTIALS.email)).not.toBeInTheDocument();
  });

  it("sends the CSRF header with the logout request", async () => {
    let capturedHeader: string | null = null;
    server.use(
      http.post("/api/auth/logout", ({ request }) => {
        capturedHeader = request.headers.get("x-csrf-token");
        return HttpResponse.json({ message: "Logged out successfully" });
      }),
    );

    renderNavbar({ authenticated: true });

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument());
    expect(capturedHeader).toBe(TEST_CSRF_TOKEN);
  });

  it("keeps the user signed in and reports a failed logout", async () => {
    server.use(
      http.post("/api/auth/logout", () =>
        HttpResponse.json(
          { message: "Internal Server Error", code: "INTERNAL_ERROR" },
          { status: 500 },
        ),
      ),
    );

    renderNavbar({ authenticated: true });

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Logout failed. Please try again.");
    expect(screen.getByText(TEST_ADMIN_CREDENTIALS.email)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Login" })).not.toBeInTheDocument();
  });
});
