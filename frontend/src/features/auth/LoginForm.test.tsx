import { createMemoryRouter, RouterProvider } from "react-router";
import { http, HttpResponse, delay } from "msw";
import { describe, expect, it } from "vitest";
import LoginForm from "@/features/auth/LoginForm";
import { server } from "@/test/server";
import { TEST_ADMIN_CREDENTIALS, TEST_AUTH_SESSION } from "@/test/utils/auth";
import { renderWithProviders, screen, userEvent, waitFor } from "@/test/utils/render";

function renderLogin(
  initialEntries: Array<string | { pathname: string; state?: unknown }> = ["/auth/login"],
) {
  const router = createMemoryRouter(
    [
      { path: "/auth/login", element: <LoginForm /> },
      { path: "/books", element: <div data-testid="catalog-page" /> },
      { path: "/books/create", element: <div data-testid="create-page" /> },
    ],
    { initialEntries },
  );
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

async function typeCredentials(email: string, password: string) {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
}

describe("LoginForm", () => {
  describe("client-side validation", () => {
    it("shows required errors and sends no request on an empty submit", async () => {
      let loginCalls = 0;
      server.use(
        http.post("/api/auth/login", () => {
          loginCalls += 1;
          return HttpResponse.json(TEST_AUTH_SESSION);
        }),
      );

      renderLogin();

      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      expect(screen.getByText("Email is required.")).toBeInTheDocument();
      expect(screen.getByText("Password is required.")).toBeInTheDocument();
      expect(loginCalls).toBe(0);
    });

    it("rejects a malformed email address", async () => {
      renderLogin();

      await typeCredentials("not-an-email", "secret123456");
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
      expect(screen.queryByText("Password is required.")).not.toBeInTheDocument();
    });

    it("clears a field error as soon as the field changes", async () => {
      renderLogin();

      await userEvent.click(screen.getByRole("button", { name: "Log in" }));
      expect(screen.getByText("Email is required.")).toBeInTheDocument();

      await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
      expect(screen.queryByText("Email is required.")).not.toBeInTheDocument();
    });
  });

  describe("successful login", () => {
    it("navigates to the catalog by default", async () => {
      const router = renderLogin();

      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, TEST_ADMIN_CREDENTIALS.password);
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      await waitFor(() => expect(screen.getByTestId("catalog-page")).toBeInTheDocument());
      expect(router.state.location.pathname).toBe("/books");
    });

    it("returns to the page that required authentication", async () => {
      const router = renderLogin([
        { pathname: "/auth/login", state: { from: { pathname: "/books/create" } } },
      ]);

      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, TEST_ADMIN_CREDENTIALS.password);
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      await waitFor(() => expect(screen.getByTestId("create-page")).toBeInTheDocument());
      expect(router.state.location.pathname).toBe("/books/create");
      expect(screen.queryByTestId("catalog-page")).not.toBeInTheDocument();
    });

    it("disables the form and shows progress while the request is pending", async () => {
      server.use(
        http.post("/api/auth/login", async () => {
          await delay(80);
          return HttpResponse.json(TEST_AUTH_SESSION);
        }),
      );

      renderLogin();
      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, TEST_ADMIN_CREDENTIALS.password);
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      const submit = screen.getByRole("button", { name: "Logging in..." });
      expect(submit).toBeDisabled();
      expect(screen.getByLabelText("Email")).toBeDisabled();
      expect(screen.getByLabelText("Password")).toBeDisabled();

      await waitFor(() => expect(screen.getByTestId("catalog-page")).toBeInTheDocument());
    });
  });

  describe("failed login", () => {
    it("shows the invalid-credentials message and stays on the login page", async () => {
      const router = renderLogin();

      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, "wrong-password");
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
      expect(router.state.location.pathname).toBe("/auth/login");
      expect(screen.queryByTestId("catalog-page")).not.toBeInTheDocument();
    });

    it("shows the rate-limit message when the backend answers 429", async () => {
      server.use(
        http.post("/api/auth/login", () =>
          HttpResponse.json(
            { message: "Too many attempts", code: "RATE_LIMIT_ERROR" },
            { status: 429 },
          ),
        ),
      );

      renderLogin();
      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, TEST_ADMIN_CREDENTIALS.password);
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      expect(
        await screen.findByText("Too many login attempts. Please try again later."),
      ).toBeInTheDocument();
    });

    it("shows the generic message for a server failure", async () => {
      server.use(
        http.post("/api/auth/login", () =>
          HttpResponse.json(
            { message: "Internal Server Error", code: "INTERNAL_ERROR" },
            { status: 500 },
          ),
        ),
      );

      renderLogin();
      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, TEST_ADMIN_CREDENTIALS.password);
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      expect(await screen.findByText("Unable to log in. Please try again.")).toBeInTheDocument();
    });

    it("shows the generic message when the network fails", async () => {
      server.use(http.post("/api/auth/login", () => HttpResponse.error()));

      renderLogin();
      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, TEST_ADMIN_CREDENTIALS.password);
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      expect(await screen.findByText("Unable to log in. Please try again.")).toBeInTheDocument();
    });

    it("stays mounted after a failed login attempt", async () => {
      // The 401 from /auth/login is owned by this form (see the interceptor
      // exclusion): it shows an inline error instead of triggering the
      // global session-clearing path.
      renderWithProviders(<LoginForm />, { route: "/auth/login" });

      await typeCredentials(TEST_ADMIN_CREDENTIALS.email, "wrong-password");
      await userEvent.click(screen.getByRole("button", { name: "Log in" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
      expect(screen.getByLabelText("Email")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
    });
  });
});
