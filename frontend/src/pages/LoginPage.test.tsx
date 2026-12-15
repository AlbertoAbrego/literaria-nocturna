import { createMemoryRouter, RouterProvider, type InitialEntry } from "react-router";
import { describe, expect, it } from "vitest";
import LoginPage from "@/pages/LoginPage";
import { renderWithProviders, screen, userEvent, waitFor } from "@/test/utils/render";

function renderPage(options: { authenticated?: boolean; initialEntries?: InitialEntry[] } = {}) {
  const router = createMemoryRouter(
    [
      { path: "/auth/login", element: <LoginPage /> },
      { path: "/books", element: <div data-testid="catalog-page" /> },
      { path: "/books/create", element: <div data-testid="create-page" /> },
    ],
    { initialEntries: options.initialEntries ?? ["/auth/login"] },
  );
  renderWithProviders(<RouterProvider router={router} />, options);
  return router;
}

describe("LoginPage", () => {
  it("renders the login form", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "Administrator Login" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("redirects an already authenticated visitor to the catalog", async () => {
    const router = renderPage({ authenticated: true });

    await waitFor(() => expect(screen.getByTestId("catalog-page")).toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/books");
    expect(screen.queryByRole("heading", { name: "Administrator Login" })).not.toBeInTheDocument();
  });

  it("returns an authenticated visitor to the page that required login", async () => {
    // When login flips the session, LoginPage's redirect and LoginForm's
    // return-navigation fire in the same commit; both must agree on the
    // destination so the return intent is never clobbered (Story 49).
    const router = renderPage({
      authenticated: true,
      initialEntries: [
        {
          pathname: "/auth/login",
          state: { from: { pathname: "/books/create" } },
        },
      ],
    });

    await waitFor(() => expect(screen.getByTestId("create-page")).toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/books/create");
    expect(screen.queryByTestId("catalog-page")).not.toBeInTheDocument();
  });

  it("keeps a failed visitor on the login form", async () => {
    renderPage();

    await userEvent.type(screen.getByLabelText("Email"), "admin@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(screen.queryByTestId("catalog-page")).not.toBeInTheDocument();
  });
});
