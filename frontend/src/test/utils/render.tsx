import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  type RenderOptions,
  type RenderResult,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type { PropsWithChildren, ReactElement } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import AuthProvider from "@/features/auth/AuthProvider";
import { AUTH_QUERY_KEY } from "@/features/auth/useAuth";
import { TEST_AUTH_SESSION } from "@/test/utils/auth";
import { createTestQueryClient } from "./query-client";

// Every render goes through the real authentication wiring (AuthProvider),
// so components that call `useAuth` behave exactly as in the application.
export function createQueryClientWrapper(client: QueryClient) {
  return ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}

type RenderWithProvidersOptions = Omit<RenderOptions, "wrapper"> & {
  queryClient?: QueryClient;
  route?: string;
  // Seeds the shared auth cache with a valid administrator session, the
  // synchronous equivalent of having restored it from `GET /api/auth/me`.
  authenticated?: boolean;
};

export function renderWithProviders(
  ui: ReactElement,
  {
    queryClient = createTestQueryClient(),
    route,
    authenticated = false,
    ...renderOptions
  }: RenderWithProvidersOptions = {},
): RenderResult & { queryClient: QueryClient } {
  if (authenticated) {
    queryClient.setQueryData(AUTH_QUERY_KEY, TEST_AUTH_SESSION);
  }

  const element =
    route !== undefined ? (
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="*" element={ui} />
        </Routes>
      </MemoryRouter>
    ) : (
      ui
    );

  return {
    queryClient,
    ...render(element, { wrapper: createQueryClientWrapper(queryClient), ...renderOptions }),
  };
}

export { act, fireEvent, screen, userEvent, waitFor, within };
